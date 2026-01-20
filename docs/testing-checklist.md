# KnewtonSolver Testing Checklist

## Setup

- [ ] Load extension in Chrome via `chrome://extensions/` with Developer mode enabled
- [ ] Navigate to Knewton Alta homework page
- [ ] Click extension icon or use keyboard shortcut to toggle UI
- [ ] Verify iframe appears in top-right corner of page

## API Configuration

- [ ] Enter Google AI API key in the API Key input field
- [ ] Click "Save" or "Verify" button
- [ ] Verify success message appears confirming API key is valid
- [ ] Reload page and verify API key persists from storage

## Screenshot Capture

- [ ] Navigate to a question page on Knewton Alta
- [ ] Click "Solve" button in the extension UI
- [ ] Check browser console for `[KnewtonSolver] Capturing screenshot...` log
- [ ] Verify screenshot is captured without errors
- [ ] Confirm question element is correctly identified

## AI Solving

- [ ] Verify API request is sent to Gemini endpoint
- [ ] Check console for streaming response chunks
- [ ] Verify response renders in the UI with proper formatting
- [ ] Confirm LaTeX/KaTeX renders mathematical expressions correctly
- [ ] Test with different question types (multiple choice, numeric, fraction)

## Answer Parsing

- [ ] Verify `ANSWER_DATA:` block is extracted from AI response
- [ ] Check console for parsed answer object with correct fields:
  - `answerType`
  - `answer`
  - `choiceLetter` (for multiple choice)
  - `numerator` / `denominator` (for fractions)
  - `confidence`
- [ ] Verify `KEY_CONCEPTS:` array is extracted and parsed
- [ ] Confirm concepts are stored in local storage

## Auto-Input

- [ ] Enable "Auto-Input" checkbox in extension UI
- [ ] Solve a question and verify answer is automatically input
- [ ] Check console for `[KnewtonSolver] Auto-input result: true`
- [ ] Test with different answer types:
  - [ ] Multiple choice (radio button selection)
  - [ ] Numeric input
  - [ ] Fraction input
  - [ ] Text/equation input

## Auto-Submit

- [ ] Enable both "Auto-Input" and "Auto-Submit" checkboxes
- [ ] Solve a question and verify:
  - [ ] Answer is input first
  - [ ] 500ms delay before submit
  - [ ] Submit button is clicked automatically
- [ ] Check console for `[KnewtonSolver] Auto-submit result: true`
- [ ] Verify result detection runs after submission

## Bookworks Tab

- [ ] Navigate to Bookworks tab in extension UI
- [ ] Verify saved answers are displayed with bookwork codes
- [ ] Click on a bookwork to preview the saved image
- [ ] Test "Clear All" functionality
- [ ] Verify bookwork images appear on question pages when code matches

## Study Tab

- [ ] Navigate to Study tab in extension UI
- [ ] Verify key concepts are listed from solved questions
- [ ] Test "Generate Study Guide" functionality
- [ ] Verify study guide renders with proper formatting
- [ ] Test "Clear Data" to remove stored concepts

## Edge Cases

- [ ] No question on page: Verify graceful error message
- [ ] API key not configured: Verify prompt to enter API key
- [ ] API offline/error: Verify error message displays
- [ ] Malformed AI response: Verify fallback handling
- [ ] No ANSWER_DATA block: Verify explanation still displays
- [ ] Input field not found: Verify warning in console
- [ ] Submit button not found: Verify warning in console
- [ ] Multiple extension loads: Verify guard prevents duplicate execution
