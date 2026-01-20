// Content script to detect correct/incorrect answers and save study data
console.log("[KnewtonSolver] Bookwork/Study script loaded.");

/**
 * Save a question with topic metadata for study purposes.
 * @param {Object} questionData - The question data to save
 */
function saveQuestionForStudy(questionData) {
  const studyQuestion = {
    timestamp: Date.now(),
    screenshotUrl: questionData.screenshotUrl || null,
    answer: questionData.answer || null,
    answers: questionData.answers || [],
    questions: questionData.questions || [],
    answerType: questionData.answerType || "unknown",
    explanation: questionData.explanation || null,
    keyConcepts: questionData.keyConcepts || [],
    wasCorrect: questionData.wasCorrect !== undefined ? questionData.wasCorrect : null,
    questionText: questionData.questionText || "",
  };

  chrome.storage.local.get("studyQuestions", (data) => {
    if (chrome.runtime.lastError) {
      console.error("[KnewtonSolver] Error retrieving studyQuestions:", chrome.runtime.lastError.message);
      return;
    }

    const studyQuestions = data.studyQuestions || [];
    studyQuestions.push(studyQuestion);

    chrome.storage.local.set({ studyQuestions }, () => {
      if (chrome.runtime.lastError) {
        console.error("[KnewtonSolver] Error saving studyQuestions:", chrome.runtime.lastError.message);
      } else {
        console.log("[KnewtonSolver] Question saved for study. Total questions:", studyQuestions.length);
      }
    });
  });
}

// Export for use in other scripts
window.saveQuestionForStudy = saveQuestionForStudy;

/**
 * Capture screenshot of the full question area
 * @returns {Promise<string|null>} Data URL of screenshot or null on failure
 */
async function captureQuestionScreenshot() {
  // Find the question container - prioritize larger containers for full context
  const containerSelectors = [
    'main[role="main"]', // Main content area
    "main", // Main element
    '[role="main"]', // Role-based main
    ".lrn-assess-content", // Learnosity assess content
    '[class*="QuestionContainer"]', // Knewton question container
    'region[aria-label="Question"]', // Question region
    '[aria-label="Question"]', // Question by aria-label
    ".lrn_widget", // Learnosity widget container
    '[class*="_Question_"]', // Knewton question class
  ];

  let questionContainer = null;
  for (const selector of containerSelectors) {
    questionContainer = document.querySelector(selector);
    if (questionContainer) {
      console.log("[KnewtonSolver] Found question container:", selector);
      break;
    }
  }

  if (!questionContainer) {
    // Fallback: use document body but try to exclude header/nav
    const mainContent = document.querySelector("main") || document.body;
    questionContainer = mainContent;
    console.log("[KnewtonSolver] Using fallback container for screenshot");
  }

  try {
    // Replace inputs with spans for better screenshot rendering
    const replaced = replaceInputsWithSpans(questionContainer);

    // Use fullPage-like capture by capturing the entire container
    const canvas = await html2canvas(questionContainer, {
      scale: window.devicePixelRatio * 2, // High quality
      scrollY: -window.scrollY,
      scrollX: -window.scrollX,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      width: questionContainer.scrollWidth,
      height: questionContainer.scrollHeight,
      windowWidth: questionContainer.scrollWidth,
      windowHeight: questionContainer.scrollHeight,
    });

    // Restore inputs
    restoreInputs(replaced);

    // Use PNG for better quality, compress if too large
    let dataUrl = canvas.toDataURL("image/png");

    // If image is too large (> 2MB), use JPEG with compression
    if (dataUrl.length > 2 * 1024 * 1024) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      console.log("[KnewtonSolver] Compressed to JPEG, size:", Math.round(dataUrl.length / 1024), "KB");
    } else {
      console.log("[KnewtonSolver] Screenshot captured as PNG, size:", Math.round(dataUrl.length / 1024), "KB");
    }

    return dataUrl;
  } catch (e) {
    console.error("[KnewtonSolver] Screenshot capture failed:", e);
    return null;
  }
}

/**
 * Capture Knewton/Learnosity question result after submission
 * @returns {Object} The captured result data
 */
function captureKnewtonResult() {
  const result = {
    timestamp: Date.now(),
    questions: [],
    answers: [],
    wasCorrect: null,
    questionText: "",
  };

  // Get question math expressions (first 2 are typically the questions for multi-part)
  const questionMath = document.querySelectorAll(".lrn_math_static .mq-selectable");
  const seenQuestions = new Set();
  questionMath.forEach((el) => {
    const text = el.textContent?.trim();
    if (text && !seenQuestions.has(text) && text.includes("=")) {
      seenQuestions.add(text);
      result.questions.push(text);
    }
  });

  // Get user's answers from MathQuill fields
  const userAnswers = document.querySelectorAll(".lrn_math_editable .mq-root-block");
  userAnswers.forEach((el) => {
    const val = el.textContent?.trim();
    if (val) result.answers.push(val);
  });

  // Get overall result - check for Learnosity feedback classes
  const correctFeedback = document.querySelector('[class*="question-header__correct"], .lrn_correct_icon, [class*="correctIcon"]');
  const incorrectFeedback = document.querySelector('[class*="question-header__incorrect"], .lrn_incorrect_icon, [class*="incorrectIcon"]');

  if (correctFeedback) {
    result.wasCorrect = true;
  } else if (incorrectFeedback) {
    result.wasCorrect = false;
  } else {
    // Check individual response items
    const responses = document.querySelectorAll(".lrn_cloze_response");
    const hasCorrect = Array.from(responses).some((r) => r.classList.contains("lrn_correct"));
    const hasIncorrect = Array.from(responses).some((r) => r.classList.contains("lrn_incorrect"));
    result.wasCorrect = hasCorrect && !hasIncorrect ? true : hasIncorrect ? false : null;
  }

  // Get question text/stimulus
  const stimulusEl = document.querySelector('.lrn_stimulus, [class*="stimulus"], .question-text');
  result.questionText = stimulusEl?.textContent?.trim() || "";

  return result;
}

/**
 * Generate a unique question ID based on URL and content
 * @returns {string} Unique identifier for the current question
 */
function generateQuestionId() {
  // Use URL path + assignment/question identifiers
  const url = window.location.href;
  const urlPath = window.location.pathname;

  // Extract assignment ID from URL if present
  const assignmentMatch = url.match(/assignment\/([a-f0-9-]+)/i);
  const assignmentId = assignmentMatch ? assignmentMatch[1] : "";

  // Extract question index or ID from URL
  const questionMatch = url.match(/question[\/=]?(\d+)/i);
  const questionIndex = questionMatch ? questionMatch[1] : "";

  // Get any data-question-id attributes
  const questionEl = document.querySelector("[data-question-id], [data-lrn-question-id]");
  const dataQuestionId = questionEl?.getAttribute("data-question-id") || questionEl?.getAttribute("data-lrn-question-id") || "";

  // Combine into unique ID
  const uniqueId = `${urlPath}|${assignmentId}|${questionIndex}|${dataQuestionId}`.replace(/\|+$/, "");
  console.log("[KnewtonSolver] Generated question ID:", uniqueId);
  return uniqueId;
}

/**
 * Detect when an answer has been submitted and save the result with screenshot
 */
let _lastSavedQuestionId = null;
let _isSaving = false;
let _saveDebounceTimer = null;

async function detectAndSaveKnewtonResult() {
  // Check if we're on a result page (has feedback)
  const hasFeedback = document.querySelector('.lrn_correct, .lrn_incorrect, [class*="question-header__correct"], [class*="question-header__incorrect"]');

  if (!hasFeedback) {
    // No feedback present - don't spam logs or generate IDs
    return false;
  }

  // Prevent concurrent saves
  if (_isSaving) {
    return false;
  }

  // Generate unique question ID only after confirming feedback exists
  const questionId = generateQuestionId();
  console.log("[KnewtonSolver] Generated question ID:", questionId);

  // Check in-memory cache first (for same page session)
  if (_lastSavedQuestionId === questionId) {
    console.log("[KnewtonSolver] Same question ID, skipping:", questionId);
    return false;
  }

  const result = captureKnewtonResult();

  if (result.answers.length === 0) {
    return false;
  }

  _isSaving = true;

  // Debounce to prevent rapid-fire saves from MutationObserver
  if (_saveDebounceTimer) {
    clearTimeout(_saveDebounceTimer);
  }

  return new Promise((resolve) => {
    _saveDebounceTimer = setTimeout(async () => {
      // Capture screenshot before checking storage
      console.log("[KnewtonSolver] Capturing question screenshot...");
      const screenshotUrl = await captureQuestionScreenshot();

      // Check storage for duplicates before saving
      chrome.storage.local.get("studyQuestions", (data) => {
        if (chrome.runtime.lastError) {
          console.error("[KnewtonSolver] Error checking studyQuestions:", chrome.runtime.lastError.message);
          _isSaving = false;
          resolve(false);
          return;
        }

        const studyQuestions = data.studyQuestions || [];

        // Check if this question ID already exists
        const isDuplicate = studyQuestions.some((q) => q.questionId === questionId);

        if (isDuplicate) {
          console.log("[KnewtonSolver] Duplicate question ID found, skipping:", questionId);
          _lastSavedQuestionId = questionId;
          _isSaving = false;
          resolve(false);
          return;
        }

        // Save the new result with screenshot and unique ID
        _lastSavedQuestionId = questionId;
        const studyQuestion = {
          questionId: questionId, // Unique identifier
          timestamp: Date.now(),
          answers: result.answers,
          questions: result.questions,
          wasCorrect: result.wasCorrect,
          questionText: result.questionText,
          answerType: result.answers.length > 1 ? "multi_part" : "equation",
          screenshotUrl: screenshotUrl,
          url: window.location.href,
        };

        studyQuestions.push(studyQuestion);

        chrome.storage.local.set({ studyQuestions }, () => {
          _isSaving = false;
          if (chrome.runtime.lastError) {
            console.error("[KnewtonSolver] Error saving studyQuestions:", chrome.runtime.lastError.message);
            resolve(false);
          } else {
            console.log("[KnewtonSolver] Saved:", result.wasCorrect ? "CORRECT" : "INCORRECT", "| ID:", questionId, "| Total:", studyQuestions.length);
            resolve(true);
          }
        });
      });
    }, window.CONFIG.DEBOUNCE_MS); // Use config for debounce
  });
}

// Export for external use
window.captureKnewtonResult = captureKnewtonResult;
window.detectAndSaveKnewtonResult = detectAndSaveKnewtonResult;

function blockContinueButton(block) {
  // CSS Selector Strategy for Continue Button:
  // 1. Primary: CSS module pattern with partial class matching
  // 2. Fallback: Semantic class patterns
  // 3. Last resort: Data attributes or role-based selectors
  const continueButtonSelectors = [
    'div[class*="_ButtonsContainer_"][class*="_Correct_"] a[class*="_ButtonBase_"][class*="_ButtonBlue_"]', // CSS module pattern
    'a[class*="ButtonBlue"][class*="ButtonContained"]', // Partial class match
    '[class*="correct"] a[class*="button"]', // Semantic fallback
    '[data-testid="continue-button"]', // Data attribute fallback
    'a[role="button"][class*="continue"]', // Role-based fallback
  ];
  let btn = null;
  for (const selector of continueButtonSelectors) {
    btn = document.querySelector(selector);
    if (btn) break;
  }
  if (btn) {
    if (block) {
      btn.style.pointerEvents = "none";
      btn.style.opacity = "0.5";
      document.addEventListener("keydown", preventEnterKey, true);
    } else {
      btn.style.pointerEvents = "";
      btn.style.opacity = "";
      document.removeEventListener("keydown", preventEnterKey, true);
    }
  }
}

function preventEnterKey(event) {
  if (event.key === "Enter") {
    event.preventDefault();
    event.stopPropagation();
  }
}

function replaceInputsWithSpans(root = document) {
  const replaced = [];
  root.querySelectorAll("input").forEach((input) => {
    const span = document.createElement("span");
    span.textContent = input.value;
    // Copy computed styles
    const style = window.getComputedStyle(input);
    span.style.display = "inline-block";
    span.style.width = style.width;
    span.style.height = style.height;
    span.style.fontSize = style.fontSize;
    span.style.fontFamily = style.fontFamily;
    span.style.fontWeight = style.fontWeight;
    span.style.color = style.color;
    span.style.background = style.background;
    span.style.border = style.border;
    span.style.boxSizing = style.boxSizing;
    span.style.paddingTop = style.paddingTop;
    span.style.paddingBottom = style.paddingBottom;
    span.style.paddingLeft = style.paddingLeft;
    span.style.paddingRight = style.paddingRight;
    span.style.textAlign = style.textAlign;
    // Improved vertical alignment
    if (style.lineHeight && style.lineHeight !== "normal") {
      span.style.lineHeight = style.lineHeight;
    } else if (style.height && style.height !== "auto") {
      span.style.lineHeight = style.height;
    } else {
      span.style.lineHeight = style.fontSize;
    }
    span.style.verticalAlign = "middle";
    input.parentNode.replaceChild(span, input);
    replaced.push({ input, span });
  });
  return replaced;
}

function restoreInputs(replaced) {
  replaced.forEach(({ input, span }) => {
    span.parentNode.replaceChild(input, span);
  });
}

function screenshotQuestionDivWithDelay(bookworkCode) {
  blockContinueButton(true);
  setTimeout(() => {
    const questionDiv = document.querySelector("div[class*='_Question_'][class*='_5'][class*='_QuestionCentered_'][class*='_56'][class*='_QuestionAnswerOnly_'][class*='_61']");
    if (!questionDiv) {
      console.log("Question div not found for screenshot.");
      blockContinueButton(false);
      return;
    }
    // Replace inputs with spans for html2canvas workaround
    const replaced = replaceInputsWithSpans(questionDiv);
    html2canvas(questionDiv, {
      scale: window.devicePixelRatio * 2,
      scrollY: -window.scrollY,
      useCORS: true,
      allowTaint: true,
    })
      .then((canvas) => {
        const dataUrl = canvas.toDataURL();
        console.log("Question screenshot (data URL):", dataUrl);
        // showScreenshotOverlay(dataUrl);
        if (bookworkCode) {
          sendMessageWithRetry({
            action: "saveBookwork",
            code: bookworkCode,
            url: dataUrl,
          });
        }
      })
      .catch((e) => {
        console.error("html2canvas error:", e);
      })
      .finally(() => {
        restoreInputs(replaced);
        blockContinueButton(false);
      });
  }, window.CONFIG.SUBMIT_DELAY_MS); // Use config for delay
}

function sendMessageWithRetry(message, retries = 3, delay = 100) {
  chrome.runtime.sendMessage(message, (response) => {
    if (chrome.runtime.lastError) {
      const errorMessage = chrome.runtime.lastError.message;
      if (errorMessage.includes("The message port closed before a response was received") || errorMessage.includes("Could not establish connection. Receiving end does not exist.")) {
        if (retries > 0) {
          console.warn(`[KnewtonSolver] Retrying message send, attempts left: ${retries - 1}`);
          setTimeout(() => sendMessageWithRetry(message, retries - 1, delay * 2), delay); // Exponential backoff
        } else {
          console.error("[KnewtonSolver] Failed to send message after multiple retries:", errorMessage);
          // Optionally, inform the user more directly here if needed
          if (message.action === "saveBookwork") {
            alert("Failed to save bookwork. The extension's background service may be refreshing. Please try again in a moment.");
          }
        }
      } else {
        console.error("[KnewtonSolver] Unhandled error sending message:", errorMessage);
      }
    } else {
      if (response && response.status === "success") {
        console.log(`[KnewtonSolver] Bookwork ${response.code} saved successfully.`);
      }
    }
  });
}

let lastCorrectHandled = false;

function logIfCorrectMessagePresent() {
  // CSS Selector Strategy for Result Message:
  // 1. Primary: CSS module pattern with partial class matching
  // 2. Fallback: Semantic patterns and data attributes
  const resultMessageSelectors = [
    'span[class*="_ResultMessage_"]', // CSS module pattern
    '[class*="resultMessage"]', // Semantic fallback
    '[class*="ResultMessage"]', // Case variant
    '[data-testid="result-message"]', // Data attribute fallback
  ];
  let correctSpan = null;
  for (const selector of resultMessageSelectors) {
    correctSpan = document.querySelector(selector);
    if (correctSpan && correctSpan.textContent.trim() === "Correct!") break;
    correctSpan = null; // Reset if text doesn't match
  }
  if (correctSpan && correctSpan.textContent.trim() === "Correct!") {
    if (lastCorrectHandled) return; // Prevent repeat
    lastCorrectHandled = true;
    console.log("Correct!");
    // Find the bookwork code div
    // CSS Selector Strategy for Bookwork Code Div:
    // 1. Primary: CSS module pattern with partial class matching
    // 2. Fallback: Semantic patterns and data attributes
    const bookworkCodeSelectors = [
      'div[class*="_Chip_"][class*="_Selected_"]', // CSS module pattern
      '[class*="chip"][class*="selected"]', // Semantic fallback (lowercase)
      '[class*="Chip"][class*="Selected"]', // Semantic fallback (capitalized)
      '[data-testid="bookwork-code"]', // Data attribute fallback
      '[data-testid*="bookwork"]', // Partial data attribute match
    ];
    let bookworkCode = null;
    let bookworkDiv = null;
    for (const selector of bookworkCodeSelectors) {
      bookworkDiv = document.querySelector(selector);
      if (bookworkDiv) break;
    }
    if (bookworkDiv) {
      const match = bookworkDiv.textContent.match(/Bookwork code: (.+)/);
      if (match) {
        bookworkCode = match[1];
        console.log("Bookwork code:", bookworkCode);
      } else {
        console.log("Bookwork code div found, but text did not match expected pattern.");
      }
    } else {
      console.log("Bookwork code div not found.");
    }
    // Take screenshot of the question div with delay and block continue
    screenshotQuestionDivWithDelay(bookworkCode);
  } else {
    lastCorrectHandled = false; // Reset if not present
  }
}

// Run once on load
logIfCorrectMessagePresent();
detectAndSaveKnewtonResult();

// Observe for changes in case the element appears later
const observer = new MutationObserver(() => {
  logIfCorrectMessagePresent();
  detectAndSaveKnewtonResult();
});
observer.observe(document.body, { childList: true, subtree: true });
