/**
 * Section processor for HimerosPress
 *
 * Adds section markers (************) between text markers.
 * Creates visual section breaks in the text.
 *
 * @module
 */

import type { SectionBlock } from "../types/mod.ts";
import * as logger from "../utils/logger.ts";

/**
 * Section operation result
 */
export interface SectionResult {
  /** Number of sections added */
  count: number;
  /** Whether text was modified */
  modified: boolean;
}

/**
 * Default section marker
 */
export const DEFAULT_SECTION_MARKER = "************";

/**
 * Apply a single section operation
 *
 * Finds text matching [first] followed by [next] (with any text between),
 * and adds a section marker between them.
 *
 * @param text - Text to process
 * @param first - First marker text
 * @param next - Next marker text
 * @param marker - Section marker to insert (default: ************)
 * @returns Modified text and section count
 *
 * @example
 * ```typescript
 * const text = "Chapter 1\nText here\nChapter 2";
 * const result = applySection(text, "Chapter 1", "Chapter 2");
 * // Inserts ************ between chapters
 * ```
 */
export function applySection(
  text: string,
  first: string,
  next: string,
  marker: string = DEFAULT_SECTION_MARKER,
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
    // Trim whitespace and add section marker between content
    const trimmed = p2.trim();
    return `${p1}${trimmed ? "\n\n" + trimmed + "\n\n" : "\n\n"}${marker}\n\n${p3}`;
  });

  return { text: result, count };
}

/**
 * Apply multiple section operations
 *
 * Applies sections in order, each operating on the result of the previous.
 *
 * @param text - Text to process
 * @param sections - Array of section blocks
 * @param marker - Section marker to use
 * @param verbose - Log each section operation
 * @returns Modified text and total section count
 *
 * @example
 * ```typescript
 * const result = applySections("Part 1\nText\nPart 2", [
 *   ["Part 1", "Part 2"]
 * ]);
 * ```
 */
export function applySections(
  text: string,
  sections: SectionBlock[],
  marker: string = DEFAULT_SECTION_MARKER,
  verbose = false,
): { text: string; result: SectionResult } {
  let current = text;
  let totalCount = 0;

  for (const [first, next] of sections) {
    const { text: after, count } = applySection(current, first, next, marker);

    totalCount += count;

    if (verbose && count > 0) {
      logger.step(`Applied section: "${first}" → "${next}" (${count} times)`);
    } else if (verbose) {
      logger.debug(`Section had no matches: "${first}" → "${next}"`);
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
