//! Embedded CSS Styles for Shadow DOM
//!
//! Contains all styles for the overlay UI. These are injected into the Shadow DOM
//! to ensure complete isolation from the host page's CSS.

/// Complete CSS for the overlay UI matching the popup.css dark theme aesthetic
pub const OVERLAY_STYLES: &str = r#"
/* CSS Reset for Shadow DOM */
*, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
}

/* CSS Variables - matching popup.css */
:host {
    --bg-primary: #0a0a0b;
    --bg-secondary: #141416;
    --bg-tertiary: #1c1c1f;
    --bg-hover: #252528;
    --border-color: #2a2a2d;
    --text-primary: #fafafa;
    --text-secondary: #a1a1aa;
    --text-muted: #71717a;
    --accent: #6366f1;
    --accent-hover: #818cf8;
    --accent-glow: rgba(99, 102, 241, 0.3);
    --success: #22c55e;
    --warning: #f59e0b;
    --error: #ef4444;
    --radius-sm: 6px;
    --radius-md: 10px;
    --radius-lg: 14px;
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
    --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.4);
    --shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.5);
    --transition-fast: 0.15s ease;
    --transition-normal: 0.25s ease;

    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
    font-size: 14px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
}

/* Overlay Container */
.ks-overlay {
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 320px;
    max-height: 400px;
    background: var(--bg-primary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    overflow: hidden;
    z-index: 2147483647;
    color: var(--text-primary);
    animation: slideIn 0.3s ease;
}

@keyframes slideIn {
    from {
        opacity: 0;
        transform: translateY(20px) scale(0.95);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

/* Minimized State */
.ks-overlay.minimized {
    width: 48px;
    height: 48px;
    max-height: 48px;
    border-radius: 50%;
    cursor: pointer;
}

.ks-overlay.minimized .ks-header,
.ks-overlay.minimized .ks-content,
.ks-overlay.minimized .ks-footer {
    display: none;
}

.ks-overlay.minimized .ks-minimized-icon {
    display: flex;
}

/* Minimized Icon */
.ks-minimized-icon {
    display: none;
    width: 100%;
    height: 100%;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, var(--accent), #8b5cf6);
    color: white;
}

.ks-minimized-icon svg {
    width: 24px;
    height: 24px;
}

/* Header */
.ks-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    background: var(--bg-secondary);
    border-bottom: 1px solid var(--border-color);
}

.ks-logo {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    font-size: 14px;
    color: var(--text-primary);
}

.ks-logo svg {
    color: var(--accent);
}

.ks-header-actions {
    display: flex;
    align-items: center;
    gap: 4px;
}

.ks-icon-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: all var(--transition-fast);
}

.ks-icon-btn:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
}

.ks-icon-btn.close:hover {
    background: rgba(239, 68, 68, 0.15);
    color: var(--error);
}

/* Content */
.ks-content {
    padding: 16px;
    max-height: 280px;
    overflow-y: auto;
}

/* Status Section */
.ks-status-section {
    margin-bottom: 16px;
}

.ks-status-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
}

.ks-status-label {
    font-size: 12px;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--text-muted);
}

.ks-status-value {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 500;
}

.ks-status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--text-muted);
}

.ks-status-dot.idle {
    background: var(--text-muted);
}

.ks-status-dot.solving {
    background: var(--accent);
    animation: pulse 1.5s ease-in-out infinite;
}

.ks-status-dot.solved {
    background: var(--success);
}

.ks-status-dot.error {
    background: var(--error);
}

@keyframes pulse {
    0%, 100% {
        opacity: 1;
        transform: scale(1);
    }
    50% {
        opacity: 0.5;
        transform: scale(1.2);
    }
}

/* Confidence Badge */
.ks-confidence {
    padding: 4px 10px;
    border-radius: var(--radius-sm);
    font-size: 12px;
    font-weight: 600;
}

.ks-confidence.high {
    background: rgba(34, 197, 94, 0.15);
    color: var(--success);
}

.ks-confidence.medium {
    background: rgba(245, 158, 11, 0.15);
    color: var(--warning);
}

.ks-confidence.low {
    background: rgba(239, 68, 68, 0.15);
    color: var(--error);
}

/* Progress Bar */
.ks-progress-container {
    margin-bottom: 16px;
}

.ks-progress-bar {
    height: 4px;
    background: var(--bg-tertiary);
    border-radius: 2px;
    overflow: hidden;
    margin-bottom: 6px;
}

.ks-progress-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--accent), #8b5cf6);
    border-radius: 2px;
    transition: width 0.3s ease;
}

.ks-progress-text {
    font-size: 12px;
    color: var(--text-muted);
}

/* Answer Display */
.ks-answer-section {
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-md);
    padding: 12px;
    margin-bottom: 16px;
}

.ks-answer-label {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--text-muted);
    margin-bottom: 8px;
}

.ks-answer-content {
    font-size: 16px;
    font-weight: 500;
    color: var(--text-primary);
    word-break: break-word;
    padding: 8px 12px;
    background: var(--bg-tertiary);
    border-radius: var(--radius-sm);
    text-align: center;
}

/* Controls */
.ks-controls {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.ks-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px 16px;
    border: none;
    border-radius: var(--radius-md);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all var(--transition-fast);
}

.ks-btn-primary {
    background: linear-gradient(135deg, var(--accent), #8b5cf6);
    color: white;
}

.ks-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 4px 20px var(--accent-glow);
}

.ks-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

.ks-btn-secondary {
    background: var(--bg-tertiary);
    color: var(--text-primary);
    border: 1px solid var(--border-color);
}

.ks-btn-secondary:hover {
    background: var(--bg-hover);
    border-color: var(--text-muted);
}

/* Toggle Options */
.ks-toggle-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-md);
}

.ks-toggle-option {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
}

.ks-toggle-slider {
    width: 32px;
    height: 18px;
    background: var(--bg-tertiary);
    border-radius: 9px;
    position: relative;
    transition: all var(--transition-fast);
    flex-shrink: 0;
}

.ks-toggle-slider::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 14px;
    height: 14px;
    background: var(--text-muted);
    border-radius: 50%;
    transition: all var(--transition-fast);
}

.ks-toggle-option.active .ks-toggle-slider {
    background: var(--accent);
}

.ks-toggle-option.active .ks-toggle-slider::after {
    left: 16px;
    background: white;
}

.ks-toggle-label {
    font-size: 12px;
    color: var(--text-secondary);
}

/* Footer */
.ks-footer {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px 16px;
    background: var(--bg-secondary);
    border-top: 1px solid var(--border-color);
}

.ks-stats {
    display: flex;
    align-items: center;
    gap: 16px;
}

.ks-stat {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: var(--text-muted);
}

.ks-stat-value {
    font-weight: 600;
    color: var(--text-secondary);
}

/* Error State */
.ks-error {
    padding: 12px;
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.2);
    border-radius: var(--radius-md);
    color: var(--error);
    font-size: 13px;
    margin-bottom: 12px;
}

/* Spinner */
.ks-spinner {
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}

@keyframes spin {
    to {
        transform: rotate(360deg);
    }
}

/* Scrollbar */
.ks-content::-webkit-scrollbar {
    width: 6px;
}

.ks-content::-webkit-scrollbar-track {
    background: transparent;
}

.ks-content::-webkit-scrollbar-thumb {
    background: var(--border-color);
    border-radius: 3px;
}

.ks-content::-webkit-scrollbar-thumb:hover {
    background: var(--text-muted);
}

/* Drag Handle */
.ks-drag-handle {
    position: absolute;
    top: 0;
    left: 0;
    right: 40px;
    height: 44px;
    cursor: move;
}
"#;

/// Get the confidence level class name based on value
pub fn confidence_class(value: f64) -> &'static str {
    if value >= 0.8 {
        "high"
    } else if value >= 0.6 {
        "medium"
    } else {
        "low"
    }
}

/// Get the status class name based on solver status
pub fn status_class(status: &str) -> &'static str {
    match status {
        "solving" => "solving",
        "solved" => "solved",
        "error" => "error",
        _ => "idle",
    }
}
