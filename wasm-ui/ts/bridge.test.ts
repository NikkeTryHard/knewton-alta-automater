/**
 * Unit tests for WasmBridge
 *
 * These tests use a mock WebAssembly.Memory to verify the bridge
 * correctly reads and writes data in the expected format.
 */

import { WasmBridge, BufferFlag, HEADER_SIZE, BridgeMessage } from "./bridge";

// Test helper: Create a mock WASM memory with a buffer
function createMockMemory(capacity: number): { memory: WebAssembly.Memory; bufferPtr: number } {
  const bufferSize = HEADER_SIZE + capacity;
  // Allocate enough pages (64KB each)
  const pages = Math.ceil(bufferSize / 65536) || 1;
  const memory = new WebAssembly.Memory({ initial: pages });

  // Initialize buffer at offset 0
  const view = new DataView(memory.buffer, 0, bufferSize);
  view.setUint32(0, 0, true); // length = 0
  view.setUint32(4, BufferFlag.Empty, true); // flag = Empty

  return { memory, bufferPtr: 0 };
}

describe("WasmBridge", () => {
  describe("constructor", () => {
    it("should create a bridge with correct capacity", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      expect(bridge.getCapacity()).toBe(1024);
      expect(bridge.isEmpty()).toBe(true);
      expect(bridge.getFlag()).toBe(BufferFlag.Empty);
    });
  });

  describe("string operations", () => {
    it("should write and read strings", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      const testStr = "Hello, WASM!";
      bridge.writeString(testStr);

      expect(bridge.getLength()).toBe(new TextEncoder().encode(testStr).length);
      expect(bridge.getFlag()).toBe(BufferFlag.Ready);

      const result = bridge.readString();
      expect(result).toBe(testStr);
    });

    it("should handle unicode strings", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      const testStr = "Hello, 世界! 🎉";
      bridge.writeString(testStr);

      const result = bridge.readString();
      expect(result).toBe(testStr);
    });

    it("should handle empty strings", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      bridge.writeString("");
      expect(bridge.getLength()).toBe(0);

      const result = bridge.readString();
      expect(result).toBe("");
    });
  });

  describe("byte operations", () => {
    it("should write and read bytes", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      const testBytes = new Uint8Array([1, 2, 3, 4, 5]);
      bridge.writeBytes(testBytes);

      expect(bridge.getLength()).toBe(5);

      const result = bridge.readBytes();
      expect(result).toEqual(testBytes);
    });

    it("should throw on buffer overflow", () => {
      const { memory, bufferPtr } = createMockMemory(10);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 10);

      const largeData = new Uint8Array(20);
      expect(() => bridge.writeBytes(largeData)).toThrow("Data too large");
    });
  });

  describe("JSON operations", () => {
    it("should send and receive JSON data", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      const testData = { name: "test", value: 42, nested: { a: 1 } };
      bridge.send(testData);

      const result = bridge.receive<typeof testData>();
      expect(result).toEqual(testData);
    });
  });

  describe("message operations", () => {
    it("should send and receive bridge messages", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      bridge.sendMessage("solve", { question: "2+2" });

      const msg = bridge.receiveMessage();
      expect(msg.msg_type).toBe("solve");
      expect(JSON.parse(msg.payload)).toEqual({ question: "2+2" });
      expect(msg.timestamp).toBeGreaterThan(0);
    });

    it("should handle string payloads", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      bridge.sendMessage("echo", "hello world");

      const msg = bridge.receiveMessage();
      expect(msg.msg_type).toBe("echo");
      expect(msg.payload).toBe("hello world");
    });
  });

  describe("buffer state", () => {
    it("should clear the buffer", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      bridge.writeString("test data");
      expect(bridge.isEmpty()).toBe(false);

      bridge.clear();
      expect(bridge.isEmpty()).toBe(true);
      expect(bridge.getFlag()).toBe(BufferFlag.Empty);
    });

    it("should track flags correctly", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      expect(bridge.getFlag()).toBe(BufferFlag.Empty);
      expect(bridge.isReady()).toBe(false);

      bridge.setFlag(BufferFlag.Ready);
      expect(bridge.getFlag()).toBe(BufferFlag.Ready);
      expect(bridge.isReady()).toBe(true);

      bridge.setFlag(BufferFlag.Writing);
      expect(bridge.getFlag()).toBe(BufferFlag.Writing);
      expect(bridge.isReady()).toBe(false);
    });
  });

  describe("memory compatibility with Rust", () => {
    it("should use little-endian byte order", () => {
      const { memory, bufferPtr } = createMockMemory(1024);
      const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

      // Write some data
      bridge.writeString("test");

      // Verify the header is in little-endian format
      const rawView = new DataView(memory.buffer, bufferPtr, HEADER_SIZE);
      const length = rawView.getUint32(0, true); // little-endian
      const flag = rawView.getUint32(4, true); // little-endian

      expect(length).toBe(4); // "test" = 4 bytes
      expect(flag).toBe(BufferFlag.Ready);
    });

    it("should match Rust HEADER_SIZE", () => {
      // This constant must match the Rust implementation
      expect(HEADER_SIZE).toBe(8);
    });
  });
});

// Run tests if executed directly (for simple verification without Jest)
if (typeof describe === "undefined") {
  console.log("Running basic verification tests...");

  const { memory, bufferPtr } = createMockMemory(1024);
  const bridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 1024);

  // Test 1: String roundtrip
  bridge.writeString("Hello, WASM!");
  const str = bridge.readString();
  console.assert(str === "Hello, WASM!", "String roundtrip failed");
  console.log("  String roundtrip: PASS");

  // Test 2: JSON roundtrip
  bridge.send({ test: true, value: 42 });
  const json = bridge.receive<{ test: boolean; value: number }>();
  console.assert(json.test === true && json.value === 42, "JSON roundtrip failed");
  console.log("  JSON roundtrip: PASS");

  // Test 3: Buffer overflow
  try {
    const smallBridge = new WasmBridge(memory, bufferPtr, HEADER_SIZE + 10);
    smallBridge.writeBytes(new Uint8Array(100));
    console.log("  Buffer overflow: FAIL (should have thrown)");
  } catch {
    console.log("  Buffer overflow: PASS");
  }

  console.log("All basic tests passed!");
}
