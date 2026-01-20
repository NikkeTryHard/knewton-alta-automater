# KnewtonSolver

A Chrome extension that automates Knewton Alta homework by:

1. Capturing screenshots of math problems on the page
2. Sending them to Google Gemini AI for solving
3. Parsing structured answers from the AI response
4. Auto-inputting answers into the appropriate fields

## Features

- **AI-Powered Solving**: Uses Google Gemini 2.5 Flash to analyze and solve problems with step-by-step explanations and LaTeX rendering
- **Auto-Input**: Automatically fills in answers for multiple choice, numeric, fraction, and text fields
- **Study Tracking**: Extracts key concepts from solved problems and stores them for review
- **Study Guide Generation**: Generates personalized study guides based on accumulated concepts

## Setup

### Prerequisites

- Google Chrome browser
- Google AI API key from [Google AI Studio](https://makersuite.google.com/app/apikey)

### Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top-right corner
4. Click "Load unpacked" and select the extension folder
5. Pin the extension for easy access

## API Configuration

1. Navigate to a Knewton Alta homework page
2. Click the extension icon to open the UI
3. Enter your Google AI API key in the settings
4. Click "Save" to store the key

## Usage

1. Navigate to a Knewton Alta question page
2. Toggle the extension UI using the extension icon
3. Click "Solve" to capture and analyze the question
4. View the AI explanation and parsed answer
5. Enable "Auto-Input" to automatically fill answers
6. Enable "Auto-Submit" to automatically submit after input

## Development

### File Structure

- `manifest.json` - Extension configuration
- `background.js` - Service worker for extension lifecycle
- `content.js` - Content script injected into Alta pages
- `popup.html` - Extension UI markup
- `popup.js` - UI logic and API communication
- `popup.css` - UI styles
- `answer-parser.js` - Parses structured data from AI responses
- `answer-input.js` - Handles auto-input of answers into form fields
- `bookwork.js` - Manages saved bookwork answers
- `libs/` - Third-party libraries (KaTeX, html2canvas)

## License

MIT
