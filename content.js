// content.js

(function () {
  // This function is to prevent running the script multiple times on the same page,
  // which can happen with some navigation events.
  if (window.hasRunKnewtonSolverContent) {
    return;
  }
  window.hasRunKnewtonSolverContent = true;

  console.log("[KnewtonSolver] Content script loaded.");

  const IFRAME_ID = "knewton-solver-iframe";
  const MAX_IFRAME_HEIGHT = 700; // Maximum height for the iframe in pixels
  let iframe = null;
  let isIframeVisible = false;

  function createIframe() {
    if (document.getElementById(IFRAME_ID)) {
      return document.getElementById(IFRAME_ID);
    }

    const iframeElement = document.createElement("iframe");
    iframeElement.id = IFRAME_ID;
    iframeElement.src = chrome.runtime.getURL("popup.html");
    iframeElement.style.position = "fixed";
    iframeElement.style.top = "20px";
    iframeElement.style.right = "20px";
    iframeElement.style.width = "475px";
    iframeElement.style.height = "200px"; // Initial height, will be adjusted dynamically
    iframeElement.style.zIndex = "99999";
    iframeElement.style.border = "1px solid #dbdbdb";
    iframeElement.style.borderRadius = "8px";
    iframeElement.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
    iframeElement.style.backgroundColor = "white";
    iframeElement.style.display = "none"; // Initially hidden
    iframeElement.style.transition = "height 0.2s ease-in-out";

    document.body.appendChild(iframeElement);
    return iframeElement;
  }

  function toggleIframe() {
    if (!iframe) {
      iframe = createIframe();
    }

    isIframeVisible = !isIframeVisible;
    iframe.style.display = isIframeVisible ? "block" : "none";
    console.log(`[KnewtonSolver] Iframe visibility toggled to: ${iframe.style.display}`);
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "knewtonSolver-autoInputAnswer") {
      console.log("[KnewtonSolver] Auto-input message received:", request);

      if (!window.inputAnswer) {
        console.warn("[KnewtonSolver] inputAnswer function not available");
        sendResponse({ success: false, error: "inputAnswer not available" });
        return true;
      }

      const inputResult = window.inputAnswer(request.parsedAnswer);
      console.log("[KnewtonSolver] Auto-input result:", inputResult);

      if (inputResult && request.autoSubmit && window.clickSubmit) {
        // Wait 500ms before submitting to ensure input is registered
        setTimeout(() => {
          const submitResult = window.clickSubmit();
          console.log("[KnewtonSolver] Auto-submit result:", submitResult);
          sendResponse({
            success: true,
            inputResult: inputResult,
            submitResult: submitResult,
          });
        }, 500);
      } else {
        sendResponse({
          success: inputResult,
          inputResult: inputResult,
        });
      }

      return true; // Keep channel open for async response
    } else if (request.action === "toggle_ui") {
      console.log("[KnewtonSolver] Toggle UI message received.");
      toggleIframe();
      sendResponse({ status: "UI toggled" });
    } else if (request.action === "enablePointerEvents") {
      setTimeout(() => {
        document.body.style.setProperty("pointer-events", "all", "important");
        console.log("[KnewtonSolver] Pointer events enabled on body with !important after 2000ms delay.");
        sendResponse({
          status: "Pointer events enabled with !important after delay",
        });

        // ---- NEW BOOKWORK LOGIC ----
        const bookworkDivSelector = "div._Chip_bu06u_1._Selected_bu06u_13._Boxy_bu06u_75._Filled_bu06u_8._md_bu06u_84._Bookwork_1cxo7_33";
        const targetDiv = document.querySelector(bookworkDivSelector);

        if (targetDiv) {
          console.log("[KnewtonSolver] Found target bookwork div. Text:", targetDiv.textContent);
          const fullText = targetDiv.textContent || "";
          const bookworkCode = fullText.replace("Bookwork ", "").trim();

          if (bookworkCode) {
            console.log("[KnewtonSolver] Extracted bookwork code:", bookworkCode);
            chrome.storage.local.get("bookworks", (data) => {
              if (chrome.runtime.lastError) {
                console.error("[KnewtonSolver] Error retrieving bookworks from storage:", chrome.runtime.lastError.message);
                return;
              }

              const bookworks = data.bookworks;
              if (bookworks && bookworks[bookworkCode]) {
                const imageUrl = bookworks[bookworkCode];
                console.log(`[KnewtonSolver] Found image URL for ${bookworkCode}.`);

                const containerId = `knewton-bookwork-container-${bookworkCode}`;
                if (document.getElementById(containerId)) {
                  console.log(`[KnewtonSolver] Bookwork container for ${bookworkCode} already exists.`);
                  return;
                }

                // Create the main container div
                const imageContainerDiv = document.createElement("div");
                imageContainerDiv.id = containerId;
                imageContainerDiv.style.maxWidth = "600px"; // Apply max-width to the container
                imageContainerDiv.style.marginTop = "15px";
                imageContainerDiv.style.marginBottom = "15px"; // Added bottom margin
                imageContainerDiv.style.padding = "10px";
                imageContainerDiv.style.border = "5px solid #000000";
                imageContainerDiv.style.backgroundColor = "#f9f9f9";

                // Create the text element
                const textElement = document.createElement("p");
                textElement.textContent = "Found bookwork answer:";
                textElement.style.fontWeight = "bold";
                textElement.style.marginBottom = "5px";

                // Create the image element
                const imgElement = document.createElement("img");
                // imgElement.id = `sparx-bookwork-image-${bookworkCode}`; // ID for image itself is optional if container is unique
                imgElement.src = imageUrl;
                imgElement.alt = `Bookwork ${bookworkCode} Image`;
                imgElement.style.display = "block";
                imgElement.style.maxWidth = "100%"; // Image scales within its container
                imgElement.style.height = "auto";
                imgElement.style.border = "1px solid #ccc";

                // Append text and image to the container div
                imageContainerDiv.appendChild(textElement);
                imageContainerDiv.appendChild(imgElement);

                // Insert the container div after the target bookwork div
                targetDiv.insertAdjacentElement("afterend", imageContainerDiv);
                console.log(`[KnewtonSolver] Bookwork container for ${bookworkCode} inserted after div.`);
              } else {
                console.log(`[KnewtonSolver] No image URL found in storage for bookwork code: ${bookworkCode}.`);
              }
            });
          } else {
            console.warn("[KnewtonSolver] Could not extract bookwork code from div text:", fullText);
          }
        } else {
          // console.log("[KnewtonSolver] Target bookwork div not found on page."); // Optional: uncomment for debugging
        }
        // ---- END NEW BOOKWORK LOGIC ----
      }, 2000); // Current delay
    }
    return true; // Keep the message channel open for async response
  });

  // Listen for messages from the iframe (e.g., to close itself or resize)
  window.addEventListener("message", (event) => {
    // IMPORTANT: Validate the origin of the message
    if (event.origin !== new URL(chrome.runtime.getURL("")).origin) {
      return;
    }

    if (event.data) {
      switch (event.data.action) {
        case "knewtonSolver-closeIframe":
          if (isIframeVisible) {
            toggleIframe();
          }
          break;
        case "knewtonSolver-resizeIframe":
          if (iframe && event.data.height) {
            // Add a small buffer to prevent scrollbars
            let newHeight = event.data.height + 20;
            if (newHeight > MAX_IFRAME_HEIGHT) {
              newHeight = MAX_IFRAME_HEIGHT;
            }
            iframe.style.height = `${newHeight}px`;
          }
          break;
        case "knewtonSolver-autoInputAnswer":
          // Handle auto-input of answers from the popup
          if (event.data.responseText && window.parseAIResponse && window.inputAnswer) {
            console.log("[KnewtonSolver] Auto-input message received");
            const parsedAnswer = window.parseAIResponse(event.data.responseText);
            if (parsedAnswer && parsedAnswer.answerType) {
              const inputSuccess = window.inputAnswer(parsedAnswer);
              console.log("[KnewtonSolver] Auto-input result:", inputSuccess);

              // Auto-submit if enabled and input was successful
              if (inputSuccess && event.data.autoSubmit && window.clickSubmit) {
                // Small delay to ensure input is registered before submit
                setTimeout(() => {
                  const submitSuccess = window.clickSubmit();
                  console.log("[KnewtonSolver] Auto-submit result:", submitSuccess);
                }, 500);
              }
            } else {
              console.warn("[KnewtonSolver] Could not parse answer from AI response");
            }
          } else {
            console.warn("[KnewtonSolver] Auto-input modules not loaded or no response text");
          }
          break;
      }
    }
  });

  // Listen for screenshot request from background.js
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "captureQuestionScreenshot") {
      // Dynamically load html2canvas if not present
      function doScreenshot() {
        // Try multiple Alta selectors in order of preference
        const altaSelectors = ['[data-testid="question-container"]', '[class*="QuestionWrapper"]', '[class*="question-content"]', ".question-wrapper", '[class*="Problem"]', 'main [class*="content"]'].join(", ");

        let questionEl = document.querySelector(altaSelectors);

        // Fallback logic if no element found
        if (!questionEl) {
          console.log("[KnewtonSolver] Primary selectors failed, trying fallbacks...");
          questionEl = document.querySelector("main") || document.querySelector('[role="main"]') || document.body;
          console.log("[KnewtonSolver] Using fallback element:", questionEl?.tagName);
        }

        if (!questionEl) {
          sendResponse({ error: "Question element not found." });
          return;
        }
        window
          .html2canvas(questionEl, {
            scale: window.devicePixelRatio * 2,
            useCORS: true,
            allowTaint: true,
          })
          .then((canvas) => {
            const dataUrl = canvas.toDataURL();
            sendResponse({ dataUrl });
          })
          .catch((e) => {
            sendResponse({ error: e.message });
          });
      }
      if (window.html2canvas) {
        doScreenshot();
      } else {
        // Inject html2canvas if not present
        const script = document.createElement("script");
        script.src = chrome.runtime.getURL("libs/html2canvas.min.js");
        script.onload = doScreenshot;
        document.head.appendChild(script);
      }
      return true; // Keep channel open for async response
    }
  });

  /**
   * Detects whether the submitted answer was correct or incorrect
   * @returns {Promise<{wasCorrect: boolean|null}>} Result object with wasCorrect flag
   */
  function detectAnswerResult() {
    return new Promise((resolve) => {
      // Wait 2000ms for the result to appear in the DOM
      setTimeout(() => {
        // Success indicators
        const successSelectors = ['[class*="correct"]', '[class*="Correct"]', '[class*="success"]', '[class*="Success"]', '[class*="right"]', '[class*="Right"]', ".correct-answer", '[data-testid*="correct"]', '[data-testid*="success"]'];

        // Failure indicators
        const failureSelectors = ['[class*="incorrect"]', '[class*="Incorrect"]', '[class*="wrong"]', '[class*="Wrong"]', '[class*="error"]', '[class*="Error"]', ".incorrect-answer", '[data-testid*="incorrect"]', '[data-testid*="wrong"]'];

        // Check for success indicators
        for (const selector of successSelectors) {
          const element = document.querySelector(selector);
          if (element && element.offsetParent !== null) {
            console.log("[KnewtonSolver] Detected correct answer via:", selector);
            resolve({ wasCorrect: true });
            return;
          }
        }

        // Check for failure indicators
        for (const selector of failureSelectors) {
          const element = document.querySelector(selector);
          if (element && element.offsetParent !== null) {
            console.log("[KnewtonSolver] Detected incorrect answer via:", selector);
            resolve({ wasCorrect: false });
            return;
          }
        }

        // Could not determine result
        console.log("[KnewtonSolver] Could not detect answer result");
        resolve({ wasCorrect: null });
      }, 2000);
    });
  }

  // Export detectAnswerResult to window
  window.detectAnswerResult = detectAnswerResult;
})();
