//! SSE (Server-Sent Events) stream parser for handling streaming API responses.

use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

/// Represents a parsed SSE event
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SseEvent {
    pub event_type: String,
    pub data: String,
    pub id: Option<String>,
}

/// SSE stream parser that handles chunked data
pub struct SseParser {
    buffer: String,
}

impl SseParser {
    pub fn new() -> Self {
        Self { buffer: String::new() }
    }

    /// Parse a chunk of SSE data, returning any complete events
    pub fn parse_chunk(&mut self, chunk: &str) -> Vec<SseEvent> {
        self.buffer.push_str(chunk);
        let mut events = Vec::new();

        // SSE events are separated by double newlines
        while let Some(pos) = self.buffer.find("\n\n") {
            let event_str = self.buffer[..pos].to_string();
            self.buffer = self.buffer[pos + 2..].to_string();

            if let Some(event) = Self::parse_event(&event_str) {
                events.push(event);
            }
        }

        events
    }

    fn parse_event(raw: &str) -> Option<SseEvent> {
        let mut event_type = "message".to_string();
        let mut data_lines = Vec::new();
        let mut id = None;

        for line in raw.lines() {
            if line.starts_with("event:") {
                event_type = line[6..].trim().to_string();
            } else if line.starts_with("data:") {
                data_lines.push(line[5..].trim().to_string());
            } else if line.starts_with("id:") {
                id = Some(line[3..].trim().to_string());
            }
        }

        if data_lines.is_empty() {
            return None;
        }

        Some(SseEvent { event_type, data: data_lines.join("\n"), id })
    }

    /// Clear the internal buffer
    pub fn clear(&mut self) {
        self.buffer.clear();
    }
}

impl Default for SseParser {
    fn default() -> Self {
        Self::new()
    }
}

/// WASM-bindable SSE parser
#[wasm_bindgen]
pub struct WasmSseParser {
    inner: SseParser,
}

#[wasm_bindgen]
impl WasmSseParser {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self { inner: SseParser::new() }
    }

    /// Parse a chunk and return events as JSON array
    pub fn parse_chunk(&mut self, chunk: &str) -> JsValue {
        let events = self.inner.parse_chunk(chunk);
        serde_wasm_bindgen::to_value(&events).unwrap_or(JsValue::NULL)
    }

    pub fn clear(&mut self) {
        self.inner.clear();
    }
}

impl Default for WasmSseParser {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_single_event() {
        let mut parser = SseParser::new();
        let events = parser.parse_chunk("data: hello world\n\n");
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].data, "hello world");
        assert_eq!(events[0].event_type, "message");
    }

    #[test]
    fn test_parse_event_with_type() {
        let mut parser = SseParser::new();
        let events = parser.parse_chunk("event: update\ndata: content\n\n");
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].event_type, "update");
        assert_eq!(events[0].data, "content");
    }

    #[test]
    fn test_parse_chunked_data() {
        let mut parser = SseParser::new();

        // First chunk - incomplete
        let events1 = parser.parse_chunk("data: hel");
        assert_eq!(events1.len(), 0);

        // Second chunk - completes the event
        let events2 = parser.parse_chunk("lo\n\n");
        assert_eq!(events2.len(), 1);
        assert_eq!(events2[0].data, "hello");
    }

    #[test]
    fn test_parse_multiple_events() {
        let mut parser = SseParser::new();
        let events = parser.parse_chunk("data: first\n\ndata: second\n\n");
        assert_eq!(events.len(), 2);
        assert_eq!(events[0].data, "first");
        assert_eq!(events[1].data, "second");
    }

    #[test]
    fn test_parse_event_with_id() {
        let mut parser = SseParser::new();
        let events = parser.parse_chunk("id: 123\ndata: test\n\n");
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].id, Some("123".to_string()));
    }

    #[test]
    fn test_multiline_data() {
        let mut parser = SseParser::new();
        let events = parser.parse_chunk("data: line1\ndata: line2\n\n");
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].data, "line1\nline2");
    }
}
