/**
 * Image processor for HimerosPress
 *
 * Inserts image references into story text at specified locations.
 * Images are inserted between text markers.
 *
 * @module
 */

import type { ImageBlock } from "../types/mod.ts";
import * as logger from "../utils/logger.ts";

/**
 * Image operation result
 */
export interface ImageResult {
  /** Number of image blocks inserted */
  count: number;
  /** Total number of images inserted */
  totalImages: number;
  /** Whether text was modified */
  modified: boolean;
}

/**
 * Format image reference for markdown
 *
 * @param filename - Image filename
 * @param altText - Alt text for image (optional)
 * @returns Markdown image reference
 *
 * @example
 * ```typescript
 * const ref = formatImageReference("image.jpg", "Description");
 * // Returns: "![Description](image.jpg)"
 * ```
 */
export function formatImageReference(
  filename: string,
  altText?: string,
): string {
  const alt = altText || filename.replace(/\.[^.]+$/, ""); // Remove extension for alt
  return `![${alt}](${filename})`;
}

/**
 * Apply a single image block operation
 *
 * Finds text matching [first] followed by [next] (with any text between),
 * and inserts image references between them.
 *
 * @param text - Text to process
 * @param first - First marker text
 * @param next - Next marker text
 * @param images - Array of image filenames to insert
 * @returns Modified text and insertion count
 *
 * @example
 * ```typescript
 * const text = "Chapter 1\nContent\nChapter 2";
 * const result = applyImageBlock(text, "Chapter 1", "Chapter 2", ["img1.jpg"]);
 * ```
 */
export function applyImageBlock(
  text: string,
  first: string,
  next: string,
  images: string[],
): { text: string; count: number } {
  let count = 0;
  let result = text;

  if (images.length === 0) {
    return { text, count: 0 };
  }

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

    // Format all image references
    const imageRefs = images.map((img) => formatImageReference(img)).join("\n\n");

    // Trim whitespace and add images between content
    const trimmed = p2.trim();
    return `${p1}${trimmed ? "\n\n" + trimmed + "\n\n" : "\n\n"}${imageRefs}\n\n${p3}`;
  });

  return { text: result, count };
}

/**
 * Apply multiple image block operations
 *
 * Applies image blocks in order, each operating on the result of the previous.
 *
 * @param text - Text to process
 * @param imageBlocks - Array of image blocks
 * @param verbose - Log each image operation
 * @returns Modified text and image insertion stats
 *
 * @example
 * ```typescript
 * const result = applyImages("Part 1\nText\nPart 2", [
 *   { first: "Part 1", next: "Part 2", images: ["img1.jpg", "img2.jpg"] }
 * ]);
 * ```
 */
export function applyImages(
  text: string,
  imageBlocks: ImageBlock[],
  verbose = false,
): { text: string; result: ImageResult } {
  let current = text;
  let totalCount = 0;
  let totalImages = 0;

  for (const block of imageBlocks) {
    const { first, next, images } = block;

    // Skip if missing required fields
    if (!first || !next) {
      logger.warn("Image block missing 'first' or 'next' field, skipping");
      continue;
    }

    const imageList = (images || []).map((img) =>
      typeof img === "string" ? img : img.src
    );
    const { text: after, count } = applyImageBlock(current, first, next, imageList);

    totalCount += count;
    totalImages += count * imageList.length;

    if (verbose && count > 0) {
      logger.step(
        `Inserted images: "${first}" → "${next}" (${imageList.length} images, ${count} times)`,
      );
    } else if (verbose) {
      logger.debug(`Image block had no matches: "${first}" → "${next}"`);
    }

    current = after;
  }

  return {
    text: current,
    result: {
      count: totalCount,
      totalImages,
      modified: totalCount > 0,
    },
  };
}
