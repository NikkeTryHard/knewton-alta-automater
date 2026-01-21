//! Reactive State Machine Module
//!
//! Implements a state machine for tracking solver state using Leptos signals.
//! Provides reactive state transitions: Idle -> Solving -> Solved -> Error

use leptos::prelude::*;
use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

/// Default number of steps for solving (parse, solve, validate)
const DEFAULT_SOLVE_STEPS: u32 = 3;

/// Solver state enumeration
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum SolverStatus {
    #[default]
    Idle,
    Solving,
    Solved,
    Error,
}

impl std::fmt::Display for SolverStatus {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SolverStatus::Idle => write!(f, "idle"),
            SolverStatus::Solving => write!(f, "solving"),
            SolverStatus::Solved => write!(f, "solved"),
            SolverStatus::Error => write!(f, "error"),
        }
    }
}

/// Confidence level for answers
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize, Default)]
pub struct Confidence {
    pub value: f64,
    pub has_latex: bool,
    pub has_plus_c: bool,
    pub is_valid: bool,
}

impl Confidence {
    pub fn new(value: f64) -> Self {
        Confidence {
            value: value.clamp(0.0, 1.0),
            has_latex: false,
            has_plus_c: false,
            is_valid: true,
        }
    }

    pub fn high() -> Self {
        Confidence::new(0.9)
    }

    pub fn medium() -> Self {
        Confidence::new(0.7)
    }

    pub fn low() -> Self {
        Confidence::new(0.5)
    }

    /// Get confidence as a percentage string
    pub fn as_percent(&self) -> String {
        format!("{:.0}%", self.value * 100.0)
    }
}

/// Get current timestamp (works in both WASM and native)
fn get_timestamp() -> u64 {
    #[cfg(target_arch = "wasm32")]
    {
        js_sys::Date::now() as u64
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        use std::time::{SystemTime, UNIX_EPOCH};
        SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
    }
}

/// Solve progress tracking
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
pub struct SolveProgress {
    pub current_step: u32,
    pub total_steps: u32,
    pub message: String,
    pub started_at: Option<u64>,
    pub completed_at: Option<u64>,
}

impl SolveProgress {
    pub fn new() -> Self {
        SolveProgress::default()
    }

    pub fn start(&mut self, total_steps: u32) {
        self.current_step = 0;
        self.total_steps = total_steps;
        self.message = "Starting...".to_string();
        self.started_at = Some(get_timestamp());
        self.completed_at = None;
    }

    pub fn advance(&mut self, message: &str) {
        self.current_step = (self.current_step + 1).min(self.total_steps);
        self.message = message.to_string();
    }

    pub fn complete(&mut self) {
        self.current_step = self.total_steps;
        self.message = "Complete".to_string();
        self.completed_at = Some(get_timestamp());
    }

    pub fn progress_percent(&self) -> f64 {
        if self.total_steps == 0 {
            return 0.0;
        }
        (self.current_step as f64 / self.total_steps as f64) * 100.0
    }

    pub fn elapsed_ms(&self) -> Option<u64> {
        self.started_at.map(|start| {
            let end = self.completed_at.unwrap_or_else(get_timestamp);
            end.saturating_sub(start)
        })
    }
}

/// Core solver state containing all reactive data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
pub struct SolverStateData {
    pub status: SolverStatus,
    pub current_question: Option<String>,
    pub current_answer: Option<String>,
    pub progress: SolveProgress,
    pub confidence: Confidence,
    pub error_message: Option<String>,
    pub questions_solved: u32,
}

impl SolverStateData {
    pub fn new() -> Self {
        SolverStateData::default()
    }

    /// Transition to Solving state
    pub fn start_solving(&mut self, question: &str) {
        self.status = SolverStatus::Solving;
        self.current_question = Some(question.to_string());
        self.current_answer = None;
        self.error_message = None;
        self.progress.start(DEFAULT_SOLVE_STEPS); // parse, solve, validate
    }

    /// Transition to Solved state
    pub fn complete_solving(&mut self, answer: &str, confidence: Confidence) {
        self.status = SolverStatus::Solved;
        self.current_answer = Some(answer.to_string());
        self.confidence = confidence;
        self.progress.complete();
        self.questions_solved += 1;
    }

    /// Transition to Error state
    pub fn set_error(&mut self, message: &str) {
        self.status = SolverStatus::Error;
        self.error_message = Some(message.to_string());
        self.progress.complete();
    }

    /// Reset to Idle state
    pub fn reset(&mut self) {
        self.status = SolverStatus::Idle;
        self.current_question = None;
        self.current_answer = None;
        self.error_message = None;
        self.confidence = Confidence::default();
        self.progress = SolveProgress::new();
    }

    /// Check if currently solving
    pub fn is_solving(&self) -> bool {
        self.status == SolverStatus::Solving
    }

    /// Check if solved successfully
    pub fn is_solved(&self) -> bool {
        self.status == SolverStatus::Solved
    }

    /// Check if in error state
    pub fn has_error(&self) -> bool {
        self.status == SolverStatus::Error
    }
}

/// Reactive solver state using Leptos signals
/// This wraps SolverStateData with reactive capabilities
#[derive(Clone, Copy)]
pub struct SolverState {
    state: RwSignal<SolverStateData>,
}

impl SolverState {
    /// Create a new reactive solver state
    pub fn new() -> Self {
        SolverState { state: RwSignal::new(SolverStateData::new()) }
    }

    /// Get the current status
    pub fn status(&self) -> SolverStatus {
        self.state.get().status
    }

    /// Get the current question
    pub fn current_question(&self) -> Option<String> {
        self.state.get().current_question
    }

    /// Get the current answer
    pub fn current_answer(&self) -> Option<String> {
        self.state.get().current_answer
    }

    /// Get the confidence level
    pub fn confidence(&self) -> Confidence {
        self.state.get().confidence
    }

    /// Get the progress
    pub fn progress(&self) -> SolveProgress {
        self.state.get().progress
    }

    /// Get questions solved count
    pub fn questions_solved(&self) -> u32 {
        self.state.get().questions_solved
    }

    /// Get error message if any
    pub fn error_message(&self) -> Option<String> {
        self.state.get().error_message
    }

    /// Start solving a question
    pub fn start_solving(&self, question: &str) {
        self.state.update(|s| s.start_solving(question));
    }

    /// Update progress
    pub fn advance_progress(&self, message: &str) {
        self.state.update(|s| s.progress.advance(message));
    }

    /// Complete solving with an answer
    pub fn complete_solving(&self, answer: &str, confidence: Confidence) {
        self.state.update(|s| s.complete_solving(answer, confidence));
    }

    /// Set error state
    pub fn set_error(&self, message: &str) {
        self.state.update(|s| s.set_error(message));
    }

    /// Reset to idle
    pub fn reset(&self) {
        self.state.update(|s| s.reset());
    }

    /// Check if solving
    pub fn is_solving(&self) -> bool {
        self.state.get().is_solving()
    }

    /// Check if solved
    pub fn is_solved(&self) -> bool {
        self.state.get().is_solved()
    }

    /// Check if has error
    pub fn has_error(&self) -> bool {
        self.state.get().has_error()
    }

    /// Get the raw signal for reactive subscriptions
    pub fn signal(&self) -> RwSignal<SolverStateData> {
        self.state
    }

    /// Export state as JSON
    pub fn to_json(&self) -> String {
        serde_json::to_string(&self.state.get()).unwrap_or_default()
    }
}

impl Default for SolverState {
    fn default() -> Self {
        Self::new()
    }
}

// =============================================================================
// WASM Bindings for non-reactive usage
// =============================================================================

/// WASM-bindable state wrapper for JavaScript interop
#[wasm_bindgen]
pub struct WasmSolverState {
    data: SolverStateData,
}

#[wasm_bindgen]
impl WasmSolverState {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        WasmSolverState { data: SolverStateData::new() }
    }

    #[wasm_bindgen]
    pub fn get_status(&self) -> String {
        self.data.status.to_string()
    }

    #[wasm_bindgen]
    pub fn get_question(&self) -> Option<String> {
        self.data.current_question.clone()
    }

    #[wasm_bindgen]
    pub fn get_answer(&self) -> Option<String> {
        self.data.current_answer.clone()
    }

    #[wasm_bindgen]
    pub fn get_confidence(&self) -> f64 {
        self.data.confidence.value
    }

    #[wasm_bindgen]
    pub fn get_progress_percent(&self) -> f64 {
        self.data.progress.progress_percent()
    }

    #[wasm_bindgen]
    pub fn get_questions_solved(&self) -> u32 {
        self.data.questions_solved
    }

    #[wasm_bindgen]
    pub fn get_error(&self) -> Option<String> {
        self.data.error_message.clone()
    }

    #[wasm_bindgen]
    pub fn start_solving(&mut self, question: &str) {
        self.data.start_solving(question);
    }

    #[wasm_bindgen]
    pub fn advance_progress(&mut self, message: &str) {
        self.data.progress.advance(message);
    }

    #[wasm_bindgen]
    pub fn complete_solving(&mut self, answer: &str, confidence: f64) {
        self.data.complete_solving(answer, Confidence::new(confidence));
    }

    #[wasm_bindgen]
    pub fn set_error(&mut self, message: &str) {
        self.data.set_error(message);
    }

    #[wasm_bindgen]
    pub fn reset(&mut self) {
        self.data.reset();
    }

    #[wasm_bindgen]
    pub fn is_solving(&self) -> bool {
        self.data.is_solving()
    }

    #[wasm_bindgen]
    pub fn is_solved(&self) -> bool {
        self.data.is_solved()
    }

    #[wasm_bindgen]
    pub fn has_error(&self) -> bool {
        self.data.has_error()
    }

    #[wasm_bindgen]
    pub fn to_json(&self) -> String {
        serde_json::to_string(&self.data).unwrap_or_default()
    }
}

impl Default for WasmSolverState {
    fn default() -> Self {
        Self::new()
    }
}

// =============================================================================
// Tests
// =============================================================================

#[cfg(test)]
mod tests {
    use super::*;

    // =========================================================================
    // SolverStatus Tests
    // =========================================================================

    #[test]
    fn test_status_display() {
        assert_eq!(SolverStatus::Idle.to_string(), "idle");
        assert_eq!(SolverStatus::Solving.to_string(), "solving");
        assert_eq!(SolverStatus::Solved.to_string(), "solved");
        assert_eq!(SolverStatus::Error.to_string(), "error");
    }

    #[test]
    fn test_status_default() {
        let status: SolverStatus = Default::default();
        assert_eq!(status, SolverStatus::Idle);
    }

    // =========================================================================
    // Confidence Tests
    // =========================================================================

    #[test]
    fn test_confidence_clamp() {
        let high = Confidence::new(1.5);
        assert_eq!(high.value, 1.0);

        let low = Confidence::new(-0.5);
        assert_eq!(low.value, 0.0);
    }

    #[test]
    fn test_confidence_presets() {
        assert_eq!(Confidence::high().value, 0.9);
        assert_eq!(Confidence::medium().value, 0.7);
        assert_eq!(Confidence::low().value, 0.5);
    }

    #[test]
    fn test_confidence_percent() {
        let conf = Confidence::new(0.85);
        assert_eq!(conf.as_percent(), "85%");
    }

    // =========================================================================
    // SolveProgress Tests
    // =========================================================================

    #[test]
    fn test_progress_percent() {
        let mut progress = SolveProgress::new();
        progress.total_steps = 4;
        progress.current_step = 2;
        assert_eq!(progress.progress_percent(), 50.0);
    }

    #[test]
    fn test_progress_percent_zero_steps() {
        let progress = SolveProgress::new();
        assert_eq!(progress.progress_percent(), 0.0);
    }

    #[test]
    fn test_progress_advance() {
        let mut progress = SolveProgress::new();
        progress.total_steps = 3;
        progress.current_step = 0;

        progress.advance("Step 1");
        assert_eq!(progress.current_step, 1);
        assert_eq!(progress.message, "Step 1");

        progress.advance("Step 2");
        assert_eq!(progress.current_step, 2);
    }

    #[test]
    fn test_progress_advance_caps_at_total() {
        let mut progress = SolveProgress::new();
        progress.total_steps = 2;
        progress.current_step = 2;

        progress.advance("Extra step");
        assert_eq!(progress.current_step, 2); // Capped at total
    }

    // =========================================================================
    // SolverStateData Tests
    // =========================================================================

    #[test]
    fn test_state_default() {
        let state = SolverStateData::new();
        assert_eq!(state.status, SolverStatus::Idle);
        assert!(state.current_question.is_none());
        assert!(state.current_answer.is_none());
        assert_eq!(state.questions_solved, 0);
    }

    #[test]
    fn test_state_start_solving() {
        let mut state = SolverStateData::new();
        state.start_solving("What is 2+2?");

        assert_eq!(state.status, SolverStatus::Solving);
        assert_eq!(state.current_question, Some("What is 2+2?".to_string()));
        assert!(state.current_answer.is_none());
        assert!(state.error_message.is_none());
    }

    #[test]
    fn test_state_complete_solving() {
        let mut state = SolverStateData::new();
        state.start_solving("What is 2+2?");
        state.complete_solving("4", Confidence::high());

        assert_eq!(state.status, SolverStatus::Solved);
        assert_eq!(state.current_answer, Some("4".to_string()));
        assert_eq!(state.confidence.value, 0.9);
        assert_eq!(state.questions_solved, 1);
    }

    #[test]
    fn test_state_set_error() {
        let mut state = SolverStateData::new();
        state.start_solving("What is 2+2?");
        state.set_error("API timeout");

        assert_eq!(state.status, SolverStatus::Error);
        assert_eq!(state.error_message, Some("API timeout".to_string()));
    }

    #[test]
    fn test_state_reset() {
        let mut state = SolverStateData::new();
        state.start_solving("What is 2+2?");
        state.complete_solving("4", Confidence::high());
        state.reset();

        assert_eq!(state.status, SolverStatus::Idle);
        assert!(state.current_question.is_none());
        assert!(state.current_answer.is_none());
        assert!(state.error_message.is_none());
    }

    #[test]
    fn test_state_status_checks() {
        let mut state = SolverStateData::new();

        assert!(!state.is_solving());
        assert!(!state.is_solved());
        assert!(!state.has_error());

        state.start_solving("test");
        assert!(state.is_solving());

        state.complete_solving("answer", Confidence::medium());
        assert!(state.is_solved());

        state.reset();
        state.start_solving("test");
        state.set_error("error");
        assert!(state.has_error());
    }

    #[test]
    fn test_state_questions_solved_increments() {
        let mut state = SolverStateData::new();

        state.start_solving("Q1");
        state.complete_solving("A1", Confidence::high());
        assert_eq!(state.questions_solved, 1);

        state.reset();
        state.start_solving("Q2");
        state.complete_solving("A2", Confidence::high());
        assert_eq!(state.questions_solved, 2);
    }

    // =========================================================================
    // State Transition Flow Tests
    // =========================================================================

    #[test]
    fn test_full_solve_flow() {
        let mut state = SolverStateData::new();

        // Idle -> Solving
        assert_eq!(state.status, SolverStatus::Idle);
        state.start_solving("Integrate x^2");
        assert_eq!(state.status, SolverStatus::Solving);

        // Progress updates
        state.progress.advance("Parsing question");
        state.progress.advance("Computing solution");
        state.progress.advance("Validating answer");

        // Solving -> Solved
        state.complete_solving("x^3/3 + C", Confidence::high());
        assert_eq!(state.status, SolverStatus::Solved);
        assert_eq!(state.current_answer, Some("x^3/3 + C".to_string()));
    }

    #[test]
    fn test_error_recovery_flow() {
        let mut state = SolverStateData::new();

        // Start solving
        state.start_solving("Complex question");
        assert_eq!(state.status, SolverStatus::Solving);

        // Error occurs
        state.set_error("Network error");
        assert_eq!(state.status, SolverStatus::Error);

        // Reset and retry
        state.reset();
        assert_eq!(state.status, SolverStatus::Idle);

        state.start_solving("Complex question");
        state.complete_solving("Answer", Confidence::medium());
        assert_eq!(state.status, SolverStatus::Solved);
    }

    // =========================================================================
    // Serialization Tests
    // =========================================================================

    #[test]
    fn test_state_serialization() {
        let mut state = SolverStateData::new();
        state.start_solving("Test question");
        state.complete_solving("42", Confidence::new(0.85));

        let json = serde_json::to_string(&state).unwrap();
        assert!(json.contains("\"status\":\"solved\""));
        assert!(json.contains("\"current_answer\":\"42\""));

        let deserialized: SolverStateData = serde_json::from_str(&json).unwrap();
        assert_eq!(deserialized.status, SolverStatus::Solved);
        assert_eq!(deserialized.current_answer, Some("42".to_string()));
    }
}
