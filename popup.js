// popup.js - Simplified KnewtonSolver UI

// Extension origin for secure postMessage communication
const EXTENSION_ORIGIN = chrome.runtime.getURL("").replace(/\/$/, "");

// Use shared escapeHtml from utils.js (window.escapeHtml)

document.addEventListener("DOMContentLoaded", function () {
  console.log("[KnewtonSolver] Popup script loaded.");

  const solveButton = document.getElementById("solveButton");
  const apiKeyScreen = document.getElementById("apiKeyScreen");
  const apiKeyInput = document.getElementById("apiKeyInput");
  const saveApiKeyButton = document.getElementById("saveApiKeyButton");
  const changeApiKeyButton = document.getElementById("changeApiKeyButton");
  const solveTab = document.getElementById("solveTab");
  const bookworksTab = document.getElementById("bookworksTab");
  const solveTabBtn = document.getElementById("solveTabBtn");
  const bookworksTabBtn = document.getElementById("bookworksTabBtn");
  const headerCloseBtn = document.getElementById("headerCloseBtn");
  const autoInputCheckbox = document.getElementById("autoInputCheckbox");
  const autoSubmitCheckbox = document.getElementById("autoSubmitCheckbox");
  const studyTab = document.getElementById("studyTab");
  const studyTabBtn = document.getElementById("studyTabBtn");
  const studyStats = document.getElementById("studyStats");
  const studyQuestionsList = document.getElementById("studyQuestionsList");
  const clearStudyDataBtn = document.getElementById("clearStudyDataBtn");
  const answerDisplay = document.getElementById("answerDisplay");

  // --- Status Bar Helper ---
  function updateStatus(state, text) {
    const indicator = document.getElementById("statusIndicator");
    if (!indicator) return;
    const statusText = indicator.querySelector(".status-text");
    indicator.className = `status-${state}`;
    if (statusText) statusText.textContent = text;
    console.log(`[KnewtonSolver] Status: ${state} - ${text}`);
  }

  function sendHeightToParent() {
    document.body.style.overflow = "hidden";
    setTimeout(() => {
      const height = document.body.offsetHeight;
      window.parent.postMessage({ action: "knewtonSolver-resizeIframe", height: height }, EXTENSION_ORIGIN);
      setTimeout(() => {
        document.body.style.overflow = "";
      }, 250);
    }, 100);
  }

  // Clear Bookworks Button Logic
  const clearBtn = document.getElementById("clearBookworksBtn");
  if (clearBtn) {
    clearBtn.onclick = function () {
      if (confirm("Are you sure you want to delete all saved bookworks? This cannot be undone.")) {
        chrome.storage.local.remove("bookworks", () => {
          if (chrome.runtime.lastError) {
            console.error("Error clearing bookworks:", chrome.runtime.lastError);
          } else {
            console.log("[Bookwork] All bookworks have been cleared.");
            renderBookworkGallery();
          }
        });
      }
    };
  }

  // Close iframe
  function closeIframe() {
    window.parent.postMessage({ action: "knewtonSolver-closeIframe" }, EXTENSION_ORIGIN);
  }

  if (headerCloseBtn) {
    headerCloseBtn.onclick = closeIframe;
  }

  // API Key Logic
  function showApiKeyScreen() {
    apiKeyScreen.classList.add("visible");
    solveButton.classList.remove("visible");
    changeApiKeyButton.style.display = "none";
    if (document.getElementById("autoSolveOptions")) {
      document.getElementById("autoSolveOptions").classList.remove("visible");
    }
    if (answerDisplay) answerDisplay.textContent = "";
    sendHeightToParent();
  }

  function hideApiKeyScreen() {
    apiKeyScreen.classList.remove("visible");
    solveButton.classList.add("visible");
    changeApiKeyButton.style.display = "block";
    if (document.getElementById("autoSolveOptions")) {
      document.getElementById("autoSolveOptions").classList.add("visible");
    }
    sendHeightToParent();
  }

  if (saveApiKeyButton && apiKeyInput) {
    saveApiKeyButton.onclick = () => {
      const apiKey = apiKeyInput.value.trim();
      if (apiKey) {
        chrome.storage.local.set({ apiKey: apiKey }, () => {
          console.log("[KnewtonSolver] API Key saved.");
          hideApiKeyScreen();
        });
      } else {
        alert("Please enter an API key.");
      }
    };
  }

  if (changeApiKeyButton) {
    changeApiKeyButton.onclick = showApiKeyScreen;
  }

  /**
   * Switches to the specified tab in the popup UI
   * @param {string} tabName - The tab to switch to ('solve', 'bookworks', or 'study')
   */
  function switchToTab(tabName) {
    solveTabBtn.classList.toggle("tab-active", tabName === "solve");
    bookworksTabBtn.classList.toggle("tab-active", tabName === "bookworks");
    if (studyTabBtn) studyTabBtn.classList.toggle("tab-active", tabName === "study");

    solveTab.classList.toggle("tab-active", tabName === "solve");
    bookworksTab.classList.toggle("tab-active", tabName === "bookworks");
    if (studyTab) studyTab.classList.toggle("tab-active", tabName === "study");

    if (tabName !== "solve") {
      apiKeyScreen.classList.remove("visible");
      solveButton.classList.remove("visible");
      if (document.getElementById("autoSolveOptions")) {
        document.getElementById("autoSolveOptions").classList.remove("visible");
      }
    }

    if (tabName === "solve") {
      updateSolveTabState();
    } else if (tabName === "bookworks") {
      renderBookworkGallery();
    } else if (tabName === "study") {
      // Open dedicated study page in new tab
      chrome.tabs.create({ url: chrome.runtime.getURL("study.html") });
      // Switch back to solve tab in popup
      switchToTab("solve");
      return;
    }

    sendHeightToParent();
  }

  function updateSolveTabState() {
    chrome.storage.local.get("apiKey", (data) => {
      if (!data.apiKey) {
        apiKeyScreen.classList.add("visible");
        solveButton.classList.remove("visible");
        changeApiKeyButton.style.display = "none";
        if (document.getElementById("autoSolveOptions")) {
          document.getElementById("autoSolveOptions").classList.remove("visible");
        }
      } else {
        apiKeyScreen.classList.remove("visible");
        solveButton.classList.add("visible");
        changeApiKeyButton.style.display = "block";
        if (document.getElementById("autoSolveOptions")) {
          document.getElementById("autoSolveOptions").classList.add("visible");
        }
      }
      sendHeightToParent();
    });
  }

  if (solveTabBtn && bookworksTabBtn && solveTab && bookworksTab) {
    solveTabBtn.onclick = () => switchToTab("solve");
    bookworksTabBtn.onclick = () => switchToTab("bookworks");
    if (studyTabBtn) {
      studyTabBtn.onclick = () => switchToTab("study");
    }
  }

  // Initialize
  if (solveTab && bookworksTab && solveTabBtn && bookworksTabBtn) {
    switchToTab("solve");
  }

  /**
   * Renders the bookwork gallery from storage
   */
  function renderBookworkGallery() {
    const gallery = document.getElementById("bookworkGallery");
    if (!gallery) return;
    gallery.innerHTML = "";

    if (!chrome.storage || !chrome.storage.local) {
      gallery.innerHTML += '<div style="color:red">chrome.storage.local not available.</div>';
      return;
    }
    chrome.storage.local.get("bookworks", function (data) {
      const bookworks = data.bookworks || {};
      console.log("[Bookwork] Fetched bookwork images for gallery:", bookworks);
      if (!bookworks || Object.keys(bookworks).length === 0) {
        gallery.innerHTML = "<div>No saved bookworks yet.</div>";
        sendHeightToParent();
        return;
      }
      const list = document.createElement("div");
      for (const [code, url] of Object.entries(bookworks)) {
        const item = document.createElement("div");
        item.style.marginBottom = "16px";
        const img = document.createElement("img");
        img.src = url;
        img.style.maxWidth = "420px";
        img.style.maxHeight = "400px";
        img.style.border = "1px solid #ccc";
        img.style.display = "block";
        img.style.marginTop = "4px";
        img.style.cursor = "pointer";
        img.onclick = () => showImagePreview(url);

        const strong = document.createElement("strong");
        strong.textContent = code;

        item.appendChild(strong);
        item.appendChild(document.createElement("br"));
        item.appendChild(img);
        list.appendChild(item);
      }
      gallery.appendChild(list);
      sendHeightToParent();
    });
  }

  // Image Preview Modal State
  const imagePreviewState = {
    scale: 1,
  };

  function setTransform(element) {
    element.style.transform = `scale(${imagePreviewState.scale})`;
  }

  function showImagePreview(url) {
    const modal = document.getElementById("imagePreviewModal");
    const modalImg = document.getElementById("modalImage");
    if (modal && modalImg) {
      modal.classList.add("visible");
      modalImg.src = url;
      imagePreviewState.scale = 1;
      setTransform(modalImg);
    }
  }

  function hideImagePreview() {
    const modal = document.getElementById("imagePreviewModal");
    if (modal) {
      modal.classList.remove("visible");
    }
  }

  const modal = document.getElementById("imagePreviewModal");
  const modalImg = document.getElementById("modalImage");
  const zoomInBtn = document.getElementById("zoomInBtn");
  const zoomOutBtn = document.getElementById("zoomOutBtn");

  if (modal && modalImg && zoomInBtn && zoomOutBtn) {
    const closeBtn = modal.querySelector(".modal-close");
    if (closeBtn) closeBtn.onclick = hideImagePreview;

    modal.onclick = function (event) {
      if (event.target === modal) {
        hideImagePreview();
      }
    };

    zoomInBtn.onclick = () => {
      imagePreviewState.scale = Math.min(10, imagePreviewState.scale * 1.2);
      setTransform(modalImg);
    };

    zoomOutBtn.onclick = () => {
      imagePreviewState.scale = Math.max(1, imagePreviewState.scale / 1.2);
      setTransform(modalImg);
    };
  }

  renderBookworkGallery();

  // Study History Functions
  function renderStudyHistory() {
    if (!studyStats || !studyQuestionsList) return;

    chrome.storage.local.get("studyQuestions", (data) => {
      const studyQuestions = data.studyQuestions || [];

      if (studyQuestions.length === 0) {
        studyStats.innerHTML = "";
        studyQuestionsList.innerHTML = '<div class="study-empty">No study data yet. Solve some questions first!</div>';
        sendHeightToParent();
        return;
      }

      // Calculate stats
      const correctCount = studyQuestions.filter((q) => q.wasCorrect === true).length;
      const incorrectCount = studyQuestions.filter((q) => q.wasCorrect === false).length;
      const accuracy = studyQuestions.length > 0 ? ((correctCount / studyQuestions.length) * 100).toFixed(0) : 0;

      // Render stats
      studyStats.innerHTML = `
        <div class="stat-card">
          <div class="stat-value">${studyQuestions.length}</div>
          <div class="stat-label">Total</div>
        </div>
        <div class="stat-card">
          <div class="stat-value correct">${correctCount}</div>
          <div class="stat-label">Correct</div>
        </div>
        <div class="stat-card">
          <div class="stat-value incorrect">${incorrectCount}</div>
          <div class="stat-label">Wrong</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${accuracy}%</div>
          <div class="stat-label">Accuracy</div>
        </div>
      `;

      // Render questions list (newest first)
      studyQuestionsList.innerHTML = "";
      const sortedQuestions = [...studyQuestions].reverse();

      sortedQuestions.forEach((q, index) => {
        const item = document.createElement("div");
        const statusClass = q.wasCorrect === true ? "correct" : q.wasCorrect === false ? "incorrect" : "";
        item.className = `study-question-item ${statusClass}`;

        const timeAgo = getTimeAgo(q.timestamp);
        const statusText = q.wasCorrect === true ? "Correct" : q.wasCorrect === false ? "Wrong" : "Unknown";

        // Format answers - escape user data to prevent XSS
        const answersHtml = escapeHtml((q.answers || [q.answer]).filter(Boolean).join(", "));

        // Build item HTML
        let itemHtml = `
          <div class="study-question-header">
            <span class="study-question-time">${escapeHtml(timeAgo)}</span>
            <span class="study-question-status ${statusClass}">${escapeHtml(statusText)}</span>
          </div>
        `;

        // Add screenshot if available
        if (q.screenshotUrl) {
          itemHtml += `
            <div class="study-question-screenshot">
              <img src="${escapeHtml(q.screenshotUrl)}" alt="Question screenshot" class="study-screenshot-img" />
            </div>
          `;
        } else {
          // Fallback to text content if no screenshot - escape user data
          const questionsHtml = (q.questions || []).map((qText) => escapeHtml(qText.replace(/\$/g, ""))).join("<br>");
          itemHtml += `<div class="study-question-content">${questionsHtml || "Question"}</div>`;
        }

        itemHtml += `<div class="study-question-answer">Answer: ${answersHtml || "N/A"}</div>`;

        item.innerHTML = itemHtml;

        // Add click handler for screenshot preview
        const screenshotImg = item.querySelector(".study-screenshot-img");
        if (screenshotImg) {
          screenshotImg.onclick = () => showImagePreview(q.screenshotUrl);
        }

        studyQuestionsList.appendChild(item);
      });

      sendHeightToParent();
    });
  }

  // Use shared getTimeAgo from utils.js (window.getTimeAgo)

  if (clearStudyDataBtn) {
    clearStudyDataBtn.onclick = function () {
      if (confirm("Are you sure you want to clear all study data? This cannot be undone.")) {
        chrome.storage.local.remove("studyQuestions", () => {
          if (chrome.runtime.lastError) {
            console.error("Error clearing study data:", chrome.runtime.lastError);
          } else {
            console.log("[KnewtonSolver] Study data has been cleared.");
            renderStudyHistory();
          }
        });
      }
    };
  }

  // Auto-Solve Checkbox Logic
  chrome.storage.local.get(["autoInputEnabled", "autoSubmitEnabled"], (data) => {
    if (autoInputCheckbox) {
      autoInputCheckbox.checked = data.autoInputEnabled || false;
    }
    if (autoSubmitCheckbox) {
      autoSubmitCheckbox.checked = data.autoSubmitEnabled || false;
    }
  });

  if (autoInputCheckbox) {
    autoInputCheckbox.addEventListener("change", () => {
      chrome.storage.local.set({ autoInputEnabled: autoInputCheckbox.checked }, () => {
        console.log("[KnewtonSolver] Auto-input setting saved:", autoInputCheckbox.checked);
      });
    });
  }

  if (autoSubmitCheckbox) {
    autoSubmitCheckbox.addEventListener("change", () => {
      chrome.storage.local.set({ autoSubmitEnabled: autoSubmitCheckbox.checked }, () => {
        console.log("[KnewtonSolver] Auto-submit setting saved:", autoSubmitCheckbox.checked);
      });
    });
  }

  // --- SIMPLIFIED SOLVE FLOW ---
  solveButton.addEventListener("click", () => {
    console.log("[KnewtonSolver] Solve button clicked");

    chrome.storage.local.get("apiKey", (data) => {
      if (!data.apiKey) {
        showApiKeyScreen();
        return;
      }

      // Clear previous answer and update status
      if (answerDisplay) answerDisplay.textContent = "";
      updateStatus("solving", "Solving...");
      sendHeightToParent();

      // Use a port for streaming
      const port = chrome.runtime.connect({ name: "solveMathStream" });
      let solutionBuffer = "";
      let isDone = false;

      port.onMessage.addListener((msg) => {
        console.log("[KnewtonSolver] Port message received:", msg);

        if (msg.chunk) {
          solutionBuffer += msg.chunk;
        }

        if (msg.error) {
          console.error("[KnewtonSolver] Error:", msg.error);
          updateStatus("error", "Error: " + msg.error);
          if (answerDisplay) answerDisplay.textContent = "Error: " + msg.error;
          port.disconnect();
          isDone = true;
          sendHeightToParent();
        }

        if (msg.done && !isDone) {
          isDone = true;
          console.log("[KnewtonSolver] Solution received:", solutionBuffer);

          // Display the answer
          const answer = solutionBuffer.trim();
          if (answerDisplay) {
            answerDisplay.textContent = answer;
          }
          updateStatus("success", "Answer ready");

          // Auto-input if enabled
          chrome.storage.local.get(["autoInputEnabled", "autoSubmitEnabled"], (settings) => {
            console.log("[KnewtonSolver] Auto settings:", settings);

            if (settings.autoInputEnabled) {
              console.log("[KnewtonSolver] Auto-input enabled, sending to content script");
              updateStatus("solving", "Inputting...");

              // Parse the answer for the content script
              const parsedAnswer = window.parseAIResponse ? window.parseAIResponse(answer) : { answerType: "equation", answer: answer };
              console.log("[KnewtonSolver] Parsed answer:", parsedAnswer);

              window.parent.postMessage(
                {
                  action: "knewtonSolver-autoInputAnswer",
                  responseText: answer,
                  parsedAnswer: parsedAnswer,
                  autoSubmit: settings.autoSubmitEnabled || false,
                },
                EXTENSION_ORIGIN,
              );

              // Update status after a delay (assuming input worked)
              setTimeout(() => {
                if (settings.autoSubmitEnabled) {
                  updateStatus("success", "Submitted!");
                } else {
                  updateStatus("success", "Answer input!");
                }
                sendHeightToParent();
              }, 1000);
            } else {
              updateStatus("success", "Answer: " + (answer.length > 30 ? answer.substring(0, 30) + "..." : answer));
            }
          });

          sendHeightToParent();
          port.disconnect();
        }
      });

      port.postMessage({ action: "solveMath" });
      console.log("[KnewtonSolver] Sent solveMath request");
    });

    sendHeightToParent();
  });
});
