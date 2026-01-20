// answer-parser.js
// Parses structured AI responses into actionable answer data

(function () {
  "use strict";

  /**
   * Parses the AI response text to extract structured answer data.
   * @param {string} responseText - The full AI response text
   * @returns {Object} Parsed answer object with answerType, answer, choiceLetter, numerator, denominator, confidence, explanation, keyConcepts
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
    };

    if (!responseText || typeof responseText !== "string") {
      console.warn("[KnewtonSolver] parseAIResponse: Invalid or empty response text");
      return result;
    }

    // Extract ANSWER_DATA JSON block
    const answerDataRegex = /ANSWER_DATA:\s*(\{[\s\S]*?\})\s*END_ANSWER_DATA/;
    const answerDataMatch = responseText.match(answerDataRegex);

    if (answerDataMatch && answerDataMatch[1]) {
      try {
        const answerData = JSON.parse(answerDataMatch[1]);

        // Map parsed fields to result object
        result.answerType = answerData.answer_type || null;
        result.answer = answerData.answer || null;
        result.choiceLetter = answerData.choice_letter || null;
        result.numerator = answerData.numerator !== undefined ? answerData.numerator : null;
        result.denominator = answerData.denominator !== undefined ? answerData.denominator : null;
        result.confidence = answerData.confidence !== undefined ? answerData.confidence : null;

        console.log("[KnewtonSolver] Parsed ANSWER_DATA:", answerData);
      } catch (e) {
        console.error("[KnewtonSolver] Failed to parse ANSWER_DATA JSON:", e.message);
      }
    } else {
      console.warn("[KnewtonSolver] No ANSWER_DATA block found in response");
    }

    // Extract KEY_CONCEPTS array
    const keyConceptsRegex = /KEY_CONCEPTS:\s*\[(.*?)\]/;
    const keyConceptsMatch = responseText.match(keyConceptsRegex);

    if (keyConceptsMatch && keyConceptsMatch[1]) {
      // Parse comma-separated concepts, handling quoted strings
      const conceptsString = keyConceptsMatch[1].trim();
      if (conceptsString) {
        // Split by comma, trim whitespace, and remove surrounding quotes
        result.keyConcepts = conceptsString
          .split(",")
          .map((concept) => concept.trim().replace(/^["']|["']$/g, ""))
          .filter((concept) => concept.length > 0);

        console.log("[KnewtonSolver] Parsed KEY_CONCEPTS:", result.keyConcepts);
      }
    }

    // Extract explanation (everything before ANSWER_DATA or the full text if no ANSWER_DATA)
    if (answerDataMatch) {
      const answerDataIndex = responseText.indexOf("ANSWER_DATA:");
      if (answerDataIndex > 0) {
        result.explanation = responseText.substring(0, answerDataIndex).trim();
      }
    } else {
      // If no ANSWER_DATA block, use the full response as explanation
      result.explanation = responseText.trim();
    }

    return result;
  }

  // Export to window for use by other content scripts
  window.parseAIResponse = parseAIResponse;

  console.log("[KnewtonSolver] Answer parser module loaded.");
})();
