/**
 * Appendix generators for EPUB build
 *
 * Generates markdown appendices for date-sorted lists, create-sorted lists,
 * figures, and duplicated stories. Matches the format from the old bash scripts.
 *
 * @module
 */

import { basename } from "@std/path";
import type { StoryMetadata } from "../types/config.ts";

/**
 * Story entry with metadata and file info
 */
export interface StoryEntry {
  /** Story markdown file path */
  storyPath: string;
  /** Story metadata */
  metadata: StoryMetadata;
  /** Story title from markdown */
  title: string;
  /** Author directory name */
  author: string;
  /** Story filename without extension */
  name: string;
  /** File modification time */
  mtime: Date;
}

/**
 * Extract title from markdown content
 *
 * Looks for first # or ## heading
 *
 * @param content - Markdown content
 * @returns Title text or empty string
 */
export function extractTitle(content: string): string {
  // Look for level 1 heading first
  const h1Match = content.match(/^#\s+(.+?)(?:\s*\{[^}]+\})?$/m);
  if (h1Match) {
    return h1Match[1].trim();
  }

  // Fall back to level 2 heading
  const h2Match = content.match(/^##\s+(.+?)(?:\s*\{[^}]+\})?$/m);
  if (h2Match) {
    return h2Match[1].trim();
  }

  return "";
}

/**
 * Generate anchor ID for a story
 *
 * Format: #author-name (matches old script format)
 *
 * @param author - Author directory name
 * @param name - Story filename without extension
 * @returns Anchor ID
 */
export function generateAnchorId(author: string, name: string): string {
  return `${author}-${name}`;
}

/**
 * Generate "Stories by Date" appendix
 *
 * Lists all stories sorted by modification date (newest first).
 * Matches format from assemble_datesort_list() in old scripts.
 *
 * @param stories - Array of story entries
 * @returns Markdown content for date-sorted appendix
 */
export function generateDateSortAppendix(stories: StoryEntry[]): string {
  const lines: string[] = [];

  // Add title
  lines.push("# Stories by Date {epub:type=appendix}");
  lines.push("");

  // Sort by modification time (newest first)
  const sorted = [...stories].sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

  // Add each story
  for (const story of sorted) {
    const date = story.mtime.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const anchor = generateAnchorId(story.author, story.name);
    lines.push(` * [${story.title} (${date})](#${anchor})`);
  }

  lines.push("");
  return lines.join("\n");
}

/**
 * Generate "Stories by Date Written" appendix
 *
 * Lists all stories sorted by publication date.
 * Matches format from assemble_createsort_list() in old scripts.
 * Only includes stories with publicationDate set.
 *
 * @param stories - Array of story entries
 * @returns Markdown content for create-sorted appendix or empty string
 */
export function generateCreateSortAppendix(stories: StoryEntry[]): string {
  // Filter to stories with publication date
  const storiesWithDate = stories.filter((s) => s.metadata.publicationDate);

  if (storiesWithDate.length === 0) {
    return "";
  }

  const lines: string[] = [];

  // Add title
  lines.push("# Stories by Date Written {epub:type=appendix}");
  lines.push("");

  // Sort by publication date (oldest first)
  const sorted = [...storiesWithDate].sort((a, b) => {
    const dateA = a.metadata.publicationDate || "";
    const dateB = b.metadata.publicationDate || "";
    return dateA.localeCompare(dateB);
  });

  // Add each story
  for (const story of sorted) {
    if (!story.metadata.publicationDate) continue;

    // Parse YYYY-MM-DD and format as "Month Day, Year"
    const dateParts = story.metadata.publicationDate.split("-");
    const year = dateParts[0];
    const month = dateParts[1] || "01";
    const day = dateParts[2] || "01";
    const date = new Date(`${year}-${month}-${day}`);
    const formatted = date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    const anchor = generateAnchorId(story.author, story.name);
    lines.push(` * [${story.title} (${formatted})](#${anchor})`);
  }

  lines.push("");
  return lines.join("\n");
}

/**
 * Generate "Illustrations" appendix
 *
 * Lists all stories that contain images (excluding cover images).
 * Matches format from assemble_figures_list() in old scripts.
 *
 * @param stories - Array of story entries
 * @returns Markdown content for figures appendix
 */
export async function generateFiguresAppendix(stories: StoryEntry[]): Promise<string> {
  const lines: string[] = [];

  // Add title
  lines.push("# Illustrations {epub:type=preface}");
  lines.push("");

  // Check each story for images
  for (const story of stories) {
    // Skip header files
    if (story.name === "a1_header") continue;

    // Read story content to check for images
    const content = await Deno.readTextFile(story.storyPath);

    // Look for image markdown: ![...](...) but exclude cover images
    // Cover images are typically named the same as the story (story.jpg, story.png)
    const imageRegex = /!\[[^\]]*\]\(([^)]+)\)/g;
    let hasNonCoverImage = false;

    for (const match of content.matchAll(imageRegex)) {
      const imagePath = match[1];
      const imageName = basename(imagePath);
      const storyName = story.name;

      // Check if this is NOT a cover image
      if (!imageName.startsWith(storyName + ".")) {
        hasNonCoverImage = true;
        break;
      }
    }

    if (hasNonCoverImage) {
      const anchor = generateAnchorId(story.author, story.name);
      lines.push(` * [${story.title}](#${anchor})`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

/**
 * Generate "Duplicated Stories" appendix
 *
 * Lists all stories that have duplicated sections.
 * Matches format from assemble_duplicates_list() in old scripts.
 * Detects stories with "duplicated story" text (our bookmark markers).
 *
 * @param stories - Array of story entries
 * @returns Markdown content for duplicates appendix
 */
export async function generateDuplicatesAppendix(stories: StoryEntry[]): Promise<string> {
  const lines: string[] = [];

  // Add title
  lines.push("# Duplicated Stories {epub:type=appendix}");
  lines.push("");

  // Check each story for duplication markers
  for (const story of stories) {
    // Read story content to check for "duplicated story" text
    const content = await Deno.readTextFile(story.storyPath);

    // Look for "duplicated story" text (case-insensitive)
    if (content.toLowerCase().includes("duplicated story")) {
      const anchor = generateAnchorId(story.author, story.name);
      lines.push(` * [${story.title}](#${anchor})`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

/**
 * Generate all enabled appendices
 *
 * @param stories - Array of story entries
 * @param options - Which appendices to generate (all true by default)
 * @returns Object with appendix markdown content
 */
export async function generateAppendices(
  stories: StoryEntry[],
  options: {
    dateSort?: boolean;
    createSort?: boolean;
    figures?: boolean;
    duplicates?: boolean;
  } = {},
): Promise<{
  dateSort: string;
  createSort: string;
  figures: string;
  duplicates: string;
}> {
  // Default all to true
  const {
    dateSort = true,
    createSort = true,
    figures = true,
    duplicates = true,
  } = options;

  return {
    dateSort: dateSort ? generateDateSortAppendix(stories) : "",
    createSort: createSort ? generateCreateSortAppendix(stories) : "",
    figures: figures ? await generateFiguresAppendix(stories) : "",
    duplicates: duplicates ? await generateDuplicatesAppendix(stories) : "",
  };
}
