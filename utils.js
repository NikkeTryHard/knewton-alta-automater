// utils.js - Shared utilities for KnewtonSolver

/**
 * Escapes HTML special characters to prevent XSS
 * @param {string} str - String to escape
 * @returns {string} Escaped string
 */
function escapeHtml(str) {
  if (!str) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

/**
 * Formats a timestamp as relative time (e.g., "5m ago")
 * @param {number} timestamp - Unix timestamp in milliseconds
 * @returns {string} Formatted time string
 */
function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

/** Selectors for finding question containers on Knewton/Learnosity pages */
const QUESTION_SELECTORS = ['main[role="main"]', "main", '[role="main"]', ".lrn-assess-content", '[class*="QuestionContainer"]', 'region[aria-label="Question"]', '[aria-label="Question"]', ".lrn_widget", '[class*="_Question_"]'];

/** Selectors for finding input fields */
const INPUT_SELECTORS = {
  numeric: ['input[type="number"]', 'input[type="text"][inputmode="numeric"]', 'input[type="text"][inputmode="decimal"]', '[data-testid="numeric-input"]', '[data-testid="answer-input"]', 'input[class*="numeric"]', 'input[class*="answer"]', 'input[type="text"]:not([readonly])'],
  text: ['[data-testid="text-input"]', '[data-testid="answer-input"]', 'textarea[class*="answer"]', 'input[type="text"][class*="answer"]', "textarea:not([readonly])", 'input[type="text"]:not([readonly])'],
};

// Export to window for content scripts
window.escapeHtml = escapeHtml;
window.getTimeAgo = getTimeAgo;
window.QUESTION_SELECTORS = QUESTION_SELECTORS;
window.INPUT_SELECTORS = INPUT_SELECTORS;

console.log("[KnewtonSolver] Utils module loaded.");
