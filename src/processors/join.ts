/**
 * Join processor for HimerosPress
 *
 * Merges paragraphs by joining text between two markers with a space.
 * Removes the line break between the markers.
 *
 * @module
 */

import type { JoinBlock } from "../types/mod.ts";
import * as logger from "../utils/logger.ts";

/**
 * Join operation result
 */
export interface JoinResult {
  /** Number of joins performed */
  count: number;
  /** Whether text was modified */
  modified: boolean;
}

/**
 * Apply a single join operation
 *
 * Finds text matching [first] followed by [next] (with any text between),
 * and joins them by replacing newlines with spaces.
 *
 * @param text - Text to process
 * @param first - First marker text
 * @param next - Next marker text
 * @returns Modified text and join count
 *
 * @example
 * ```typescript
 * const text = "Hello\nworld";
 * const result = applyJoin(text, "Hello", "world");
 * // Returns: { text: "Hello world", count: 1 }
 * ```
 */
export function applyJoin(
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

  // Match first marker, any content (including newlines), then next marker
  // Replace newlines between them with spaces
  const pattern = new RegExp(
    `(${firstEscaped})([\\s\\S]*?)(${nextEscaped})`,
    "g",
  );

  result = result.replace(pattern, (_match, p1, p2, p3) => {
    count++;
    // Join the content by replacing newlines with spaces
    const joined = p2.replace(/\n+/g, " ").trim();
    return `${p1}${joined ? " " + joined + " " : " "}${p3}`;
  });

  return { text: result, count };
}

/**
 * Apply multiple join operations
 *
 * Applies joins in order, each operating on the result of the previous.
 *
 * @param text - Text to process
 * @param joins - Array of join blocks
 * @param verbose - Log each join operation
 * @returns Modified text and total join count
 *
 * @example
 * ```typescript
 * const result = applyJoins("Hello\nworld\nFoo\nbar", [
 *   ["Hello", "world"],
 *   ["Foo", "bar"]
 * ]);
 * ```
 */
export function applyJoins(
  text: string,
  joins: JoinBlock[],
  verbose = false,
): { text: string; result: JoinResult } {
  let current = text;
  let totalCount = 0;

  for (const [first, second] of joins) {
    const { text: after, count } = applyJoin(current, first, second);

    totalCount += count;

    if (verbose && count > 0) {
      logger.step(`Applied join: "${first}" → "${second}" (${count} times)`);
    } else if (verbose) {
      logger.debug(`Join had no matches: "${first}" → "${second}"`);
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
