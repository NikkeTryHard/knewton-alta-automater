// study.js - Study History Page Logic

// Use shared escapeHtml from utils.js (window.escapeHtml)

const studyState = {
  questions: [],
  currentFilter: "all",
  scale: 1,
};

// Load data
function loadData() {
  chrome.storage.local.get("studyQuestions", (data) => {
    studyState.questions = data.studyQuestions || [];
    renderStats();
    renderQuestions();
  });
}

// Render stats
function renderStats() {
  const statsGrid = document.getElementById("statsGrid");
  const total = studyState.questions.length;
  const correct = studyState.questions.filter((q) => q.wasCorrect === true).length;
  const incorrect = studyState.questions.filter((q) => q.wasCorrect === false).length;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

  statsGrid.innerHTML = `
    <div class="stat-card">
      <div class="stat-value">${total}</div>
      <div class="stat-label">Total Questions</div>
    </div>
    <div class="stat-card">
      <div class="stat-value correct">${correct}</div>
      <div class="stat-label">Correct</div>
    </div>
    <div class="stat-card">
      <div class="stat-value incorrect">${incorrect}</div>
      <div class="stat-label">Incorrect</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${accuracy}%</div>
      <div class="stat-label">Accuracy</div>
    </div>
  `;
}

// Render questions
function renderQuestions() {
  const container = document.getElementById("questionsContainer");

  let filtered = studyState.questions;
  if (studyState.currentFilter === "correct") {
    filtered = studyState.questions.filter((q) => q.wasCorrect === true);
  } else if (studyState.currentFilter === "incorrect") {
    filtered = studyState.questions.filter((q) => q.wasCorrect === false);
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
        </svg>
        <h3>No questions yet</h3>
        <p>Answer some questions on Knewton Alta to see them here.</p>
      </div>
    `;
    return;
  }

  // Sort by newest first
  const sorted = [...filtered].sort((a, b) => b.timestamp - a.timestamp);

  container.innerHTML = `<div class="questions-grid">${sorted.map((q) => renderQuestionCard(q)).join("")}</div>`;

  // Add click handlers for screenshots
  container.querySelectorAll(".question-screenshot[data-url]").forEach((el) => {
    el.addEventListener("click", () => showModal(el.dataset.url));
  });
}

// Render single question card
function renderQuestionCard(q) {
  const statusClass = q.wasCorrect === true ? "correct" : q.wasCorrect === false ? "incorrect" : "";
  const statusText = q.wasCorrect === true ? "Correct" : q.wasCorrect === false ? "Wrong" : "Unknown";
  const timeAgo = getTimeAgo(q.timestamp);
  const answers = escapeHtml((q.answers || [q.answer]).filter(Boolean).join(", "));

  const screenshotHtml = q.screenshotUrl ? `<div class="question-screenshot" data-url="${escapeHtml(q.screenshotUrl)}"><img src="${escapeHtml(q.screenshotUrl)}" alt="Question" loading="lazy" /></div>` : '<div class="question-screenshot no-image">No screenshot</div>';

  const questionIdHtml = q.questionId ? `<div class="question-id">ID: ${escapeHtml(q.questionId.substring(0, 50))}...</div>` : "";

  return `
    <div class="question-card ${statusClass}">
      ${screenshotHtml}
      <div class="question-info">
        <div class="question-header">
          <span class="question-time">${escapeHtml(timeAgo)}</span>
          <span class="question-status ${statusClass}">${escapeHtml(statusText)}</span>
        </div>
        <div class="question-answer">${answers || "N/A"}</div>
        ${questionIdHtml}
      </div>
    </div>
  `;
}

// Use shared getTimeAgo from utils.js (window.getTimeAgo)

// Modal functions
function showModal(url) {
  const modal = document.getElementById("imageModal");
  const img = document.getElementById("modalImage");
  modal.classList.add("visible");
  img.src = url;
  studyState.scale = 1;
  updateZoom();
}

function hideModal() {
  document.getElementById("imageModal").classList.remove("visible");
}

function updateZoom() {
  const img = document.getElementById("modalImage");
  img.style.transform = `scale(${studyState.scale})`;
  document.getElementById("zoomLevel").textContent = `${Math.round(studyState.scale * 100)}%`;
}

// Initialize when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  // Event listeners
  document.getElementById("refreshBtn").addEventListener("click", loadData);

  document.getElementById("clearBtn").addEventListener("click", () => {
    if (confirm("Are you sure you want to delete all study data? This cannot be undone.")) {
      chrome.storage.local.remove("studyQuestions", () => {
        studyState.questions = [];
        renderStats();
        renderQuestions();
      });
    }
  });

  document.querySelectorAll(".filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".filter-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      studyState.currentFilter = tab.dataset.filter;
      renderQuestions();
    });
  });

  document.getElementById("imageModal").addEventListener("click", (e) => {
    if (e.target.classList.contains("modal") || e.target.classList.contains("modal-close")) {
      hideModal();
    }
  });

  document.querySelector(".modal-close").addEventListener("click", hideModal);

  document.getElementById("zoomIn").addEventListener("click", () => {
    studyState.scale = Math.min(5, studyState.scale * 1.25);
    updateZoom();
  });

  document.getElementById("zoomOut").addEventListener("click", () => {
    studyState.scale = Math.max(0.25, studyState.scale / 1.25);
    updateZoom();
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideModal();
    if (e.key === "+" || e.key === "=") {
      studyState.scale = Math.min(5, studyState.scale * 1.25);
      updateZoom();
    }
    if (e.key === "-") {
      studyState.scale = Math.max(0.25, studyState.scale / 1.25);
      updateZoom();
    }
  });

  // Initial load
  loadData();
});
