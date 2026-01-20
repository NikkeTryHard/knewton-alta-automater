// answer-input.js
// Handles auto-inputting answers into Knewton Alta fields

(function () {
  "use strict";

  /**
   * Routes to the correct input function based on answer type
   * @param {Object} parsedAnswer - The parsed answer object from parseAIResponse
   * @returns {boolean} True if input was successful
   */
  function inputAnswer(parsedAnswer) {
    if (!parsedAnswer || !parsedAnswer.answerType) {
      console.warn("[KnewtonSolver] inputAnswer: No answer type provided");
      return false;
    }

    console.log("[KnewtonSolver] Inputting answer of type:", parsedAnswer.answerType);

    switch (parsedAnswer.answerType.toLowerCase()) {
      case "multi_part":
        return inputMultiPart(parsedAnswer.multipleAnswers);

      case "multiple_choice":
      case "multiplechoice":
      case "choice":
        return inputMultipleChoice(parsedAnswer.choiceLetter || parsedAnswer.answer);

      case "numeric":
      case "number":
        return inputNumeric(parsedAnswer.answer);

      case "fraction":
        return inputFraction(parsedAnswer.numerator, parsedAnswer.denominator);

      case "equation":
      case "math":
      case "expression":
        return inputEquation(parsedAnswer.answer);

      case "text":
      case "string":
      case "free_response":
        return inputText(parsedAnswer.answer);

      default:
        console.warn("[KnewtonSolver] Unknown answer type:", parsedAnswer.answerType);
        // Try to input as text as fallback
        if (parsedAnswer.answer) {
          return inputText(parsedAnswer.answer);
        }
        return false;
    }
  }

  /**
   * Handles multi-part questions with multiple input fields
   * @param {Array<string>} answers - Array of answers for each part
   * @returns {boolean} True if all inputs were successful
   */
  function inputMultiPart(answers) {
    if (!answers || !Array.isArray(answers) || answers.length === 0) {
      console.warn("[KnewtonSolver] inputMultiPart: No answers provided");
      return false;
    }

    console.log("[KnewtonSolver] Inputting multi-part answers:", answers);

    // Find all MathQuill input fields
    const mqFields = document.querySelectorAll(".mq-editable-field");
    console.log("[KnewtonSolver] Found", mqFields.length, "MathQuill fields");

    if (mqFields.length === 0) {
      // Fallback to regular text inputs
      const textInputs = document.querySelectorAll('input[type="text"]:not([readonly])');
      console.log("[KnewtonSolver] No MathQuill fields, found", textInputs.length, "text inputs");

      if (textInputs.length === 0) {
        console.warn("[KnewtonSolver] No input fields found for multi-part answer");
        return false;
      }

      let success = true;
      for (let i = 0; i < Math.min(answers.length, textInputs.length); i++) {
        const input = textInputs[i];
        setInputValue(input, answers[i]);
        console.log(`[KnewtonSolver] Set text input ${i} to:`, answers[i]);
      }
      return success;
    }

    // Input into each MathQuill field
    let allSuccess = true;
    for (let i = 0; i < Math.min(answers.length, mqFields.length); i++) {
      const field = mqFields[i];
      const answer = answers[i];
      console.log(`[KnewtonSolver] Setting MathQuill field ${i} to:`, answer);

      const success = setMathQuillLatex(field, answer);
      if (!success) {
        console.warn(`[KnewtonSolver] Failed to set MathQuill field ${i}`);
        allSuccess = false;
      }
    }

    return allSuccess;
  }

  /**
   * Clicks radio buttons or labels for multiple choice answers
   * @param {string} letter - The choice letter (A, B, C, D, etc.)
   * @returns {boolean} True if successful
   */
  function inputMultipleChoice(letter) {
    if (!letter) {
      console.warn("[KnewtonSolver] inputMultipleChoice: No letter provided");
      return false;
    }

    const normalizedLetter = letter.toUpperCase().trim();
    console.log("[KnewtonSolver] Selecting multiple choice:", normalizedLetter);

    // Try various selectors for Alta multiple choice options
    const selectors = [
      // Radio button with value matching letter
      `input[type="radio"][value="${normalizedLetter}"]`,
      `input[type="radio"][value="${normalizedLetter.toLowerCase()}"]`,
      // Labels containing the letter
      `label[data-choice="${normalizedLetter}"]`,
      `label[data-choice="${normalizedLetter.toLowerCase()}"]`,
      // Buttons or clickable divs with choice indicators
      `[data-testid="choice-${normalizedLetter}"]`,
      `[data-testid="choice-${normalizedLetter.toLowerCase()}"]`,
      `[data-testid="answer-choice-${normalizedLetter}"]`,
      // Generic choice containers
      `[class*="choice"][class*="${normalizedLetter}"]`,
      `[class*="Choice"][data-value="${normalizedLetter}"]`,
    ];

    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) {
        element.click();
        console.log("[KnewtonSolver] Clicked element with selector:", selector);
        return true;
      }
    }

    // Fallback: Find all radio buttons and look for matching label text
    const radioButtons = document.querySelectorAll('input[type="radio"]');
    for (const radio of radioButtons) {
      const label = document.querySelector(`label[for="${radio.id}"]`) || radio.closest("label");
      if (label) {
        const labelText = label.textContent.trim();
        // Check if label starts with the letter or contains "A)" or "(A)" pattern
        if (labelText.startsWith(normalizedLetter) || labelText.startsWith(`${normalizedLetter})`) || labelText.startsWith(`(${normalizedLetter})`) || labelText.startsWith(`${normalizedLetter}.`)) {
          radio.click();
          console.log("[KnewtonSolver] Clicked radio via label text match:", labelText);
          return true;
        }
      }
    }

    // Last resort: Find clickable choice elements by text content
    const allChoices = document.querySelectorAll('[class*="choice"], [class*="Choice"], [class*="option"], [class*="Option"]');
    for (const choice of allChoices) {
      const text = choice.textContent.trim();
      if (text.startsWith(normalizedLetter) || text.startsWith(`${normalizedLetter})`) || text.startsWith(`(${normalizedLetter})`)) {
        choice.click();
        console.log("[KnewtonSolver] Clicked choice element:", text.substring(0, 20));
        return true;
      }
    }

    console.warn("[KnewtonSolver] Could not find multiple choice element for:", normalizedLetter);
    return false;
  }

  /**
   * Enters a numeric value in number/text inputs
   * @param {string|number} value - The numeric value to enter
   * @returns {boolean} True if successful
   */
  function inputNumeric(value) {
    if (value === null || value === undefined) {
      console.warn("[KnewtonSolver] inputNumeric: No value provided");
      return false;
    }

    const stringValue = String(value);
    console.log("[KnewtonSolver] Entering numeric value:", stringValue);

    // Use shared INPUT_SELECTORS from utils.js
    const selectors = window.INPUT_SELECTORS ? window.INPUT_SELECTORS.numeric : ['input[type="number"]', 'input[type="text"][inputmode="numeric"]', 'input[type="text"][inputmode="decimal"]', '[data-testid="numeric-input"]', '[data-testid="answer-input"]', 'input[class*="numeric"]', 'input[class*="answer"]', 'input[type="text"]:not([readonly])'];

    for (const selector of selectors) {
      const input = document.querySelector(selector);
      if (input && !input.disabled && !input.readOnly) {
        setInputValue(input, stringValue);
        console.log("[KnewtonSolver] Entered value in input with selector:", selector);
        return true;
      }
    }

    console.warn("[KnewtonSolver] Could not find numeric input field");
    return false;
  }

  /**
   * Handles fraction input fields or falls back to decimal
   * @param {string|number} numerator - The numerator value
   * @param {string|number} denominator - The denominator value
   * @returns {boolean} True if successful
   */
  function inputFraction(numerator, denominator) {
    if (numerator === null || numerator === undefined || denominator === null || denominator === undefined) {
      console.warn("[KnewtonSolver] inputFraction: Missing numerator or denominator");
      return false;
    }

    console.log("[KnewtonSolver] Entering fraction:", numerator, "/", denominator);

    // Try to find separate numerator/denominator fields
    const numeratorSelectors = ['[data-testid="numerator"]', '[data-testid="fraction-numerator"]', 'input[name="numerator"]', 'input[class*="numerator"]', 'input[class*="Numerator"]', '[aria-label*="numerator"]'];

    const denominatorSelectors = ['[data-testid="denominator"]', '[data-testid="fraction-denominator"]', 'input[name="denominator"]', 'input[class*="denominator"]', 'input[class*="Denominator"]', '[aria-label*="denominator"]'];

    let numeratorInput = null;
    let denominatorInput = null;

    for (const selector of numeratorSelectors) {
      numeratorInput = document.querySelector(selector);
      if (numeratorInput) break;
    }

    for (const selector of denominatorSelectors) {
      denominatorInput = document.querySelector(selector);
      if (denominatorInput) break;
    }

    if (numeratorInput && denominatorInput) {
      setInputValue(numeratorInput, String(numerator));
      setInputValue(denominatorInput, String(denominator));
      console.log("[KnewtonSolver] Entered fraction in separate fields");
      return true;
    }

    // Fallback: Calculate decimal value and enter as numeric
    const decimalValue = Number(numerator) / Number(denominator);
    console.log("[KnewtonSolver] Falling back to decimal:", decimalValue);
    return inputNumeric(decimalValue);
  }

  /**
   * Handles MathQuill fields using the MathQuill API
   * @param {string} equation - The LaTeX equation/expression to enter
   * @returns {boolean} True if successful
   */
  function inputEquation(equation) {
    if (!equation) {
      console.warn("[KnewtonSolver] inputEquation: No equation provided");
      return false;
    }

    console.log("[KnewtonSolver] Entering equation:", equation);

    // Try to find MathQuill editable field
    const mathSelectors = [".mq-editable-field", '[class*="dcg-mq-editable-field"]', '[class*="MathQuill"]', '[class*="mathquill"]'];

    let mathFieldElement = null;
    for (const selector of mathSelectors) {
      mathFieldElement = document.querySelector(selector);
      if (mathFieldElement) {
        console.log("[KnewtonSolver] Found MathQuill element with selector:", selector);
        break;
      }
    }

    if (mathFieldElement) {
      // Try using MathQuill API directly
      const success = setMathQuillLatex(mathFieldElement, equation);
      if (success) {
        console.log("[KnewtonSolver] Successfully set LaTeX via MathQuill API");
        return true;
      }
    }

    // Fallback: Try regular text input
    console.log("[KnewtonSolver] No MathQuill field found, trying text input");
    return inputText(equation);
  }

  /**
   * Sets LaTeX in a MathQuill field using Learnosity keyboard buttons
   * @param {HTMLElement} element - The MathQuill editable field element
   * @param {string} latex - The LaTeX to set
   * @returns {boolean} True if successful
   */
  function setMathQuillLatex(element, latex) {
    try {
      // Focus the field first
      const textarea = element.querySelector("textarea");
      if (textarea) {
        textarea.focus();
        console.log("[KnewtonSolver] Focused MathQuill textarea");
      }

      // Use Learnosity keyboard button clicking method
      const keyboard = document.querySelector(".lrn-formula-keyboard");
      if (keyboard) {
        console.log("[KnewtonSolver] Found Learnosity keyboard, using button clicks");
        return inputViaKeyboardButtons(keyboard, latex);
      }

      // Fallback: Try direct MathQuill API methods
      const MQ = window.MathQuill || window.MQ;
      if (MQ) {
        console.log("[KnewtonSolver] Trying MathQuill API");
        const mqInterface = typeof MQ.getInterface === "function" ? MQ.getInterface(2) : MQ;
        const mathField = mqInterface.MathField ? mqInterface.MathField(element) : null;
        if (mathField && typeof mathField.latex === "function") {
          mathField.latex(latex);
          console.log("[KnewtonSolver] Set LaTeX via MQ.MathField().latex()");
          return true;
        }
      }

      console.warn("[KnewtonSolver] No input method available for MathQuill");
      return false;
    } catch (e) {
      console.error("[KnewtonSolver] Error setting MathQuill LaTeX:", e);
      return false;
    }
  }

  /**
   * Inputs text by clicking Learnosity formula keyboard buttons
   * @param {HTMLElement} keyboard - The keyboard element
   * @param {string} text - The text/LaTeX to input
   * @returns {boolean} True if successful
   */
  function inputViaKeyboardButtons(keyboard, text) {
    console.log("[KnewtonSolver] Inputting via keyboard buttons:", text);

    for (let i = 0; i < text.length; i++) {
      const char = text[i];

      // Skip newlines and carriage returns - they break selectors
      if (char === "\n" || char === "\r") {
        console.log("[KnewtonSolver] Skipping newline character");
        continue;
      }

      // Skip LaTeX braces - they're structural
      if (char === "{" || char === "}") {
        // Move right to navigate through MathQuill structure
        if (char === "}") {
          const rightBtn = keyboard.querySelector('[data-mq-value="Right"]');
          if (rightBtn) rightBtn.click();
        }
        continue;
      }

      // Skip backslash - handle LaTeX commands
      if (char === "\\") {
        // Look ahead for LaTeX command
        let cmdEnd = i + 1;
        while (cmdEnd < text.length && /[a-zA-Z]/.test(text[cmdEnd])) {
          cmdEnd++;
        }
        const cmd = text.substring(i, cmdEnd);
        console.log("[KnewtonSolver] Found LaTeX command:", cmd);

        // Map common LaTeX commands to button values
        const cmdMap = {
          "\\frac": { cmd: "write", val: "\\frac{}{}" },
          "\\sqrt": { cmd: "cmd", val: "\\sqrt" },
          "\\pi": { cmd: "write", val: "\\pi" },
          "\\sin": { cmd: "write", val: "\\sin" },
          "\\cos": { cmd: "write", val: "\\cos" },
          "\\tan": { cmd: "write", val: "\\tan" },
          "\\infty": { cmd: "write", val: "\\infinity" },
          "\\pm": { cmd: "write", val: "\\pm" },
          "\\degree": { cmd: "write", val: "\\degree" },
        };

        if (cmdMap[cmd]) {
          const btn = keyboard.querySelector(`[data-mq-value="${cmdMap[cmd].val}"]`);
          if (btn) {
            btn.click();
            console.log("[KnewtonSolver] Clicked LaTeX button:", cmd);
          }
        }

        i = cmdEnd - 1; // Skip past the command
        continue;
      }

      // Handle regular characters
      let btn = keyboard.querySelector(`[data-mq-value="${char}"]`);

      // Special character handling
      if (!btn && char === "^") {
        btn = keyboard.querySelector('[data-mq-command="cmd"][data-mq-value="^"]');
      }
      if (!btn && char === "_") {
        btn = keyboard.querySelector('[data-mq-command="cmd"][data-mq-value="_"]');
      }
      if (!btn && char === "(") {
        btn = keyboard.querySelector('[data-mq-command="cmd"][data-mq-value="("]');
      }
      if (!btn && char === ")") {
        // Close parentheses by moving right
        btn = keyboard.querySelector('[data-mq-value="Right"]');
      }

      if (btn) {
        btn.click();
        console.log("[KnewtonSolver] Clicked button for:", char);
      } else {
        console.warn("[KnewtonSolver] No button found for:", char);
      }
    }

    return true;
  }

  /**
   * Enters text in text inputs or textareas
   * @param {string} text - The text to enter
   * @returns {boolean} True if successful
   */
  function inputText(text) {
    if (!text) {
      console.warn("[KnewtonSolver] inputText: No text provided");
      return false;
    }

    const stringText = String(text);
    console.log("[KnewtonSolver] Entering text:", stringText.substring(0, 50) + (stringText.length > 50 ? "..." : ""));

    // Use shared INPUT_SELECTORS from utils.js
    const selectors = window.INPUT_SELECTORS ? window.INPUT_SELECTORS.text : ['[data-testid="text-input"]', '[data-testid="answer-input"]', "textarea:not([readonly])", 'input[type="text"]:not([readonly])'];

    for (const selector of selectors) {
      const input = document.querySelector(selector);
      if (input && !input.disabled && !input.readOnly) {
        setInputValue(input, stringText);
        console.log("[KnewtonSolver] Entered text in input with selector:", selector);
        return true;
      }
    }

    console.warn("[KnewtonSolver] Could not find text input field");
    return false;
  }

  /**
   * Finds and clicks the submit button
   * @returns {boolean} True if successful
   */
  function clickSubmit() {
    console.log("[KnewtonSolver] Looking for submit button");

    const selectors = [
      // Common submit button selectors
      'button[type="submit"]',
      '[data-testid="submit-button"]',
      '[data-testid="submit"]',
      '[data-testid="check-answer"]',
      '[data-testid="check-button"]',
      // Text-based matching
      'button[class*="submit"]',
      'button[class*="Submit"]',
      'button[class*="check"]',
      'button[class*="Check"]',
      // Alta specific patterns
      '[class*="SubmitButton"]',
      '[class*="CheckAnswerButton"]',
    ];

    for (const selector of selectors) {
      const button = document.querySelector(selector);
      if (button && !button.disabled) {
        button.click();
        console.log("[KnewtonSolver] Clicked submit button with selector:", selector);
        return true;
      }
    }

    // Fallback: Find buttons by text content
    const buttons = document.querySelectorAll("button");
    const submitTexts = ["submit", "check", "check answer", "done", "next", "continue"];

    for (const button of buttons) {
      const buttonText = button.textContent.toLowerCase().trim();
      if (submitTexts.some((text) => buttonText.includes(text)) && !button.disabled) {
        button.click();
        console.log("[KnewtonSolver] Clicked button with text:", button.textContent.trim());
        return true;
      }
    }

    console.warn("[KnewtonSolver] Could not find submit button");
    return false;
  }

  /**
   * Helper function to set input value and trigger appropriate events
   * @param {HTMLElement} input - The input element
   * @param {string} value - The value to set
   */
  function setInputValue(input, value) {
    // Focus the input
    input.focus();

    // Set the value using native value setter to bypass React/Vue protections
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    const nativeTextAreaValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;

    if (input.tagName === "TEXTAREA" && nativeTextAreaValueSetter) {
      nativeTextAreaValueSetter.call(input, value);
    } else if (nativeInputValueSetter) {
      nativeInputValueSetter.call(input, value);
    } else {
      input.value = value;
    }

    // Dispatch events to notify frameworks
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
  }

  // Export to window for use by other content scripts
  window.inputAnswer = inputAnswer;
  window.clickSubmit = clickSubmit;

  // Also export individual functions for direct access
  window.inputMultipleChoice = inputMultipleChoice;
  window.inputNumeric = inputNumeric;
  window.inputFraction = inputFraction;
  window.inputEquation = inputEquation;
  window.inputText = inputText;

  console.log("[KnewtonSolver] Answer input module loaded.");
})();
