// config.js - Configuration constants for KnewtonSolver

const CONFIG = {
  API_URL: "http://127.0.0.1:8045",
  MODEL_NAME: "gemini-3-flash",
  DEBOUNCE_MS: 300,
  SUBMIT_DELAY_MS: 500,
  RESULT_DETECT_DELAY_MS: 2000,
  MAX_IFRAME_HEIGHT: 700,
};

// Export for different contexts
if (typeof window !== "undefined") {
  window.CONFIG = CONFIG;
}

console.log("[KnewtonSolver] Config module loaded.");
