/**
 * Regex pattern processor for HimerosPress
 *
 * Applies sed-style regex patterns to story text.
 * Supports patterns like: s/find/replace/flags
 *
 * @module
 */

import * as logger from "../utils/logger.ts";

/**
 * Parsed regex pattern
 */
export interface ParsedPattern {
  /** Original pattern string */
  original: string;
  /** Search pattern */
  search: string;
  /** Replacement string */
  replace: string;
  /** Flags (g, i, m, s) */
  flags: string;
}

/**
 * Pattern application result
 */
export interface PatternResult {
  /** Pattern that was applied */
  pattern: string;
  /** Number of matches/replacements */
  matches: number;
  /** Whether text was modified */
  modified: boolean;
}

/**
 * Parse a sed-style regex pattern
 *
 * Supports format: s<delim>search<delim>replace<delim>flags
 * where <delim> can be any character (commonly / or ~)
 * Flags: g (global), i (case-insensitive), m (multiline), s (dotall)
 *
 * @param pattern - Sed-style pattern string
 * @returns Parsed pattern components
 * @throws Error if pattern is invalid
 *
 * @example
 * ```typescript
 * const parsed = parsePattern("s/foo/bar/gi");
 * // Returns: { search: "foo", replace: "bar", flags: "gi" }
 *
 * const parsed2 = parsePattern("s~foo~bar~g");
 * // Returns: { search: "foo", replace: "bar", flags: "g" }
 * ```
 */
export function parsePattern(pattern: string): ParsedPattern {
  // Pattern format: s<delim>search<delim>replace<delim>flags
  // The delimiter can be any character (commonly / or ~)
  // Example: s/foo/bar/g or s~foo~bar~g or s|foo|bar|g

  if (pattern.length < 2 || pattern[0] !== "s") {
    throw new Error(`Invalid pattern format: ${pattern} (must start with 's/')`);
  }

  // Get the delimiter (character after 's')
  const delimiter = pattern[1];

  // Start parsing after 's' and the delimiter
  const rest = pattern.slice(2);

  // Find delimiter positions, handling escaped delimiters
  // Only the delimiter character can be escaped with backslash
  // All other backslash sequences are kept as-is
  const parts: string[] = [];
  let current = "";
  let i = 0;

  while (i < rest.length) {
    const char = rest[i];
    const nextChar = rest[i + 1];

    // Check for escaped delimiter: \<delimiter>
    if (char === "\\" && nextChar === delimiter) {
      current += "\\" + delimiter;
      i += 2; // Skip both backslash and delimiter
    } else if (char === delimiter && parts.length < 2) {
      // Unescaped delimiter - split here
      parts.push(current);
      current = "";
      i++;
    } else {
      // Regular character (including backslashes before non-delimiters)
      current += char;
      i++;
    }
  }

  // Last part is flags (after final delimiter)
  if (parts.length === 2) {
    parts.push(current);
  } else if (parts.length === 1) {
    // No flags
    parts.push(current);
    parts.push("");
  }

  if (parts.length !== 3) {
    throw new Error(
      `Invalid pattern format: ${pattern} (expected s${delimiter}search${delimiter}replace${delimiter}flags)`,
    );
  }

  const [search, replace, flags] = parts;

  // Validate flags
  const validFlags = /^[gims]*$/;
  if (!validFlags.test(flags)) {
    throw new Error(
      `Invalid flags in pattern: ${pattern} (allowed: g, i, m, s)`,
    );
  }

  return {
    original: pattern,
    search,
    replace,
    flags,
  };
}

/**
 * Apply a parsed regex pattern to text
 *
 * @param text - Text to process
 * @param parsed - Parsed pattern
 * @returns Result with modified text and match count
 *
 * @example
 * ```typescript
 * const result = applyPattern("foo bar foo", parsePattern("s/foo/baz/g"));
 * // Returns: { text: "baz bar baz", matches: 2 }
 * ```
 */
export function applyPattern(
  text: string,
  parsed: ParsedPattern,
): { text: string; matches: number } {
  try {
    // Convert flags to RegExp flags
    // sed 's' flag (dotall) -> JS 's' flag (dotAll)
    const flags = parsed.flags;

    const regex = new RegExp(parsed.search, flags);

    // Count matches
    let matches = 0;
    if (flags.includes("g")) {
      // Global: count all matches
      const matchArray = text.matchAll(regex);
      matches = Array.from(matchArray).length;
    } else {
      // Non-global: at most 1 match
      matches = regex.test(text) ? 1 : 0;
    }

    // Convert escape sequences in replacement string
    // In sed-style patterns, \n in the replacement should become actual newlines
    // But after YAML parsing, we have literal backslash-n characters
    // We need to convert these to actual newlines
    let replacementString = parsed.replace;

    // First, protect capture group references ($1, $2, etc.) from being escaped
    // by temporarily replacing them with placeholders
    const capturePlaceholders: Record<string, string> = {};
    let placeholderIndex = 0;
    replacementString = replacementString.replace(/\$(\d+)/g, (_match, num) => {
      const placeholder = `__CAPTURE_${placeholderIndex++}__`;
      capturePlaceholders[placeholder] = `$${num}`;
      return placeholder;
    });

    // Now handle escape sequences
    replacementString = replacementString
      .replace(/\\n/g, "\n")  // \n -> newline
      .replace(/\\t/g, "\t")  // \t -> tab
      .replace(/\\r/g, "\r")  // \r -> carriage return
      .replace(/\\\$/g, "$$$$"); // \$ -> $$ (JS regex replacement needs $$ for literal $)

    // Restore capture group references
    for (const [placeholder, captureRef] of Object.entries(capturePlaceholders)) {
      replacementString = replacementString.replace(placeholder, captureRef);
    }

    // Apply replacement
    const result = text.replace(regex, replacementString);

    return {
      text: result,
      matches,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Failed to apply pattern ${parsed.original}: ${message}`,
    );
  }
}

/**
 * Apply a sed-style pattern string to text
 *
 * Combines parsing and application.
 *
 * @param text - Text to process
 * @param pattern - Sed-style pattern
 * @returns Result with modified text and match count
 *
 * @example
 * ```typescript
 * const result = applyPatternString("foo bar", "s/foo/baz/g");
 * ```
 */
export function applyPatternString(
  text: string,
  pattern: string,
): { text: string; matches: number } {
  const parsed = parsePattern(pattern);
  return applyPattern(text, parsed);
}

/**
 * Apply multiple regex patterns to text
 *
 * Applies patterns in order, with one full-text pass per pattern.
 *
 * @param text - Text to process
 * @param patterns - Array of sed-style patterns
 * @param verbose - Log each pattern application
 * @returns Result with modified text and pattern results
 *
 * @example
 * ```typescript
 * const result = applyPatterns("foo bar baz", [
 *   "s/foo/qux/g",
 *   "s/bar/quux/g"
 * ]);
 * ```
 */
export function applyPatterns(
  text: string,
  patterns: string[],
  verbose = false,
): { text: string; results: PatternResult[] } {
  let current = text;
  const results: PatternResult[] = [];

  for (const pattern of patterns) {
    // Skip empty lines and comments (lines starting with ---, --, or #)
    const trimmed = pattern.trim();
    if (!trimmed || trimmed.startsWith("---") || trimmed.startsWith("--") || trimmed.startsWith("#")) {
      if (verbose && trimmed) {
        logger.debug(`Skipping comment: ${trimmed}`);
      }
      continue;
    }

    try {
      const before = current;
      const { text: after, matches } = applyPatternString(current, pattern);

      const modified = before !== after;

      results.push({
        pattern,
        matches,
        modified,
      });

      if (verbose && modified) {
        logger.step(`Applied pattern: ${pattern} (${matches} matches)`);
      } else if (verbose) {
        logger.debug(`Pattern had no matches: ${pattern}`);
      }

      current = after;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn(`Failed to apply pattern ${pattern}: ${message}`);
      results.push({
        pattern,
        matches: 0,
        modified: false,
      });
    }
  }

  return {
    text: current,
    results,
  };
}

/**
 * Validate a pattern string
 *
 * Checks if pattern can be parsed without applying it.
 *
 * @param pattern - Sed-style pattern
 * @returns Validation result
 *
 * @example
 * ```typescript
 * const result = validatePattern("s/foo/bar/g");
 * if (!result.valid) {
 *   console.error(result.error);
 * }
 * ```
 */
export function validatePattern(
  pattern: string,
): { valid: boolean; error?: string } {
  try {
    parsePattern(pattern);
    return { valid: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { valid: false, error: message };
  }
}

/**
 * Escape special regex characters in a string
 *
 * Useful for creating literal search patterns.
 *
 * @param str - String to escape
 * @returns Escaped string safe for regex
 *
 * @example
 * ```typescript
 * const escaped = escapeRegex("(hello)");
 * // Returns: "\\(hello\\)"
 * ```
 */
export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
