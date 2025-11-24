/**
 * Markdown manipulation utilities
 *
 * Functions for inserting bookmarks and finding text in markdown.
 *
 * @module
 */

/**
 * Find line number for a given text in markdown
 *
 * @param markdown - Markdown content
 * @param searchText - Text to find (opening line)
 * @returns Line number (0-indexed) or -1 if not found
 */
export function findLineNumber(markdown: string, searchText: string): number {
  const lines = markdown.split("\n");
  return lines.findIndex((line) => line.trim() === searchText.trim());
}

/**
 * Insert bookmark anchor before a line
 *
 * Creates a level-6 markdown header with bidirectional bookmark links.
 *
 * @param markdown - Original markdown content
 * @param lineNumber - Line number to insert before (0-indexed)
 * @param linkText - Text for the link (default: "duplicated story")
 * @param targetId - ID of the bookmark to link to
 * @param anchorId - ID of this bookmark
 * @returns Modified markdown
 *
 * @example
 * ```typescript
 * const modified = insertBookmarkBefore(
 *   markdown,
 *   42,
 *   "duplicated story",
 *   "story1_story2_match_001",
 *   "story2_story1_match_001"
 * );
 * ```
 */
export function insertBookmarkBefore(
  markdown: string,
  lineNumber: number,
  linkText: string,
  targetId: string,
  anchorId: string,
): string {
  const lines = markdown.split("\n");

  if (lineNumber < 0 || lineNumber >= lines.length) {
    throw new Error(`Invalid line number: ${lineNumber}`);
  }

  // Create bookmark: ###### [text](#target){#anchor}
  const bookmark = `###### [${linkText}](#${targetId}){#${anchorId}}`;

  // Insert before the specified line
  lines.splice(lineNumber, 0, bookmark, "");

  return lines.join("\n");
}

/**
 * Check if bookmark already exists at a line
 *
 * @param markdown - Markdown content
 * @param lineNumber - Line number to check (0-indexed)
 * @param anchorId - Anchor ID to look for
 * @returns true if bookmark exists
 */
export function hasBookmarkAt(
  markdown: string,
  lineNumber: number,
  anchorId: string,
): boolean {
  const lines = markdown.split("\n");

  if (lineNumber < 0 || lineNumber >= lines.length) {
    return false;
  }

  // Check if line before has the bookmark
  if (lineNumber > 0) {
    const prevLine = lines[lineNumber - 1];
    return prevLine.includes(`{#${anchorId}}`);
  }

  return false;
}

/**
 * Remove bookmark at a line
 *
 * @param markdown - Markdown content
 * @param anchorId - Anchor ID to remove
 * @returns Modified markdown
 */
export function removeBookmark(markdown: string, anchorId: string): string {
  const lines = markdown.split("\n");
  const filtered = lines.filter((line) => !line.includes(`{#${anchorId}}`));
  return filtered.join("\n");
}

/**
 * Extract all bookmark IDs from markdown
 *
 * @param markdown - Markdown content
 * @returns Array of anchor IDs found
 */
export function extractBookmarkIds(markdown: string): string[] {
  const regex = /\{#([^}]+)\}/g;
  const ids: string[] = [];
  let match;

  while ((match = regex.exec(markdown)) !== null) {
    ids.push(match[1]);
  }

  return ids;
}
