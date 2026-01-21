//! Overlay Component with Shadow DOM Injection
//!
//! Implements the main UI overlay using Leptos with Shadow DOM for perfect
//! CSS isolation from the host Knewton page.

use leptos::prelude::*;
use wasm_bindgen::prelude::*;
use web_sys::{Element, HtmlElement, ShadowRootInit, ShadowRootMode};

use crate::state::{SolverState, SolverStatus};
use crate::ui::styles::{confidence_class, status_class, OVERLAY_STYLES};

/// Configuration for the overlay
#[derive(Clone, Debug)]
pub struct OverlayConfig {
    pub auto_input: bool,
    pub auto_submit: bool,
    pub minimized: bool,
}

impl Default for OverlayConfig {
    fn default() -> Self {
        OverlayConfig { auto_input: true, auto_submit: false, minimized: false }
    }
}

/// SVG Icons as static strings
mod icons {
    pub const LOGO: &str = r#"<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>"#;

    pub const MINIMIZE: &str = r#"<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/></svg>"#;

    pub const CLOSE: &str = r#"<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>"#;

    pub const PLAY: &str = r#"<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>"#;

    pub const REFRESH: &str = r#"<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>"#;
}

/// Main Overlay Component
#[component]
pub fn Overlay(state: SolverState, #[prop(into)] on_solve: Callback<()>, #[prop(into)] on_reset: Callback<()>, #[prop(into)] on_close: Callback<()>, #[prop(into)] on_toggle_auto_input: Callback<bool>, #[prop(into)] on_toggle_auto_submit: Callback<bool>) -> impl IntoView {
    // Local UI state
    let (minimized, set_minimized) = signal(false);
    let (auto_input, set_auto_input) = signal(true);
    let (auto_submit, set_auto_submit) = signal(false);

    // Derived state from solver
    let status = move || state.status();
    let confidence = move || state.confidence();
    let current_answer = move || state.current_answer();
    let progress = move || state.progress();
    let questions_solved = move || state.questions_solved();
    let error_message = move || state.error_message();

    // Status display text
    let status_text = move || match status() {
        SolverStatus::Idle => "Ready",
        SolverStatus::Solving => "Solving...",
        SolverStatus::Solved => "Solved",
        SolverStatus::Error => "Error",
    };

    // Status class for styling
    let status_class_name = move || status_class(&status().to_string());

    // Confidence display
    let _confidence_value = move || confidence().value;
    let confidence_percent = move || confidence().as_percent();
    let confidence_class_name = move || confidence_class(confidence().value);

    // Progress percentage
    let progress_percent = move || progress().progress_percent();
    let progress_message = move || progress().message.clone();

    // Is solving check
    let is_solving = move || status() == SolverStatus::Solving;

    // Toggle handlers
    let toggle_auto_input = move |_| {
        let new_value = !auto_input.get();
        set_auto_input.set(new_value);
        on_toggle_auto_input.run(new_value);
    };

    let toggle_auto_submit = move |_| {
        let new_value = !auto_submit.get();
        set_auto_submit.set(new_value);
        on_toggle_auto_submit.run(new_value);
    };

    // Minimize toggle
    let toggle_minimize = move |_| {
        set_minimized.set(!minimized.get());
    };

    // Solve button handler
    let handle_solve = move |_| {
        on_solve.run(());
    };

    // Reset handler
    let handle_reset = move |_| {
        on_reset.run(());
    };

    // Close handler
    let handle_close = move |_| {
        on_close.run(());
    };

    view! {
        <div class=move || format!("ks-overlay{}", if minimized.get() { " minimized" } else { "" })>
            // Minimized icon (shown when minimized)
            <div class="ks-minimized-icon" on:click=toggle_minimize>
                <span inner_html=icons::LOGO></span>
            </div>

            // Header
            <div class="ks-header">
                <div class="ks-drag-handle"></div>
                <div class="ks-logo">
                    <span inner_html=icons::LOGO></span>
                    <span>"KnewtonSolver"</span>
                </div>
                <div class="ks-header-actions">
                    <button class="ks-icon-btn" on:click=toggle_minimize title="Minimize">
                        <span inner_html=icons::MINIMIZE></span>
                    </button>
                    <button class="ks-icon-btn close" on:click=handle_close title="Close">
                        <span inner_html=icons::CLOSE></span>
                    </button>
                </div>
            </div>

            // Content
            <div class="ks-content">
                // Status Section
                <div class="ks-status-section">
                    <div class="ks-status-row">
                        <span class="ks-status-label">"Status"</span>
                        <div class="ks-status-value">
                            <span class=move || format!("ks-status-dot {}", status_class_name())></span>
                            <span>{status_text}</span>
                        </div>
                    </div>

                    // Show confidence when solved
                    <Show when=move || status() == SolverStatus::Solved>
                        <div class="ks-status-row">
                            <span class="ks-status-label">"Confidence"</span>
                            <span class=move || format!("ks-confidence {}", confidence_class_name())>
                                {confidence_percent}
                            </span>
                        </div>
                    </Show>
                </div>

                // Progress bar (shown when solving)
                <Show when=is_solving>
                    <div class="ks-progress-container">
                        <div class="ks-progress-bar">
                            <div
                                class="ks-progress-fill"
                                style=move || format!("width: {}%", progress_percent())
                            ></div>
                        </div>
                        <span class="ks-progress-text">{progress_message}</span>
                    </div>
                </Show>

                // Error message
                <Show when=move || error_message().is_some()>
                    <div class="ks-error">
                        {move || error_message().unwrap_or_default()}
                    </div>
                </Show>

                // Answer display (shown when solved)
                <Show when=move || current_answer().is_some()>
                    <div class="ks-answer-section">
                        <div class="ks-answer-label">"Answer"</div>
                        <div class="ks-answer-content">
                            {move || current_answer().unwrap_or_default()}
                        </div>
                    </div>
                </Show>

                // Controls
                <div class="ks-controls">
                    // Solve/Reset button
                    <Show
                        when=move || status() != SolverStatus::Solved
                        fallback=move || view! {
                            <button class="ks-btn ks-btn-secondary" on:click=handle_reset>
                                <span inner_html=icons::REFRESH></span>
                                <span>"Reset"</span>
                            </button>
                        }
                    >
                        <button
                            class="ks-btn ks-btn-primary"
                            on:click=handle_solve
                            disabled=is_solving
                        >
                            <Show
                                when=is_solving
                                fallback=move || view! {
                                    <span inner_html=icons::PLAY></span>
                                    <span>"Solve Problem"</span>
                                }
                            >
                                <span class="ks-spinner"></span>
                                <span>"Solving..."</span>
                            </Show>
                        </button>
                    </Show>

                    // Toggle options
                    <div class="ks-toggle-group">
                        <div
                            class=move || format!("ks-toggle-option{}", if auto_input.get() { " active" } else { "" })
                            on:click=toggle_auto_input
                        >
                            <span class="ks-toggle-slider"></span>
                            <span class="ks-toggle-label">"Auto-input answer"</span>
                        </div>
                        <div
                            class=move || format!("ks-toggle-option{}", if auto_submit.get() { " active" } else { "" })
                            on:click=toggle_auto_submit
                        >
                            <span class="ks-toggle-slider"></span>
                            <span class="ks-toggle-label">"Auto-submit"</span>
                        </div>
                    </div>
                </div>
            </div>

            // Footer
            <div class="ks-footer">
                <div class="ks-stats">
                    <div class="ks-stat">
                        <span>"Solved:"</span>
                        <span class="ks-stat-value">{questions_solved}</span>
                    </div>
                </div>
            </div>
        </div>
    }
}

/// Shadow DOM Host Element ID
const SHADOW_HOST_ID: &str = "knewton-solver-shadow-host";

/// Inject the overlay into the page using Shadow DOM for CSS isolation
#[wasm_bindgen]
pub fn inject_overlay() -> Result<(), JsValue> {
    let window = web_sys::window().ok_or("No window object")?;
    let document = window.document().ok_or("No document object")?;

    // Check if already injected
    if document.get_element_by_id(SHADOW_HOST_ID).is_some() {
        web_sys::console::log_1(&"[KnewtonSolver] Overlay already injected".into());
        return Ok(());
    }

    // Create the shadow host element
    let host = document.create_element("div")?;
    host.set_id(SHADOW_HOST_ID);

    // Style the host to not interfere with page layout
    let host_element: &HtmlElement = host.unchecked_ref();
    let style = host_element.style();
    style.set_property("position", "fixed")?;
    style.set_property("top", "0")?;
    style.set_property("left", "0")?;
    style.set_property("width", "0")?;
    style.set_property("height", "0")?;
    style.set_property("overflow", "visible")?;
    style.set_property("z-index", "2147483647")?;
    style.set_property("pointer-events", "none")?;

    // Attach shadow root
    let shadow_init = ShadowRootInit::new(ShadowRootMode::Open);
    let shadow_root = host.attach_shadow(&shadow_init)?;

    // Inject styles into shadow DOM
    let style_element = document.create_element("style")?;
    style_element.set_text_content(Some(OVERLAY_STYLES));
    shadow_root.append_child(&style_element)?;

    // Create container for Leptos to mount into
    let container = document.create_element("div")?;
    container.set_id("ks-leptos-root");

    // Enable pointer events on the container
    let container_element: &HtmlElement = container.unchecked_ref();
    container_element.style().set_property("pointer-events", "auto")?;

    shadow_root.append_child(&container)?;

    // Append host to body
    let body = document.body().ok_or("No body element")?;
    body.append_child(&host)?;

    web_sys::console::log_1(&"[KnewtonSolver] Shadow DOM host injected successfully".into());

    Ok(())
}

/// Mount the Leptos overlay component into the Shadow DOM
#[wasm_bindgen]
pub fn mount_overlay() -> Result<(), JsValue> {
    // First inject the shadow DOM structure
    inject_overlay()?;

    let window = web_sys::window().ok_or("No window object")?;
    let document = window.document().ok_or("No document object")?;

    // Get the shadow host
    let host = document.get_element_by_id(SHADOW_HOST_ID).ok_or("Shadow host not found")?;

    // Get the shadow root
    let shadow_root = host.shadow_root().ok_or("Shadow root not found")?;

    // Get the container element inside shadow DOM
    let container: Element = shadow_root.get_element_by_id("ks-leptos-root").ok_or("Leptos root not found in shadow DOM")?;

    // Create solver state
    let state = SolverState::new();

    // Create callbacks (no-op for now, will be wired up later)
    let on_solve = Callback::new(move |_| {
        web_sys::console::log_1(&"[KnewtonSolver] Solve clicked".into());
    });

    let on_reset = Callback::new(move |_| {
        web_sys::console::log_1(&"[KnewtonSolver] Reset clicked".into());
    });

    let on_close = Callback::new(move |_| {
        web_sys::console::log_1(&"[KnewtonSolver] Close clicked".into());
        // Remove the overlay
        if let Some(host) = web_sys::window().and_then(|w| w.document()).and_then(|d| d.get_element_by_id(SHADOW_HOST_ID)) {
            let _ = host.remove();
        }
    });

    let on_toggle_auto_input = Callback::new(move |enabled: bool| {
        web_sys::console::log_1(&format!("[KnewtonSolver] Auto-input: {}", enabled).into());
    });

    let on_toggle_auto_submit = Callback::new(move |enabled: bool| {
        web_sys::console::log_1(&format!("[KnewtonSolver] Auto-submit: {}", enabled).into());
    });

    // Mount Leptos component to the shadow DOM container
    // Use .forget() to keep the view permanently mounted
    leptos::mount::mount_to(container.unchecked_into(), move || {
        view! {
            <Overlay
                state=state
                on_solve=on_solve
                on_reset=on_reset
                on_close=on_close
                on_toggle_auto_input=on_toggle_auto_input
                on_toggle_auto_submit=on_toggle_auto_submit
            />
        }
    })
    .forget();

    web_sys::console::log_1(&"[KnewtonSolver] Overlay mounted successfully".into());

    Ok(())
}

/// Remove the overlay from the page
#[wasm_bindgen]
pub fn remove_overlay() -> Result<(), JsValue> {
    let window = web_sys::window().ok_or("No window object")?;
    let document = window.document().ok_or("No document object")?;

    if let Some(host) = document.get_element_by_id(SHADOW_HOST_ID) {
        host.remove();
        web_sys::console::log_1(&"[KnewtonSolver] Overlay removed".into());
    }

    Ok(())
}

/// Check if the overlay is currently visible
#[wasm_bindgen]
pub fn is_overlay_visible() -> bool {
    web_sys::window().and_then(|w| w.document()).and_then(|d| d.get_element_by_id(SHADOW_HOST_ID)).is_some()
}

// =============================================================================
// Tests
// =============================================================================

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_confidence_class() {
        assert_eq!(confidence_class(0.9), "high");
        assert_eq!(confidence_class(0.8), "high");
        assert_eq!(confidence_class(0.7), "medium");
        assert_eq!(confidence_class(0.6), "medium");
        assert_eq!(confidence_class(0.5), "low");
        assert_eq!(confidence_class(0.3), "low");
    }

    #[test]
    fn test_status_class() {
        assert_eq!(status_class("idle"), "idle");
        assert_eq!(status_class("solving"), "solving");
        assert_eq!(status_class("solved"), "solved");
        assert_eq!(status_class("error"), "error");
        assert_eq!(status_class("unknown"), "idle");
    }

    #[test]
    fn test_overlay_config_default() {
        let config = OverlayConfig::default();
        assert!(config.auto_input);
        assert!(!config.auto_submit);
        assert!(!config.minimized);
    }
}
