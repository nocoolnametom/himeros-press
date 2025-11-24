/**
 * Break processor for HimerosPress
 *
 * Adds line breaks (paragraph breaks) between text markers.
 * Inserts \n\n between first and next markers.
 *
 * @module
 */

import type { SectionBlock } from "../types/mod.ts";
import * as logger from "../utils/logger.ts";

/**
 * Break operation result
 */
export interface BreakResult {
  /** Number of breaks added */
  count: number;
  /** Whether text was modified */
  modified: boolean;
}

/**
 * Apply a single break operation
 *
 * Finds text matching [first] followed by [next] (with any text between),
 * and ensures there are exactly two newlines between them (paragraph break).
 *
 * @param text - Text to process
 * @param first - First marker text
 * @param next - Next marker text
 * @returns Modified text and break count
 *
 * @example
 * ```typescript
 * const text = "Hello world";
 * const result = applyBreak(text, "Hello", "world");
 * // Returns: { text: "Hello\n\nworld", count: 1 }
 * ```
 */
export function applyBreak(
  text: string,
  first: string,
  next: string,
): { text: string; count: number } {
  let count = 0;
  let result = text;

  // Escape special regex characters in the markers
  const escapeRegex = (str: string) =>
    str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const firstEscaped = escapeRegex(first);
  const nextEscaped = escapeRegex(next);

  // Match first marker, any content/whitespace, then next marker
  const pattern = new RegExp(
    `(${firstEscaped})([\\s\\S]*?)(${nextEscaped})`,
    "g",
  );

  result = result.replace(pattern, (_match, p1, p2, p3) => {
    count++;
    // Trim whitespace between markers and add exactly two newlines
    const trimmed = p2.trim();
    return `${p1}${trimmed ? "\n\n" + trimmed + "\n\n" : "\n\n"}${p3}`;
  });

  return { text: result, count };
}

/**
 * Apply multiple break operations
 *
 * Applies breaks in order, each operating on the result of the previous.
 *
 * @param text - Text to process
 * @param breaks - Array of break blocks (same format as sections)
 * @param verbose - Log each break operation
 * @returns Modified text and total break count
 *
 * @example
 * ```typescript
 * const result = applyBreaks("Hello worldFoo bar", [
 *   ["Hello", "world"],
 *   ["Foo", "bar"]
 * ]);
 * ```
 */
export function applyBreaks(
  text: string,
  breaks: SectionBlock[],
  verbose = false,
): { text: string; result: BreakResult } {
  let current = text;
  let totalCount = 0;

  for (const [first, next] of breaks) {
    const { text: after, count } = applyBreak(current, first, next);

    totalCount += count;

    if (verbose && count > 0) {
      logger.step(`Applied break: "${first}" → "${next}" (${count} times)`);
    } else if (verbose) {
      logger.debug(`Break had no matches: "${first}" → "${next}"`);
    }

    current = after;
  }

  return {
    text: current,
    result: {
      count: totalCount,
      modified: totalCount > 0,
    },
  };
}
