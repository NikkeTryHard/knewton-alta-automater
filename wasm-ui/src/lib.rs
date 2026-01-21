use leptos::prelude::*;
use wasm_bindgen::prelude::*;
use web_sys::HtmlElement;

// Shared memory bridge module
pub mod bridge;

// Answer parser module (migrated from answer-parser.js)
pub mod parser;

// Reactive state machine module
pub mod state;

// UI components with Shadow DOM injection
pub mod ui;

/// Initialize the Leptos application - entry point for Trunk
pub fn main() {
    // Set up panic hook for better WASM debugging
    console_error_panic_hook::set_once();

    web_sys::console::log_1(&"[KnewtonSolver] Leptos WASM module initializing".into());

    // Check URL for simulation mode
    let is_simulation = web_sys::window().and_then(|w| w.location().search().ok()).map(|s| s.contains("simulation=true")).unwrap_or(false);

    if is_simulation {
        web_sys::console::log_1(&"[KnewtonSolver] Running in simulation mode".into());
        leptos::mount::mount_to_body(SimulationApp);
    } else {
        leptos::mount::mount_to_body(App);
    }
}

/// Root application component
#[component]
fn App() -> impl IntoView {
    view! {
        <main>
            <h1>"Knewton UI"</h1>
            <p>"Leptos application initialized successfully."</p>
        </main>
    }
}

/// Simulation mode component for visual verification
#[component]
fn SimulationApp() -> impl IntoView {
    use crate::state::{Confidence, SolverState};

    // Create solver state for testing
    let solver_state = SolverState::new();

    // Action handlers that update solver state
    let state_for_solve = solver_state;
    let on_solve = Callback::new(move |_| {
        web_sys::console::log_1(&"[Simulation] Solve triggered".into());
        state_for_solve.start_solving("What is the integral of x^2?");

        // Simulate progress
        let state = state_for_solve;
        let closure = Closure::once(Box::new(move || {
            state.advance_progress("Parsing question...");
        }) as Box<dyn FnOnce()>);
        let _ = web_sys::window().unwrap().set_timeout_with_callback_and_timeout_and_arguments_0(closure.as_ref().unchecked_ref(), 500);
        closure.forget();

        // Simulate completion
        let state2 = state_for_solve;
        let closure2 = Closure::once(Box::new(move || {
            state2.complete_solving("x^3/3 + C", Confidence::high());
        }) as Box<dyn FnOnce()>);
        let _ = web_sys::window().unwrap().set_timeout_with_callback_and_timeout_and_arguments_0(closure2.as_ref().unchecked_ref(), 1500);
        closure2.forget();
    });

    let state_for_reset = solver_state;
    let on_reset = Callback::new(move |_| {
        web_sys::console::log_1(&"[Simulation] Reset triggered".into());
        state_for_reset.reset();
    });

    let on_close = Callback::new(move |_| {
        web_sys::console::log_1(&"[Simulation] Close triggered".into());
    });

    let on_toggle_auto_input = Callback::new(move |enabled: bool| {
        web_sys::console::log_1(&format!("[Simulation] Auto-input: {}", enabled).into());
    });

    let on_toggle_auto_submit = Callback::new(move |enabled: bool| {
        web_sys::console::log_1(&format!("[Simulation] Auto-submit: {}", enabled).into());
    });

    view! {
        <div style="min-height: 100vh; background: #1a1a2e; padding: 20px; font-family: system-ui, sans-serif;">
            <div style="max-width: 600px; margin: 0 auto; color: #fafafa;">
                <h1 style="color: #6366f1; margin-bottom: 20px;">"KnewtonSolver UI Simulation"</h1>
                <p style="color: #a1a1aa; margin-bottom: 30px;">
                    "This page simulates the overlay UI for visual verification. "
                    "The overlay component is rendered below with full interactivity."
                </p>

                <div style="background: #0a0a0b; border-radius: 14px; padding: 20px; margin-bottom: 20px;">
                    <h2 style="font-size: 16px; margin-bottom: 16px; color: #fafafa;">"Overlay Preview"</h2>
                    <div style="position: relative; min-height: 400px;">
                        <ui::Overlay
                            state=solver_state
                            on_solve=on_solve
                            on_reset=on_reset
                            on_close=on_close
                            on_toggle_auto_input=on_toggle_auto_input
                            on_toggle_auto_submit=on_toggle_auto_submit
                        />
                    </div>
                </div>

                <div style="background: #141416; border-radius: 10px; padding: 16px; color: #71717a; font-size: 13px;">
                    <p>"Note: In production, this component is injected into the Knewton page using Shadow DOM for CSS isolation."</p>
                </div>
            </div>
        </div>
    }
}

// =============================================================================
// Utility Functions (preserved from original implementation)
// =============================================================================

/// Fast string parsing for LaTeX answers
#[wasm_bindgen]
pub fn parse_latex_answer(response: &str) -> String {
    // Strip any markdown code blocks
    let cleaned = response.trim().trim_start_matches("```latex").trim_start_matches("```").trim_end_matches("```").trim();

    // Remove any "Answer:" prefix
    let answer = if let Some(idx) = cleaned.find(':') {
        if idx < 10 {
            cleaned[idx + 1..].trim()
        } else {
            cleaned
        }
    } else {
        cleaned
    };

    answer.to_string()
}

/// Validate LaTeX syntax quickly
#[wasm_bindgen]
pub fn validate_latex(latex: &str) -> bool {
    let mut brace_count = 0i32;
    let mut paren_count = 0i32;

    for c in latex.chars() {
        match c {
            '{' => brace_count += 1,
            '}' => brace_count -= 1,
            '(' => paren_count += 1,
            ')' => paren_count -= 1,
            _ => {}
        }
        if brace_count < 0 || paren_count < 0 {
            return false;
        }
    }

    brace_count == 0 && paren_count == 0
}

/// Fast confidence score calculation based on response patterns
#[wasm_bindgen]
pub fn calculate_confidence(response: &str) -> f64 {
    let len = response.len();
    let has_latex = response.contains('\\') || response.contains('^') || response.contains('_');
    let has_plus_c = response.contains("+ C") || response.contains("+C");
    let is_short = len < 200;
    let is_valid = validate_latex(response);

    let mut confidence: f64 = 0.5;

    if has_latex {
        confidence += 0.15;
    }
    if has_plus_c {
        confidence += 0.1;
    }
    if is_short {
        confidence += 0.15;
    }
    if is_valid {
        confidence += 0.1;
    }

    if confidence > 1.0 {
        1.0
    } else {
        confidence
    }
}

/// UI State management in WASM for speed
#[wasm_bindgen]
pub struct UIState {
    is_solving: bool,
    current_tab: String,
    auto_input: bool,
    auto_submit: bool,
}

#[wasm_bindgen]
impl UIState {
    #[wasm_bindgen(constructor)]
    pub fn new() -> UIState {
        UIState {
            is_solving: false,
            current_tab: String::from("solve"),
            auto_input: true,
            auto_submit: false,
        }
    }

    #[wasm_bindgen]
    pub fn set_solving(&mut self, solving: bool) {
        self.is_solving = solving;
    }

    #[wasm_bindgen]
    pub fn is_solving(&self) -> bool {
        self.is_solving
    }

    #[wasm_bindgen]
    pub fn set_tab(&mut self, tab: &str) {
        self.current_tab = tab.to_string();
    }

    #[wasm_bindgen]
    pub fn get_tab(&self) -> String {
        self.current_tab.clone()
    }

    #[wasm_bindgen]
    pub fn toggle_auto_input(&mut self) -> bool {
        self.auto_input = !self.auto_input;
        self.auto_input
    }

    #[wasm_bindgen]
    pub fn toggle_auto_submit(&mut self) -> bool {
        self.auto_submit = !self.auto_submit;
        self.auto_submit
    }
}

/// DOM manipulation helpers - blazing fast in WASM
#[wasm_bindgen]
pub fn create_ripple_effect(x: f64, y: f64, element_id: &str) -> Result<(), JsValue> {
    let window = web_sys::window().ok_or("no window")?;
    let document = window.document().ok_or("no document")?;

    if let Some(element) = document.get_element_by_id(element_id) {
        let ripple = document.create_element("span")?;
        ripple.set_class_name("ripple");

        let style = ripple.unchecked_ref::<HtmlElement>().style();
        style.set_property("left", &format!("{}px", x))?;
        style.set_property("top", &format!("{}px", y))?;

        element.append_child(&ripple)?;

        // Remove after animation (300ms)
        let ripple_clone = ripple.clone();
        let closure = Closure::once(Box::new(move || {
            let _ = ripple_clone.remove();
        }) as Box<dyn FnOnce()>);

        window.set_timeout_with_callback_and_timeout_and_arguments_0(closure.as_ref().unchecked_ref(), 300)?;
        closure.forget();
    }

    Ok(())
}

/// Smooth number animation for stats
#[wasm_bindgen]
pub fn animate_number(from: f64, to: f64, progress: f64) -> f64 {
    let eased = 1.0 - (1.0 - progress).powi(3); // ease-out cubic
    from + (to - from) * eased
}

/// Format time elapsed
#[wasm_bindgen]
pub fn format_elapsed(ms: u32) -> String {
    if ms < 1000 {
        format!("{}ms", ms)
    } else if ms < 60000 {
        format!("{:.1}s", ms as f64 / 1000.0)
    } else {
        format!("{}m {}s", ms / 60000, (ms % 60000) / 1000)
    }
}
