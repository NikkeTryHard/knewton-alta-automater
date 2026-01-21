//! Shared Memory Bridge for high-performance JS-WASM communication.
//!
//! This module provides a zero-copy shared buffer mechanism for passing data
//! between JavaScript and WebAssembly with minimal overhead.

use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

/// Header size in bytes (4 bytes for length, 4 bytes for flags)
pub const HEADER_SIZE: usize = 8;

/// Default buffer capacity
const DEFAULT_CAPACITY: usize = 4096;

/// Flags for buffer state
#[repr(u32)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum BufferFlag {
    Empty = 0,
    Ready = 1,
    Reading = 2,
    Writing = 3,
}

/// Error type for buffer operations (works on both native and WASM)
#[derive(Debug, Clone)]
pub struct BridgeError {
    pub message: String,
}

impl BridgeError {
    pub fn new(msg: &str) -> Self {
        BridgeError { message: msg.to_string() }
    }
}

impl std::fmt::Display for BridgeError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.message)
    }
}

impl std::error::Error for BridgeError {}

impl From<BridgeError> for JsValue {
    fn from(err: BridgeError) -> JsValue {
        JsValue::from_str(&err.message)
    }
}

/// A shared buffer for high-performance JS-WASM communication.
///
/// Memory layout:
/// - Bytes 0-3: Data length (u32, little-endian)
/// - Bytes 4-7: Flags (u32, little-endian)
/// - Bytes 8+: Data payload
#[wasm_bindgen]
pub struct SharedBuffer {
    buffer: Vec<u8>,
    capacity: usize,
}

#[wasm_bindgen]
impl SharedBuffer {
    /// Create a new SharedBuffer with the default capacity.
    #[wasm_bindgen(constructor)]
    pub fn new() -> SharedBuffer {
        Self::with_capacity(DEFAULT_CAPACITY)
    }

    /// Create a new SharedBuffer with a specific capacity.
    #[wasm_bindgen]
    pub fn with_capacity(capacity: usize) -> SharedBuffer {
        let total_size = HEADER_SIZE + capacity;
        let mut buffer = vec![0u8; total_size];

        // Initialize header
        Self::write_u32_internal(&mut buffer, 0, 0); // length = 0
        Self::write_u32_internal(&mut buffer, 4, BufferFlag::Empty as u32); // flag = Empty

        SharedBuffer { buffer, capacity }
    }

    /// Get a pointer to the buffer for JS to create a view.
    #[wasm_bindgen]
    pub fn ptr(&self) -> *const u8 {
        self.buffer.as_ptr()
    }

    /// Get the total buffer size (header + capacity).
    #[wasm_bindgen]
    pub fn size(&self) -> usize {
        self.buffer.len()
    }

    /// Get the data capacity (excluding header).
    #[wasm_bindgen]
    pub fn capacity(&self) -> usize {
        self.capacity
    }

    /// Get the current data length.
    #[wasm_bindgen]
    pub fn len(&self) -> usize {
        Self::read_u32_internal(&self.buffer, 0) as usize
    }

    /// Check if buffer is empty.
    #[wasm_bindgen]
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Get the current buffer flag.
    #[wasm_bindgen]
    pub fn flag(&self) -> u32 {
        Self::read_u32_internal(&self.buffer, 4)
    }

    /// Set the buffer flag.
    #[wasm_bindgen]
    pub fn set_flag(&mut self, flag: u32) {
        Self::write_u32_internal(&mut self.buffer, 4, flag);
    }

    /// Clear the buffer.
    #[wasm_bindgen]
    pub fn clear(&mut self) {
        Self::write_u32_internal(&mut self.buffer, 0, 0);
        self.set_flag(BufferFlag::Empty as u32);
    }

    // Internal helper: Read a u32 from buffer at offset (little-endian)
    fn read_u32_internal(buffer: &[u8], offset: usize) -> u32 {
        u32::from_le_bytes([buffer[offset], buffer[offset + 1], buffer[offset + 2], buffer[offset + 3]])
    }

    // Internal helper: Write a u32 to buffer at offset (little-endian)
    fn write_u32_internal(buffer: &mut [u8], offset: usize, value: u32) {
        let bytes = value.to_le_bytes();
        buffer[offset..offset + 4].copy_from_slice(&bytes);
    }
}

// Native Rust methods (no JsValue dependency for testing)
impl SharedBuffer {
    /// Write a string to the buffer (native version).
    pub fn write_str(&mut self, data: &str) -> Result<(), BridgeError> {
        let bytes = data.as_bytes();
        self.write_data(bytes)
    }

    /// Read a string from the buffer (native version).
    pub fn read_str(&self) -> Result<String, BridgeError> {
        let bytes = self.read_data()?;
        String::from_utf8(bytes).map_err(|e| BridgeError::new(&format!("UTF-8 decode error: {}", e)))
    }

    /// Write raw bytes to the buffer (native version).
    pub fn write_data(&mut self, data: &[u8]) -> Result<(), BridgeError> {
        if data.len() > self.capacity {
            return Err(BridgeError::new(&format!("Data too large: {} bytes exceeds capacity of {} bytes", data.len(), self.capacity)));
        }

        self.set_flag(BufferFlag::Writing as u32);

        // Write length
        Self::write_u32_internal(&mut self.buffer, 0, data.len() as u32);

        // Write data
        self.buffer[HEADER_SIZE..HEADER_SIZE + data.len()].copy_from_slice(data);

        self.set_flag(BufferFlag::Ready as u32);
        Ok(())
    }

    /// Read raw bytes from the buffer (native version).
    pub fn read_data(&self) -> Result<Vec<u8>, BridgeError> {
        let len = self.len();
        if len > self.capacity {
            return Err(BridgeError::new("Invalid buffer length"));
        }

        Ok(self.buffer[HEADER_SIZE..HEADER_SIZE + len].to_vec())
    }

    /// Write a JSON-serializable value to the buffer.
    pub fn write_json<T: Serialize>(&mut self, value: &T) -> Result<(), BridgeError> {
        let json = serde_json::to_string(value).map_err(|e| BridgeError::new(&format!("JSON serialize error: {}", e)))?;
        self.write_str(&json)
    }

    /// Read a JSON value from the buffer.
    pub fn read_json<T: for<'de> Deserialize<'de>>(&self) -> Result<T, BridgeError> {
        let json = self.read_str()?;
        serde_json::from_str(&json).map_err(|e| BridgeError::new(&format!("JSON deserialize error: {}", e)))
    }

    /// Get direct access to the internal buffer for JS interop.
    pub fn as_slice(&self) -> &[u8] {
        &self.buffer
    }

    /// Get mutable access to the internal buffer for JS interop.
    pub fn as_mut_slice(&mut self) -> &mut [u8] {
        &mut self.buffer
    }
}

// WASM-specific bindings that wrap the native methods
#[wasm_bindgen]
impl SharedBuffer {
    /// Write a string to the buffer (JS binding).
    #[wasm_bindgen]
    pub fn write_string(&mut self, data: &str) -> Result<(), JsValue> {
        self.write_str(data).map_err(|e| e.into())
    }

    /// Read a string from the buffer (JS binding).
    #[wasm_bindgen]
    pub fn read_string(&self) -> Result<String, JsValue> {
        self.read_str().map_err(|e| e.into())
    }

    /// Write raw bytes to the buffer (JS binding).
    #[wasm_bindgen]
    pub fn write_bytes(&mut self, data: &[u8]) -> Result<(), JsValue> {
        self.write_data(data).map_err(|e| e.into())
    }

    /// Read raw bytes from the buffer (JS binding).
    #[wasm_bindgen]
    pub fn read_bytes(&self) -> Result<Vec<u8>, JsValue> {
        self.read_data().map_err(|e| e.into())
    }
}

impl Default for SharedBuffer {
    fn default() -> Self {
        Self::new()
    }
}

/// Convenience function to create a shared buffer from JS.
#[wasm_bindgen]
pub fn create_shared_buffer(capacity: usize) -> SharedBuffer {
    SharedBuffer::with_capacity(capacity)
}

/// Get the header size constant for JS.
#[wasm_bindgen]
pub fn get_header_size() -> usize {
    HEADER_SIZE
}

// =============================================================================
// Message Types for structured communication
// =============================================================================

/// A typed message for the bridge protocol.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct BridgeMessage {
    pub msg_type: String,
    pub payload: String,
    pub timestamp: u64,
}

impl BridgeMessage {
    pub fn new(msg_type: &str, payload: &str) -> Self {
        BridgeMessage {
            msg_type: msg_type.to_string(),
            payload: payload.to_string(),
            timestamp: 0, // JS will set this
        }
    }
}

/// Write a bridge message to the shared buffer.
#[wasm_bindgen]
pub fn write_bridge_message(buffer: &mut SharedBuffer, msg_type: &str, payload: &str) -> Result<(), JsValue> {
    let msg = BridgeMessage::new(msg_type, payload);
    buffer.write_json(&msg).map_err(|e| e.into())
}

/// Read a bridge message from the shared buffer.
/// Returns a JsValue containing {msg_type, payload, timestamp}.
#[wasm_bindgen]
pub fn read_bridge_message(buffer: &SharedBuffer) -> Result<JsValue, JsValue> {
    let msg: BridgeMessage = buffer.read_json().map_err(|e| -> JsValue { e.into() })?;
    serde_wasm_bindgen::to_value(&msg).map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_shared_buffer_creation() {
        let buffer = SharedBuffer::new();
        assert_eq!(buffer.capacity(), DEFAULT_CAPACITY);
        assert_eq!(buffer.len(), 0);
        assert!(buffer.is_empty());
        assert_eq!(buffer.flag(), BufferFlag::Empty as u32);
    }

    #[test]
    fn test_shared_buffer_with_capacity() {
        let buffer = SharedBuffer::with_capacity(1024);
        assert_eq!(buffer.capacity(), 1024);
        assert_eq!(buffer.size(), HEADER_SIZE + 1024);
    }

    #[test]
    fn test_write_read_string() {
        let mut buffer = SharedBuffer::new();
        let test_str = "Hello, WASM!";

        buffer.write_str(test_str).unwrap();
        assert_eq!(buffer.len(), test_str.len());
        assert_eq!(buffer.flag(), BufferFlag::Ready as u32);

        let result = buffer.read_str().unwrap();
        assert_eq!(result, test_str);
    }

    #[test]
    fn test_write_read_bytes() {
        let mut buffer = SharedBuffer::new();
        let test_bytes = vec![1, 2, 3, 4, 5];

        buffer.write_data(&test_bytes).unwrap();
        assert_eq!(buffer.len(), test_bytes.len());

        let result = buffer.read_data().unwrap();
        assert_eq!(result, test_bytes);
    }

    #[test]
    fn test_buffer_overflow() {
        let mut buffer = SharedBuffer::with_capacity(10);
        let large_data = vec![0u8; 20];

        let result = buffer.write_data(&large_data);
        assert!(result.is_err());
        assert!(result.unwrap_err().message.contains("Data too large"));
    }

    #[test]
    fn test_clear() {
        let mut buffer = SharedBuffer::new();
        buffer.write_str("test").unwrap();
        assert!(!buffer.is_empty());

        buffer.clear();
        assert!(buffer.is_empty());
        assert_eq!(buffer.flag(), BufferFlag::Empty as u32);
    }

    #[test]
    fn test_json_roundtrip() {
        let mut buffer = SharedBuffer::new();
        let msg = BridgeMessage::new("test", "payload data");

        buffer.write_json(&msg).unwrap();
        let result: BridgeMessage = buffer.read_json().unwrap();

        assert_eq!(result.msg_type, "test");
        assert_eq!(result.payload, "payload data");
    }

    #[test]
    fn test_bridge_message_creation() {
        let msg = BridgeMessage::new("solve", r#"{"question": "2+2"}"#);
        assert_eq!(msg.msg_type, "solve");
        assert_eq!(msg.payload, r#"{"question": "2+2"}"#);
        assert_eq!(msg.timestamp, 0);
    }

    #[test]
    fn test_buffer_pointer() {
        let buffer = SharedBuffer::with_capacity(100);
        let ptr = buffer.ptr();
        assert!(!ptr.is_null());
        assert_eq!(buffer.size(), HEADER_SIZE + 100);
    }

    #[test]
    fn test_buffer_flags() {
        let mut buffer = SharedBuffer::new();
        assert_eq!(buffer.flag(), BufferFlag::Empty as u32);

        buffer.set_flag(BufferFlag::Ready as u32);
        assert_eq!(buffer.flag(), BufferFlag::Ready as u32);

        buffer.set_flag(BufferFlag::Writing as u32);
        assert_eq!(buffer.flag(), BufferFlag::Writing as u32);
    }

    #[test]
    fn test_unicode_string() {
        let mut buffer = SharedBuffer::new();
        let test_str = "Hello, \u{4e16}\u{754c}! \u{1f600}"; // "Hello, World!" with Chinese and emoji

        buffer.write_str(test_str).unwrap();
        let result = buffer.read_str().unwrap();
        assert_eq!(result, test_str);
    }

    #[test]
    fn test_empty_data() {
        let mut buffer = SharedBuffer::new();

        buffer.write_data(&[]).unwrap();
        assert_eq!(buffer.len(), 0);
        assert_eq!(buffer.flag(), BufferFlag::Ready as u32);

        let result = buffer.read_data().unwrap();
        assert!(result.is_empty());
    }

    #[test]
    fn test_invalid_utf8() {
        let mut buffer = SharedBuffer::new();
        buffer.write_data(&[0xFF, 0xFE]).unwrap();
        let result = buffer.read_str();
        assert!(result.is_err());
    }
}
