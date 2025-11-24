/**
 * Story processing utilities for EPUB build
 *
 * Handles adding IDs to story titles, updating image references,
 * and other transformations needed for EPUB generation.
 *
 * @module
 */

import { join } from "@std/path";

/**
 * Add anchor ID to story title if not present
 *
 * Adds {#author-filename} to the main story heading.
 * Matches format from story_set_chapter_ids() in old scripts.
 *
 * @param content - Story markdown content
 * @param author - Author directory name
 * @param filename - Story filename without extension
 * @returns Modified markdown content
 */
export function addStoryId(
  content: string,
  author: string,
  filename: string,
): string {
  const anchorId = `${author}-${filename}`;

  // Replace first # heading, adding ID if not present
  // Pattern: # Title or # Title {#existing-id}
  const headingRegex = /^#\s+(.+?)(\s*\{[^}]+\})?$/m;

  return content.replace(headingRegex, (match, title, existingId) => {
    // If ID already exists, keep it
    if (existingId) {
      // Check if it's the correct ID
      if (existingId.includes(`#${anchorId}`)) {
        return match;
      }
      // Keep existing ID but log warning?
      return match;
    }

    // Add new ID
    return `# ${title} {#${anchorId}}`;
  });
}

/**
 * Update image references to use absolute paths
 *
 * Changes relative image paths to absolute paths based on the story's location.
 * Matches logic from story_update_image_references() in old scripts.
 *
 * @param content - Story markdown content
 * @param authorDir - Author directory name
 * @param chaptersPath - Base chapters path
 * @returns Modified markdown content
 */
export function updateImageReferences(
  content: string,
  authorDir: string,
  chaptersPath: string,
): string {
  const fullPath = join(chaptersPath, authorDir);

  // Replace all image references: ![alt](path) -> ![alt](fullPath/path)
  // But skip if already absolute (starts with / or http)
  const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;

  return content.replace(imageRegex, (match, alt, path) => {
    // Skip if already absolute
    if (path.startsWith("/") || path.startsWith("http")) {
      return match;
    }

    // Make path absolute
    return `![${alt}](${fullPath}/${path})`;
  });
}

/**
 * Prepend author name to story title
 *
 * For multi-author collections, adds "Author: " before the title.
 * Matches logic from story_preprend_author() in old scripts.
 *
 * @param content - Story markdown content
 * @returns Modified markdown content with author prefix
 */
export function prependAuthorToTitle(content: string): string {
  // Extract author from "*by Author*" or "_by Author_" line
  const authorRegex = /^[*_]by\s+(.+?)[*_]$/m;
  const authorMatch = content.match(authorRegex);

  if (!authorMatch) {
    return content;
  }

  // Get first author name (before comma if multiple)
  const authorName = authorMatch[1].split(",")[0].trim();

  // Prepend author to title
  const headingRegex = /^#\s+(.+)$/m;
  return content.replace(headingRegex, `# ${authorName}: $1`);
}

/**
 * Insert long summary/description after author line
 *
 * Adds a div with .longSummary class containing the story description.
 * Matches logic from story_prepend_long_description() in old scripts.
 *
 * @param content - Story markdown content
 * @param longSummary - Story summary/description
 * @returns Modified markdown content
 */
export function insertLongSummary(content: string, longSummary: string): string {
  // Skip if summary is empty
  if (!longSummary || !longSummary.trim()) {
    return content;
  }

  // Create summary block
  const summaryBlock = `
::::: {.longSummary}
${longSummary}
:::::`;

  // Insert after author line (case-insensitive)
  const authorRegex = /^[*_]+by\s+.+[*_]+$/im;
  return content.replace(authorRegex, (match) => `${match}${summaryBlock}`);
}

/**
 * Insert title image after author line
 *
 * Adds the story's title/cover image if specified.
 * Matches logic from story_insert_title_images() in old scripts.
 *
 * @param content - Story markdown content
 * @param titleImage - Title image filename
 * @returns Modified markdown content
 */
export function insertTitleImage(content: string, titleImage: string): string {
  // Skip if no title image
  if (!titleImage || !titleImage.trim()) {
    return content;
  }

  // Check if image already exists in content
  if (content.includes(`](${titleImage})`)) {
    return content;
  }

  // Create image block with separator
  const imageBlock = `

![](${titleImage})

************
`;

  // Insert after author line (case-insensitive)
  const authorRegex = /^[*_]+by\s+.+[*_]+$/im;
  return content.replace(authorRegex, (match) => `${match}${imageBlock}`);
}

/**
 * Process story for EPUB build
 *
 * Applies all necessary transformations to prepare story for EPUB:
 * - Adds story ID
 * - Updates image references
 * - Optionally prepends author name (for multi-author volumes)
 * - Optionally inserts long summary
 * - Optionally inserts title image
 *
 * @param content - Original story markdown content
 * @param options - Processing options
 * @returns Processed markdown content
 */
export function processStoryForBuild(
  content: string,
  options: {
    author: string;
    filename: string;
    chaptersPath: string;
    prependAuthor?: boolean;
    longSummary?: string;
    titleImage?: string;
  },
): string {
  let processed = content;

  // 1. Add story ID for cross-references
  processed = addStoryId(processed, options.author, options.filename);

  // 2. Update image references to absolute paths
  processed = updateImageReferences(processed, options.author, options.chaptersPath);

  // 3. Insert long summary if provided
  if (options.longSummary) {
    processed = insertLongSummary(processed, options.longSummary);
  }

  // 4. Insert title image if provided
  if (options.titleImage) {
    processed = insertTitleImage(processed, options.titleImage);
  }

  // 5. Prepend author name if requested
  if (options.prependAuthor) {
    processed = prependAuthorToTitle(processed);
  }

  return processed;
}
