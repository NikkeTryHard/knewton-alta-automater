# Knewton Alta DOM Selectors

This document describes the DOM selectors used to interact with Knewton Alta's question interface.

## Question Container Selectors

Primary selectors to locate the question content area (in order of preference):

| Selector                             | Description                                |
| ------------------------------------ | ------------------------------------------ |
| `[data-testid="question-container"]` | Test ID attribute (most stable if present) |
| `[class*="QuestionWrapper"]`         | Class containing "QuestionWrapper"         |
| `[class*="question-content"]`        | Class containing "question-content"        |
| `.question-wrapper`                  | Direct class name                          |
| `[class*="Problem"]`                 | Class containing "Problem"                 |
| `main [class*="content"]`            | Content area within main element           |

### Fallback Selectors

If primary selectors fail, use these fallbacks:

| Selector        | Description                     |
| --------------- | ------------------------------- |
| `main`          | Main content element            |
| `[role="main"]` | ARIA main role                  |
| `document.body` | Last resort - full page capture |

## Answer Input Type Selectors

### Multiple Choice

| Selector                        | Description                        |
| ------------------------------- | ---------------------------------- |
| `[data-testid="answer-option"]` | Test ID for answer options         |
| `[class*="AnswerChoice"]`       | Class containing "AnswerChoice"    |
| `[class*="multiple-choice"]`    | Class containing "multiple-choice" |
| `input[type="radio"]`           | Radio button inputs                |
| `[role="radio"]`                | ARIA radio role                    |
| `[class*="RadioButton"]`        | Radio button wrapper class         |

### Numeric Input

| Selector                        | Description                     |
| ------------------------------- | ------------------------------- |
| `[data-testid="numeric-input"]` | Test ID for numeric input       |
| `input[type="number"]`          | Number type input               |
| `[class*="NumericInput"]`       | Class containing "NumericInput" |
| `[class*="number-input"]`       | Class containing "number-input" |
| `input[inputmode="numeric"]`    | Numeric input mode              |

### Fraction Input

| Selector                         | Description                      |
| -------------------------------- | -------------------------------- |
| `[data-testid="fraction-input"]` | Test ID for fraction input       |
| `[class*="FractionInput"]`       | Class containing "FractionInput" |
| `[class*="fraction"]`            | Class containing "fraction"      |
| `[class*="Numerator"]`           | Numerator field                  |
| `[class*="Denominator"]`         | Denominator field                |

### Equation/Expression Input

| Selector                     | Description                  |
| ---------------------------- | ---------------------------- |
| `[data-testid="math-input"]` | Test ID for math input       |
| `[class*="MathInput"]`       | Class containing "MathInput" |
| `[class*="EquationEditor"]`  | Equation editor class        |
| `[class*="mathquill"]`       | MathQuill editor             |
| `.mq-editable-field`         | MathQuill editable field     |
| `[class*="expression"]`      | Expression input class       |

### Text/Free Response

| Selector                     | Description                  |
| ---------------------------- | ---------------------------- |
| `[data-testid="text-input"]` | Test ID for text input       |
| `textarea`                   | Textarea elements            |
| `input[type="text"]`         | Text type input              |
| `[class*="TextInput"]`       | Class containing "TextInput" |
| `[contenteditable="true"]`   | Editable content areas       |

## Submit Button Selectors

| Selector                        | Description                     |
| ------------------------------- | ------------------------------- |
| `[data-testid="submit-button"]` | Test ID for submit button       |
| `button[type="submit"]`         | Submit type button              |
| `[class*="SubmitButton"]`       | Class containing "SubmitButton" |
| `[class*="submit"]`             | Class containing "submit"       |
| `button:contains("Submit")`     | Button with "Submit" text       |
| `button:contains("Check")`      | Button with "Check" text        |
| `[class*="CheckAnswer"]`        | Check answer button class       |

## Navigation Selectors

### Next/Continue Button

| Selector                      | Description                   |
| ----------------------------- | ----------------------------- |
| `[data-testid="next-button"]` | Test ID for next button       |
| `[class*="NextButton"]`       | Class containing "NextButton" |
| `[class*="Continue"]`         | Class containing "Continue"   |
| `button:contains("Next")`     | Button with "Next" text       |
| `button:contains("Continue")` | Button with "Continue" text   |
| `a[class*="next"]`            | Link with "next" class        |

### Previous Button

| Selector                      | Description                   |
| ----------------------------- | ----------------------------- |
| `[data-testid="prev-button"]` | Test ID for previous button   |
| `[class*="PrevButton"]`       | Class containing "PrevButton" |
| `[class*="Previous"]`         | Class containing "Previous"   |
| `button:contains("Previous")` | Button with "Previous" text   |
| `button:contains("Back")`     | Button with "Back" text       |

### Progress Indicators

| Selector                   | Description                 |
| -------------------------- | --------------------------- |
| `[data-testid="progress"]` | Test ID for progress        |
| `[class*="Progress"]`      | Class containing "Progress" |
| `[class*="StepIndicator"]` | Step indicator class        |
| `[role="progressbar"]`     | ARIA progressbar role       |

## Result/Feedback Selectors

| Selector                   | Description                 |
| -------------------------- | --------------------------- |
| `[data-testid="feedback"]` | Test ID for feedback        |
| `[class*="Feedback"]`      | Class containing "Feedback" |
| `[class*="Result"]`        | Class containing "Result"   |
| `[class*="Correct"]`       | Correct answer indicator    |
| `[class*="Incorrect"]`     | Incorrect answer indicator  |
| `[class*="Explanation"]`   | Explanation section         |

## Usage Notes

1. Selectors are listed in order of preference - try from top to bottom
2. Use `querySelector` with comma-separated selectors for fallback chain
3. Class-based selectors with `*=` are more resilient to CSS module hashing
4. Test ID selectors are most stable but may not be present in all cases
5. Always implement fallback logic for robustness
