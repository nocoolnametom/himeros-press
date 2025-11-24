/**
 * Temporary build directory utilities
 *
 * Manages copying story files to a temporary directory for EPUB generation.
 * All modifications (IDs, image paths, etc.) happen on the temporary copies,
 * keeping the original files clean and readable.
 *
 * @module
 */

import { basename, dirname, join } from "@std/path";
import { copy, ensureDir } from "@std/fs";
import type { StoryMetadata } from "../types/config.ts";
import { processStoryForBuild } from "./story-processor.ts";
import * as logger from "../utils/logger.ts";

/**
 * Temporary build context
 */
export interface BuildContext {
  /** Temporary root directory */
  tempDir: string;
  /** Chapters directory within temp */
  chaptersDir: string;
  /** Resources directory within temp */
  resourcesDir: string;
}

/**
 * Story file paths in build context
 */
export interface BuildStory {
  /** Original story path */
  originalPath: string;
  /** Temporary story path */
  tempPath: string;
  /** Story metadata */
  metadata: StoryMetadata;
  /** Author directory name */
  author: string;
  /** Story filename without extension */
  name: string;
}

/**
 * Create temporary build directory structure
 *
 * Creates a temp directory with:
 * - chapters/ (for story files)
 * - resources/ (for cover, CSS, etc.)
 *
 * @returns Build context with paths
 */
export async function createBuildContext(): Promise<BuildContext> {
  const tempDir = await Deno.makeTempDir({ prefix: "himeros-build-" });
  const chaptersDir = join(tempDir, "chapters");
  const resourcesDir = join(tempDir, "resources");

  await ensureDir(chaptersDir);
  await ensureDir(resourcesDir);

  logger.debug(`Created build context: ${tempDir}`);

  return {
    tempDir,
    chaptersDir,
    resourcesDir,
  };
}

/**
 * Copy story files to temporary build directory
 *
 * Copies markdown, images, and other assets for a single story.
 * Does NOT modify content yet - just copies files.
 *
 * @param storyPath - Original story markdown path
 * @param metadata - Story metadata
 * @param context - Build context
 * @returns Build story info
 */
export async function copyStoryToBuild(
  storyPath: string,
  metadata: StoryMetadata,
  context: BuildContext,
): Promise<BuildStory> {
  const authorDir = basename(dirname(storyPath));
  const storyName = basename(storyPath, ".md");
  const storyDir = dirname(storyPath);

  // Create author directory in temp chapters
  const tempAuthorDir = join(context.chaptersDir, authorDir);
  await ensureDir(tempAuthorDir);

  // Copy story markdown file
  const tempStoryPath = join(tempAuthorDir, `${storyName}.md`);
  await Deno.copyFile(storyPath, tempStoryPath);

  // Copy all image files from the story directory
  try {
    for await (const entry of Deno.readDir(storyDir)) {
      if (!entry.isFile) continue;

      const ext = entry.name.split(".").pop()?.toLowerCase();
      if (!ext) continue;

      // Copy image files
      if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) {
        const originalPath = join(storyDir, entry.name);
        const tempPath = join(tempAuthorDir, entry.name);
        await Deno.copyFile(originalPath, tempPath);
      }
    }
  } catch (error) {
    logger.debug(`No additional files in story directory: ${error}`);
  }

  return {
    originalPath: storyPath,
    tempPath: tempStoryPath,
    metadata,
    author: authorDir,
    name: storyName,
  };
}

/**
 * Process temporary story files for EPUB
 *
 * Applies all necessary transformations to the temporary copies:
 * - Adds story IDs to titles
 * - Updates image references
 * - Inserts summaries and title images
 * - Prepends author names (if multi-author volume)
 *
 * @param stories - Array of build stories
 * @param context - Build context
 * @param options - Processing options
 */
export async function processStoriesInBuild(
  stories: BuildStory[],
  context: BuildContext,
  options: {
    prependAuthor?: boolean;
  } = {},
): Promise<void> {
  logger.info("Processing stories for EPUB build...");

  for (const story of stories) {
    // Read temporary story file
    const content = await Deno.readTextFile(story.tempPath);

    // Process content
    const processed = processStoryForBuild(content, {
      author: story.author,
      filename: story.name,
      chaptersPath: context.chaptersDir,
      prependAuthor: options.prependAuthor,
      longSummary: story.metadata.customSummary || story.metadata.longSummary,
      titleImage: story.metadata.titleImage,
    });

    // Write back to temporary file
    await Deno.writeTextFile(story.tempPath, processed);

    logger.debug(`Processed story: ${story.author}/${story.name}`);
  }
}

/**
 * Copy volume resources to build directory
 *
 * Copies cover image, CSS files, and other resources needed for EPUB.
 *
 * @param volumePath - Path to volume directory
 * @param context - Build context
 */
export async function copyResourcesToBuild(
  volumePath: string,
  context: BuildContext,
): Promise<void> {
  const resourcesPath = join(volumePath, "resources");

  try {
    // Check if resources directory exists
    const stat = await Deno.stat(resourcesPath);
    if (!stat.isDirectory) return;

    // Copy all resource files
    await copy(resourcesPath, context.resourcesDir, { overwrite: true });

    logger.debug("Copied resources to build directory");
  } catch (error) {
    // Resources directory doesn't exist, that's okay
    logger.debug(`No resources directory: ${error}`);
  }
}

/**
 * Clean up temporary build directory
 *
 * Removes all temporary files created during build.
 *
 * @param context - Build context to clean up
 */
export async function cleanupBuildContext(context: BuildContext): Promise<void> {
  try {
    await Deno.remove(context.tempDir, { recursive: true });
    logger.debug(`Cleaned up build context: ${context.tempDir}`);
  } catch (error) {
    logger.warn(`Failed to cleanup build directory: ${error}`);
  }
}

/**
 * Get all story files from temporary chapters directory
 *
 * Scans the temp chapters directory and returns story info.
 *
 * @param context - Build context
 * @returns Array of build stories with loaded metadata
 */
export async function getStoriesFromBuild(
  context: BuildContext,
): Promise<BuildStory[]> {
  const stories: BuildStory[] = [];

  // Scan chapters directory for author directories
  for await (const authorEntry of Deno.readDir(context.chaptersDir)) {
    if (!authorEntry.isDirectory) continue;

    const authorDir = join(context.chaptersDir, authorEntry.name);

    // Scan for markdown files
    for await (const fileEntry of Deno.readDir(authorDir)) {
      if (!fileEntry.isFile) continue;
      if (!fileEntry.name.endsWith(".md")) continue;

      const storyPath = join(authorDir, fileEntry.name);
      const storyName = basename(fileEntry.name, ".md");

      // We don't have metadata here - this is for appendix generation
      // The metadata should have been copied during copyStoryToBuild
      stories.push({
        originalPath: "", // Not needed for temp operations
        tempPath: storyPath,
        metadata: {} as StoryMetadata, // Will be loaded if needed
        author: authorEntry.name,
        name: storyName,
      });
    }
  }

  return stories;
}
