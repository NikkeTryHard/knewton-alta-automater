/**
 * WasmBridge - TypeScript Memory Consumer for Rust SharedBuffer
 *
 * Provides high-performance communication between JavaScript/TypeScript
 * and WebAssembly using shared memory buffers.
 */

/** Header size in bytes (must match Rust HEADER_SIZE) */
export const HEADER_SIZE = 8;

/** Buffer state flags (must match Rust BufferFlag enum) */
export enum BufferFlag {
  Empty = 0,
  Ready = 1,
  Reading = 2,
  Writing = 3,
}

/** Message structure for bridge protocol */
export interface BridgeMessage {
  msg_type: string;
  payload: string;
  timestamp: number;
}

/**
 * WasmBridge class for shared memory communication with Rust WASM.
 *
 * Memory layout (matches Rust SharedBuffer):
 * - Bytes 0-3: Data length (u32, little-endian)
 * - Bytes 4-7: Flags (u32, little-endian)
 * - Bytes 8+: Data payload
 */
export class WasmBridge {
  private readonly memory: WebAssembly.Memory;
  private readonly bufferPtr: number;
  private readonly bufferSize: number;
  private readonly capacity: number;
  private view: DataView;
  private uint8View: Uint8Array;
  private readonly textEncoder: TextEncoder;
  private readonly textDecoder: TextDecoder;

  /**
   * Create a new WasmBridge instance.
   *
   * @param memory - The WebAssembly.Memory object from the WASM module
   * @param bufferPtr - Pointer to the SharedBuffer in WASM memory
   * @param bufferSize - Total size of the buffer (header + capacity)
   */
  constructor(memory: WebAssembly.Memory, bufferPtr: number, bufferSize: number) {
    this.memory = memory;
    this.bufferPtr = bufferPtr;
    this.bufferSize = bufferSize;
    this.capacity = bufferSize - HEADER_SIZE;

    // Create views into the WASM memory
    this.view = new DataView(memory.buffer, bufferPtr, bufferSize);
    this.uint8View = new Uint8Array(memory.buffer, bufferPtr, bufferSize);

    // Text encoding/decoding utilities
    this.textEncoder = new TextEncoder();
    this.textDecoder = new TextDecoder("utf-8");
  }

  /**
   * Refresh memory views after potential memory growth.
   * Call this if the WASM memory might have grown.
   */
  refreshViews(): void {
    this.view = new DataView(this.memory.buffer, this.bufferPtr, this.bufferSize);
    this.uint8View = new Uint8Array(this.memory.buffer, this.bufferPtr, this.bufferSize);
  }

  /**
   * Get the current data length from the buffer header.
   */
  getLength(): number {
    return this.view.getUint32(0, true); // little-endian
  }

  /**
   * Set the data length in the buffer header.
   */
  private setLength(length: number): void {
    this.view.setUint32(0, length, true); // little-endian
  }

  /**
   * Get the current buffer flag.
   */
  getFlag(): BufferFlag {
    return this.view.getUint32(4, true) as BufferFlag;
  }

  /**
   * Set the buffer flag.
   */
  setFlag(flag: BufferFlag): void {
    this.view.setUint32(4, flag, true);
  }

  /**
   * Check if the buffer is empty.
   */
  isEmpty(): boolean {
    return this.getLength() === 0;
  }

  /**
   * Check if data is ready to be read.
   */
  isReady(): boolean {
    return this.getFlag() === BufferFlag.Ready;
  }

  /**
   * Get the buffer capacity (excluding header).
   */
  getCapacity(): number {
    return this.capacity;
  }

  /**
   * Clear the buffer.
   */
  clear(): void {
    this.setLength(0);
    this.setFlag(BufferFlag.Empty);
  }

  /**
   * Write a string to the buffer.
   *
   * @param data - The string to write
   * @throws Error if data exceeds buffer capacity
   */
  writeString(data: string): void {
    const encoded = this.textEncoder.encode(data);
    this.writeBytes(encoded);
  }

  /**
   * Read a string from the buffer.
   *
   * @returns The string read from the buffer
   */
  readString(): string {
    const bytes = this.readBytes();
    return this.textDecoder.decode(bytes);
  }

  /**
   * Write raw bytes to the buffer.
   *
   * @param data - The bytes to write
   * @throws Error if data exceeds buffer capacity
   */
  writeBytes(data: Uint8Array): void {
    if (data.length > this.capacity) {
      throw new Error(`Data too large: ${data.length} bytes exceeds capacity of ${this.capacity} bytes`);
    }

    this.setFlag(BufferFlag.Writing);

    // Write length
    this.setLength(data.length);

    // Write data payload
    this.uint8View.set(data, HEADER_SIZE);

    this.setFlag(BufferFlag.Ready);
  }

  /**
   * Read raw bytes from the buffer.
   *
   * @returns A copy of the bytes in the buffer
   */
  readBytes(): Uint8Array {
    const length = this.getLength();
    if (length > this.capacity) {
      throw new Error("Invalid buffer length");
    }

    // Return a copy of the data
    return this.uint8View.slice(HEADER_SIZE, HEADER_SIZE + length);
  }

  /**
   * Send any JSON-serializable data to the buffer.
   *
   * @param data - The data to send (will be JSON-serialized)
   */
  send(data: unknown): void {
    const json = JSON.stringify(data);
    this.writeString(json);
  }

  /**
   * Receive and parse JSON data from the buffer.
   *
   * @returns The parsed data from the buffer
   */
  receive<T = unknown>(): T {
    const json = this.readString();
    return JSON.parse(json) as T;
  }

  /**
   * Send a typed bridge message.
   *
   * @param msgType - The message type identifier
   * @param payload - The message payload (will be JSON-serialized if object)
   */
  sendMessage(msgType: string, payload: string | object): void {
    const message: BridgeMessage = {
      msg_type: msgType,
      payload: typeof payload === "string" ? payload : JSON.stringify(payload),
      timestamp: Date.now(),
    };
    this.send(message);
  }

  /**
   * Receive a typed bridge message.
   *
   * @returns The bridge message from the buffer
   */
  receiveMessage(): BridgeMessage {
    return this.receive<BridgeMessage>();
  }

  /**
   * Wait for the buffer to be ready with a timeout.
   *
   * @param timeoutMs - Maximum time to wait in milliseconds
   * @param pollIntervalMs - Polling interval in milliseconds
   * @returns Promise that resolves when buffer is ready
   */
  async waitForReady(timeoutMs = 5000, pollIntervalMs = 1): Promise<void> {
    const startTime = Date.now();

    return new Promise((resolve, reject) => {
      const check = (): void => {
        if (this.isReady()) {
          resolve();
          return;
        }

        if (Date.now() - startTime > timeoutMs) {
          reject(new Error("Timeout waiting for buffer to be ready"));
          return;
        }

        setTimeout(check, pollIntervalMs);
      };

      check();
    });
  }

  /**
   * Get a direct view of the buffer data (zero-copy).
   * Note: This view may become invalid if WASM memory grows.
   *
   * @returns A Uint8Array view of the data portion
   */
  getDataView(): Uint8Array {
    const length = this.getLength();
    return new Uint8Array(this.memory.buffer, this.bufferPtr + HEADER_SIZE, length);
  }
}

/**
 * Create a WasmBridge from WASM module exports.
 *
 * @param wasmExports - The exports object from a WASM module
 * @param sharedBuffer - The SharedBuffer instance from Rust
 * @returns A configured WasmBridge instance
 */
export function createBridge(wasmExports: { memory: WebAssembly.Memory }, sharedBuffer: { ptr(): number; size(): number }): WasmBridge {
  return new WasmBridge(wasmExports.memory, sharedBuffer.ptr(), sharedBuffer.size());
}
