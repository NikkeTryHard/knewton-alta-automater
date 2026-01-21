//! Answer Parser Module
//!
//! Migrated from answer-parser.js to Rust for high-performance regex parsing.
//! Handles LaTeX cleaning, answer type detection, and validation.

use regex::Regex;
use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

/// Answer types detected by the parser
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AnswerType {
    MultipleChoice,
    Numeric,
    Fraction,
    Equation,
    MultiPart,
}

impl std::fmt::Display for AnswerType {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            AnswerType::MultipleChoice => write!(f, "multiple_choice"),
            AnswerType::Numeric => write!(f, "numeric"),
            AnswerType::Fraction => write!(f, "fraction"),
            AnswerType::Equation => write!(f, "equation"),
            AnswerType::MultiPart => write!(f, "multi_part"),
        }
    }
}

/// Parsed answer result containing all extracted data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedAnswer {
    pub answer_type: Option<AnswerType>,
    pub answer: Option<String>,
    pub choice_letter: Option<String>,
    pub numerator: Option<String>,
    pub denominator: Option<String>,
    pub multiple_answers: Option<Vec<String>>,
}

impl Default for ParsedAnswer {
    fn default() -> Self {
        ParsedAnswer {
            answer_type: None,
            answer: None,
            choice_letter: None,
            numerator: None,
            denominator: None,
            multiple_answers: None,
        }
    }
}

/// Main parser struct with pre-compiled regex patterns for performance
pub struct AnswerParser {
    // Multi-part patterns
    space_numbers: Regex,
    comma_semicolon_separated: Regex,
    labeled_parts: Regex,

    // Single answer patterns
    single_letter: Regex,
    paren_letter: Regex,
    numeric: Regex,
    latex_fraction: Regex,
    simple_fraction: Regex,
}

impl AnswerParser {
    /// Create a new parser with pre-compiled regex patterns
    pub fn new() -> Self {
        AnswerParser {
            // Space-separated numbers: "-3 -2" or "1.5 2.5"
            space_numbers: Regex::new(r"^(-?\d+\.?\d*)\s+(-?\d+\.?\d*)$").unwrap(),

            // Comma/semicolon separated: "-3, -2" or "-3; -2"
            comma_semicolon_separated: Regex::new(r"^([a-z]\.\s*)?(.+?)\s*[,;]\s*([a-z]\.\s*)?(.+)$").unwrap(),

            // Labeled parts: "a. -3 b. -2"
            labeled_parts: Regex::new(r"^([a-z]\.\s*)(.+?)\s+([a-z]\.\s*)(.+)$").unwrap(),

            // Single letter A-D
            single_letter: Regex::new(r"^[A-Da-d]$").unwrap(),

            // Parenthesized letter: (A), (B), etc.
            paren_letter: Regex::new(r"^\(([A-Da-d])\)$").unwrap(),

            // Numeric: integers, decimals, scientific notation
            numeric: Regex::new(r"^-?\d+\.?\d*([eE][+-]?\d+)?$").unwrap(),

            // LaTeX fraction: \frac{num}{denom}
            latex_fraction: Regex::new(r"^\\frac\{([^}]+)\}\{([^}]+)\}$").unwrap(),

            // Simple fraction: num/denom
            simple_fraction: Regex::new(r"^(-?\d+)/(-?\d+)$").unwrap(),
        }
    }

    /// Parse an AI response text and extract structured answer data
    pub fn parse(&self, response_text: &str) -> ParsedAnswer {
        let mut result = ParsedAnswer::default();

        let text = response_text.trim();

        if text.is_empty() {
            return result;
        }

        // Check for newline-separated answers (like "0\n0\n0" or "-3\n-2")
        if text.contains('\n') {
            let parts: Vec<String> = text.split('\n').map(|p| p.trim().to_string()).filter(|p| !p.is_empty()).collect();

            if parts.len() >= 2 {
                result.answer_type = Some(AnswerType::MultiPart);
                result.multiple_answers = Some(parts);
                result.answer = Some(text.to_string());
                return result;
            }
        }

        // Check for space-separated numbers: "-3 -2"
        if let Some(caps) = self.space_numbers.captures(text) {
            result.answer_type = Some(AnswerType::MultiPart);
            result.multiple_answers = Some(vec![caps.get(1).unwrap().as_str().to_string(), caps.get(2).unwrap().as_str().to_string()]);
            result.answer = Some(text.to_string());
            return result;
        }

        // Check comma/semicolon separated patterns
        if let Some(caps) = self.comma_semicolon_separated.captures(text) {
            let val1 = caps.get(2).map(|m| m.as_str().trim().to_string());
            let val2 = caps.get(4).map(|m| m.as_str().trim().to_string());

            if let (Some(v1), Some(v2)) = (val1, val2) {
                if !v1.is_empty() && !v2.is_empty() {
                    result.answer_type = Some(AnswerType::MultiPart);
                    result.multiple_answers = Some(vec![v1, v2]);
                    result.answer = Some(text.to_string());
                    return result;
                }
            }
        }

        // Check labeled parts: "a. -3 b. -2"
        if let Some(caps) = self.labeled_parts.captures(text) {
            let val1 = caps.get(2).map(|m| m.as_str().trim().to_string());
            let val2 = caps.get(4).map(|m| m.as_str().trim().to_string());

            if let (Some(v1), Some(v2)) = (val1, val2) {
                if !v1.is_empty() && !v2.is_empty() {
                    result.answer_type = Some(AnswerType::MultiPart);
                    result.multiple_answers = Some(vec![v1, v2]);
                    result.answer = Some(text.to_string());
                    return result;
                }
            }
        }

        // Multiple choice: single letter A-D
        if self.single_letter.is_match(text) {
            result.answer_type = Some(AnswerType::MultipleChoice);
            result.choice_letter = Some(text.to_uppercase());
            result.answer = Some(text.to_uppercase());
            return result;
        }

        // Multiple choice with parentheses: (A), (B), etc.
        if let Some(caps) = self.paren_letter.captures(text) {
            let letter = caps.get(1).unwrap().as_str().to_uppercase();
            result.answer_type = Some(AnswerType::MultipleChoice);
            result.choice_letter = Some(letter.clone());
            result.answer = Some(letter);
            return result;
        }

        // Numeric: integers, decimals, scientific notation
        if self.numeric.is_match(text) {
            result.answer_type = Some(AnswerType::Numeric);
            result.answer = Some(text.to_string());
            return result;
        }

        // LaTeX fraction: \frac{num}{denom}
        if let Some(caps) = self.latex_fraction.captures(text) {
            result.answer_type = Some(AnswerType::Fraction);
            result.numerator = Some(caps.get(1).unwrap().as_str().to_string());
            result.denominator = Some(caps.get(2).unwrap().as_str().to_string());
            result.answer = Some(text.to_string());
            return result;
        }

        // Simple fraction: num/denom
        if let Some(caps) = self.simple_fraction.captures(text) {
            result.answer_type = Some(AnswerType::Fraction);
            result.numerator = Some(caps.get(1).unwrap().as_str().to_string());
            result.denominator = Some(caps.get(2).unwrap().as_str().to_string());
            result.answer = Some(text.to_string());
            return result;
        }

        // Default: equation/expression
        result.answer_type = Some(AnswerType::Equation);
        result.answer = Some(text.to_string());
        result
    }
}

impl Default for AnswerParser {
    fn default() -> Self {
        Self::new()
    }
}

// =============================================================================
// LaTeX Utilities
// =============================================================================

/// Clean and normalize LaTeX input
pub fn clean_latex(input: &str) -> String {
    let mut cleaned = input.trim().to_string();

    // Strip markdown code blocks
    if cleaned.starts_with("```latex") {
        cleaned = cleaned.trim_start_matches("```latex").to_string();
    }
    if cleaned.starts_with("```") {
        cleaned = cleaned.trim_start_matches("```").to_string();
    }
    if cleaned.ends_with("```") {
        cleaned = cleaned.trim_end_matches("```").to_string();
    }

    cleaned.trim().to_string()
}

/// Validate LaTeX bracket matching
pub fn validate_brackets(latex: &str) -> bool {
    let mut brace_count: i32 = 0;
    let mut paren_count: i32 = 0;
    let mut bracket_count: i32 = 0;

    for c in latex.chars() {
        match c {
            '{' => brace_count += 1,
            '}' => brace_count -= 1,
            '(' => paren_count += 1,
            ')' => paren_count -= 1,
            '[' => bracket_count += 1,
            ']' => bracket_count -= 1,
            _ => {}
        }

        // Early exit on negative counts (closing before opening)
        if brace_count < 0 || paren_count < 0 || bracket_count < 0 {
            return false;
        }
    }

    brace_count == 0 && paren_count == 0 && bracket_count == 0
}

// =============================================================================
// WASM Bindings
// =============================================================================

/// Global parser instance for WASM (lazy initialization)
thread_local! {
    static PARSER: AnswerParser = AnswerParser::new();
}

/// Parse an AI response and return JSON result (WASM binding)
#[wasm_bindgen]
pub fn parse_ai_response(response_text: &str) -> JsValue {
    PARSER.with(|parser| {
        let result = parser.parse(response_text);
        serde_wasm_bindgen::to_value(&result).unwrap_or_else(|e| {
            web_sys::console::error_1(&format!("Serialization error: {}", e).into());
            JsValue::NULL
        })
    })
}

/// Clean LaTeX input (WASM binding)
#[wasm_bindgen]
pub fn clean_latex_response(input: &str) -> String {
    clean_latex(input)
}

/// Validate LaTeX brackets (WASM binding)
#[wasm_bindgen]
pub fn validate_latex_brackets(latex: &str) -> bool {
    validate_brackets(latex)
}

// =============================================================================
// Tests
// =============================================================================

#[cfg(test)]
mod tests {
    use super::*;

    fn parser() -> AnswerParser {
        AnswerParser::new()
    }

    // =========================================================================
    // Empty/Invalid Input Tests
    // =========================================================================

    #[test]
    fn test_empty_input() {
        let result = parser().parse("");
        assert!(result.answer_type.is_none());
        assert!(result.answer.is_none());
    }

    #[test]
    fn test_whitespace_only() {
        let result = parser().parse("   ");
        assert!(result.answer_type.is_none());
    }

    // =========================================================================
    // Multiple Choice Tests
    // =========================================================================

    #[test]
    fn test_single_letter_uppercase() {
        let result = parser().parse("A");
        assert_eq!(result.answer_type, Some(AnswerType::MultipleChoice));
        assert_eq!(result.choice_letter, Some("A".to_string()));
        assert_eq!(result.answer, Some("A".to_string()));
    }

    #[test]
    fn test_single_letter_lowercase() {
        let result = parser().parse("b");
        assert_eq!(result.answer_type, Some(AnswerType::MultipleChoice));
        assert_eq!(result.choice_letter, Some("B".to_string()));
        assert_eq!(result.answer, Some("B".to_string()));
    }

    #[test]
    fn test_single_letter_all_options() {
        for letter in ["A", "B", "C", "D", "a", "b", "c", "d"] {
            let result = parser().parse(letter);
            assert_eq!(result.answer_type, Some(AnswerType::MultipleChoice));
            assert_eq!(result.choice_letter, Some(letter.to_uppercase()));
        }
    }

    #[test]
    fn test_parenthesized_letter() {
        let result = parser().parse("(A)");
        assert_eq!(result.answer_type, Some(AnswerType::MultipleChoice));
        assert_eq!(result.choice_letter, Some("A".to_string()));
        assert_eq!(result.answer, Some("A".to_string()));
    }

    #[test]
    fn test_parenthesized_letter_lowercase() {
        let result = parser().parse("(c)");
        assert_eq!(result.answer_type, Some(AnswerType::MultipleChoice));
        assert_eq!(result.choice_letter, Some("C".to_string()));
    }

    // =========================================================================
    // Numeric Tests
    // =========================================================================

    #[test]
    fn test_positive_integer() {
        let result = parser().parse("42");
        assert_eq!(result.answer_type, Some(AnswerType::Numeric));
        assert_eq!(result.answer, Some("42".to_string()));
    }

    #[test]
    fn test_negative_integer() {
        let result = parser().parse("-17");
        assert_eq!(result.answer_type, Some(AnswerType::Numeric));
        assert_eq!(result.answer, Some("-17".to_string()));
    }

    #[test]
    fn test_decimal() {
        let result = parser().parse("3.14159");
        assert_eq!(result.answer_type, Some(AnswerType::Numeric));
        assert_eq!(result.answer, Some("3.14159".to_string()));
    }

    #[test]
    fn test_negative_decimal() {
        let result = parser().parse("-0.5");
        assert_eq!(result.answer_type, Some(AnswerType::Numeric));
        assert_eq!(result.answer, Some("-0.5".to_string()));
    }

    #[test]
    fn test_scientific_notation() {
        let result = parser().parse("1.5e10");
        assert_eq!(result.answer_type, Some(AnswerType::Numeric));
        assert_eq!(result.answer, Some("1.5e10".to_string()));
    }

    #[test]
    fn test_scientific_notation_negative_exponent() {
        let result = parser().parse("2.5E-3");
        assert_eq!(result.answer_type, Some(AnswerType::Numeric));
        assert_eq!(result.answer, Some("2.5E-3".to_string()));
    }

    // =========================================================================
    // Fraction Tests
    // =========================================================================

    #[test]
    fn test_latex_fraction() {
        let result = parser().parse(r"\frac{3}{4}");
        assert_eq!(result.answer_type, Some(AnswerType::Fraction));
        assert_eq!(result.numerator, Some("3".to_string()));
        assert_eq!(result.denominator, Some("4".to_string()));
    }

    #[test]
    fn test_latex_fraction_with_expressions() {
        let result = parser().parse(r"\frac{x+1}{2y}");
        assert_eq!(result.answer_type, Some(AnswerType::Fraction));
        assert_eq!(result.numerator, Some("x+1".to_string()));
        assert_eq!(result.denominator, Some("2y".to_string()));
    }

    #[test]
    fn test_simple_fraction() {
        let result = parser().parse("3/4");
        assert_eq!(result.answer_type, Some(AnswerType::Fraction));
        assert_eq!(result.numerator, Some("3".to_string()));
        assert_eq!(result.denominator, Some("4".to_string()));
    }

    #[test]
    fn test_negative_simple_fraction() {
        let result = parser().parse("-5/7");
        assert_eq!(result.answer_type, Some(AnswerType::Fraction));
        assert_eq!(result.numerator, Some("-5".to_string()));
        assert_eq!(result.denominator, Some("7".to_string()));
    }

    // =========================================================================
    // Multi-Part Tests
    // =========================================================================

    #[test]
    fn test_newline_separated() {
        let result = parser().parse("0\n0\n0");
        assert_eq!(result.answer_type, Some(AnswerType::MultiPart));
        assert_eq!(result.multiple_answers, Some(vec!["0".to_string(), "0".to_string(), "0".to_string()]));
    }

    #[test]
    fn test_newline_separated_two_parts() {
        let result = parser().parse("-3\n-2");
        assert_eq!(result.answer_type, Some(AnswerType::MultiPart));
        assert_eq!(result.multiple_answers, Some(vec!["-3".to_string(), "-2".to_string()]));
    }

    #[test]
    fn test_space_separated_numbers() {
        let result = parser().parse("-3 -2");
        assert_eq!(result.answer_type, Some(AnswerType::MultiPart));
        assert_eq!(result.multiple_answers, Some(vec!["-3".to_string(), "-2".to_string()]));
    }

    #[test]
    fn test_space_separated_decimals() {
        let result = parser().parse("1.5 2.5");
        assert_eq!(result.answer_type, Some(AnswerType::MultiPart));
        assert_eq!(result.multiple_answers, Some(vec!["1.5".to_string(), "2.5".to_string()]));
    }

    #[test]
    fn test_comma_separated() {
        let result = parser().parse("-3, -2");
        assert_eq!(result.answer_type, Some(AnswerType::MultiPart));
        assert_eq!(result.multiple_answers, Some(vec!["-3".to_string(), "-2".to_string()]));
    }

    #[test]
    fn test_semicolon_separated() {
        let result = parser().parse("-3; -2");
        assert_eq!(result.answer_type, Some(AnswerType::MultiPart));
        assert_eq!(result.multiple_answers, Some(vec!["-3".to_string(), "-2".to_string()]));
    }

    #[test]
    fn test_labeled_parts() {
        let result = parser().parse("a. -3 b. -2");
        assert_eq!(result.answer_type, Some(AnswerType::MultiPart));
        assert_eq!(result.multiple_answers, Some(vec!["-3".to_string(), "-2".to_string()]));
    }

    // =========================================================================
    // Equation Tests
    // =========================================================================

    #[test]
    fn test_equation_simple() {
        let result = parser().parse("x + 2");
        assert_eq!(result.answer_type, Some(AnswerType::Equation));
        assert_eq!(result.answer, Some("x + 2".to_string()));
    }

    #[test]
    fn test_equation_latex() {
        let result = parser().parse(r"x^2 + 2x + 1");
        assert_eq!(result.answer_type, Some(AnswerType::Equation));
        assert_eq!(result.answer, Some("x^2 + 2x + 1".to_string()));
    }

    #[test]
    fn test_equation_with_integral() {
        let result = parser().parse(r"\int x dx = \frac{x^2}{2} + C");
        assert_eq!(result.answer_type, Some(AnswerType::Equation));
    }

    // =========================================================================
    // LaTeX Cleaning Tests
    // =========================================================================

    #[test]
    fn test_clean_latex_code_block() {
        let cleaned = clean_latex("```latex\nx^2\n```");
        assert_eq!(cleaned, "x^2");
    }

    #[test]
    fn test_clean_latex_generic_block() {
        let cleaned = clean_latex("```\nx^2\n```");
        assert_eq!(cleaned, "x^2");
    }

    #[test]
    fn test_clean_latex_whitespace() {
        let cleaned = clean_latex("  x^2  ");
        assert_eq!(cleaned, "x^2");
    }

    // =========================================================================
    // Bracket Validation Tests
    // =========================================================================

    #[test]
    fn test_validate_brackets_balanced() {
        assert!(validate_brackets(r"\frac{x}{y}"));
        assert!(validate_brackets(r"(x + y)"));
        assert!(validate_brackets(r"[a, b]"));
        assert!(validate_brackets(r"{([])}"));
    }

    #[test]
    fn test_validate_brackets_unbalanced() {
        assert!(!validate_brackets(r"{x"));
        assert!(!validate_brackets(r"(x"));
        assert!(!validate_brackets(r"[x"));
        assert!(!validate_brackets(r"}x"));
        assert!(!validate_brackets(r")x"));
        assert!(!validate_brackets(r"]x"));
    }

    #[test]
    fn test_validate_brackets_wrong_order() {
        assert!(!validate_brackets(r"}{"));
        assert!(!validate_brackets(r")("));
        assert!(!validate_brackets(r"]["));
    }

    #[test]
    fn test_validate_brackets_complex() {
        assert!(validate_brackets(r"\frac{(x+1)}{[y-2]}"));
        assert!(!validate_brackets(r"\frac{(x+1}{[y-2]}"));
    }
}
