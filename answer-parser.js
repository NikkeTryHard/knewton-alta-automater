// answer-parser.js
// Parses raw LaTeX AI responses into actionable answer data

(function () {
  "use strict";

  /**
   * Parses the AI response text to extract structured answer data.
   * Detects answer type from raw content (no special format needed).
   * @param {string} responseText - The AI response text (raw LaTeX)
   * @returns {Object} Parsed answer object with answerType, answer, choiceLetter, numerator, denominator
   */
  function parseAIResponse(responseText) {
    const result = {
      answerType: null,
      answer: null,
      choiceLetter: null,
      numerator: null,
      denominator: null,
      confidence: null,
      explanation: null,
      keyConcepts: [],
      multipleAnswers: null, // For multi-part questions like "a. -3  b. -2"
    };

    if (!responseText || typeof responseText !== "string") {
      console.warn("[KnewtonSolver] parseAIResponse: Invalid or empty response text");
      return result;
    }

    const text = responseText.trim();
    console.log("[KnewtonSolver] Parsing response:", text);

    // Check for newline-separated answers (like "0\n0\n0" or "-3\n-2")
    if (text.includes("\n")) {
      const parts = text
        .split("\n")
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        result.answerType = "multi_part";
        result.multipleAnswers = parts;
        result.answer = text;
        console.log("[KnewtonSolver] Detected newline-separated multi-part:", result.multipleAnswers);
        return result;
      }
    }

    // Check for multi-part answers (space-separated, comma-separated, or labeled)
    // Patterns: "-3 -2", "-3, -2", "a. -3 b. -2", "-3; -2"
    const multiPartPatterns = [
      /^([a-z]\.\s*)?(.+?)\s*[,;]\s*([a-z]\.\s*)?(.+)$/i, // comma/semicolon separated
      /^([a-z]\.\s*)(.+?)\s+([a-z]\.\s*)(.+)$/i, // labeled like "a. -3 b. -2"
    ];

    // Simple space-separated numbers (like "-3 -2")
    const spaceNumbersMatch = text.match(/^(-?\d+\.?\d*)\s+(-?\d+\.?\d*)$/);
    if (spaceNumbersMatch) {
      result.answerType = "multi_part";
      result.multipleAnswers = [spaceNumbersMatch[1], spaceNumbersMatch[2]];
      result.answer = text;
      console.log("[KnewtonSolver] Detected multi-part numeric:", result.multipleAnswers);
      return result;
    }

    // Check other multi-part patterns
    for (const pattern of multiPartPatterns) {
      const match = text.match(pattern);
      if (match) {
        // Extract the actual values (positions 2 and 4 contain values)
        const answers = [match[2]?.trim(), match[4]?.trim()].filter(Boolean);
        if (answers.length >= 2) {
          result.answerType = "multi_part";
          result.multipleAnswers = answers;
          result.answer = text;
          console.log("[KnewtonSolver] Detected multi-part answers:", result.multipleAnswers);
          return result;
        }
      }
    }

    // Multiple choice: single letter A-D (case insensitive)
    if (/^[A-Da-d]$/.test(text)) {
      result.answerType = "multiple_choice";
      result.choiceLetter = text.toUpperCase();
      result.answer = text.toUpperCase();
      console.log("[KnewtonSolver] Detected multiple choice:", result.choiceLetter);
      return result;
    }

    // Multiple choice with parentheses like (A) or (B)
    const parenMatch = text.match(/^\(([A-Da-d])\)$/);
    if (parenMatch) {
      result.answerType = "multiple_choice";
      result.choiceLetter = parenMatch[1].toUpperCase();
      result.answer = parenMatch[1].toUpperCase();
      console.log("[KnewtonSolver] Detected multiple choice (paren):", result.choiceLetter);
      return result;
    }

    // Numeric: just a number (possibly with decimal, negative, or scientific notation)
    if (/^-?\d+\.?\d*(e[+-]?\d+)?$/i.test(text)) {
      result.answerType = "numeric";
      result.answer = text;
      console.log("[KnewtonSolver] Detected numeric:", result.answer);
      return result;
    }

    // Fraction in LaTeX format: \frac{num}{denom}
    const fractionMatch = text.match(/^\\frac\{([^}]+)\}\{([^}]+)\}$/);
    if (fractionMatch) {
      result.answerType = "fraction";
      result.numerator = fractionMatch[1];
      result.denominator = fractionMatch[2];
      result.answer = text;
      console.log("[KnewtonSolver] Detected fraction:", result.numerator, "/", result.denominator);
      return result;
    }

    // Simple fraction format: num/denom (no LaTeX)
    const simpleFractionMatch = text.match(/^(-?\d+)\/(-?\d+)$/);
    if (simpleFractionMatch) {
      result.answerType = "fraction";
      result.numerator = simpleFractionMatch[1];
      result.denominator = simpleFractionMatch[2];
      result.answer = text;
      console.log("[KnewtonSolver] Detected simple fraction:", result.numerator, "/", result.denominator);
      return result;
    }

    // Default: equation/expression (LaTeX or plain text)
    result.answerType = "equation";
    result.answer = text;
    console.log("[KnewtonSolver] Detected equation:", result.answer);
    return result;
  }

  // Export to window for use by other content scripts
  window.parseAIResponse = parseAIResponse;

  console.log("[KnewtonSolver] Answer parser module loaded.");
})();
