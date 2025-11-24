/**
 * Change command - Move stories between volumes, authors, and series
 *
 * Handles moving story files and metadata between different organizational structures.
 *
 * @module
 */

import { basename, dirname, join } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import type { StoryMetadata, VolumeConfig } from "../types/config.ts";
import { loadYaml } from "../utils/yaml.ts";
import { isFile, isDirectory } from "../utils/paths.ts";
import * as logger from "../utils/logger.ts";

/**
 * Ensure directory exists, creating it if needed
 */
async function ensureDir(path: string): Promise<void> {
  if (!(await exists(path))) {
    await Deno.mkdir(path, { recursive: true });
    logger.debug(`Created directory: ${path}`);
  }
}

/**
 * Check if directory is empty
 */
async function isEmptyDir(path: string): Promise<boolean> {
  if (!(await isDirectory(path))) return false;

  let isEmpty = true;
  for await (const _entry of Deno.readDir(path)) {
    isEmpty = false;
    break;
  }
  return isEmpty;
}

/**
 * Remove directory if empty
 */
async function removeEmptyDir(path: string): Promise<void> {
  if (await isEmptyDir(path)) {
    await Deno.remove(path);
    logger.debug(`Removed empty directory: ${path}`);
  }
}

/**
 * Load volume configuration
 */
async function loadVolumeConfig(volumePath: string): Promise<VolumeConfig | null> {
  const configPath = join(volumePath, "himeros.conf");
  if (!(await exists(configPath))) {
    return null;
  }

  try {
    return await loadYaml<VolumeConfig>(configPath);
  } catch {
    return null;
  }
}

/**
 * Determine target path for story
 */
async function determineTargetPath(
  sourceStoryPath: string,
  sourceMetadata: StoryMetadata,
  targetVolume?: string,
  targetAuthor?: string,
  targetSeries?: string,
): Promise<{ path: string; warnings: string[] }> {
  const warnings: string[] = [];
  const storyName = basename(sourceStoryPath);

  // Parse source path
  const sourceDir = dirname(sourceStoryPath);
  const sourceParts = sourceDir.split("/").filter(p => p);
  const sourceVolume = sourceParts[0] || "";
  const sourceAuthorDir = sourceParts[1] || "";

  // Determine target volume
  const destVolume = targetVolume || sourceVolume;

  // Load source and target volume configs
  const sourceConfig = await loadVolumeConfig(sourceVolume);
  const targetConfig = targetVolume ? await loadVolumeConfig(targetVolume) : sourceConfig;

  const sourceIsSingleAuthor = sourceConfig?.authorStyle === "single";
  const targetIsSingleAuthor = targetConfig?.authorStyle === "single";

  // Determine target author directory
  let destAuthorDir: string;

  if (targetAuthor) {
    // Explicit author provided
    destAuthorDir = targetAuthor;
  } else if (targetSeries) {
    // Series provided - use series as directory
    destAuthorDir = targetSeries;
  } else if (targetIsSingleAuthor) {
    // Moving to single-author volume
    if (!sourceIsSingleAuthor) {
      warnings.push("Moving from multi-author to single-author volume");
    }

    if (sourceMetadata.series) {
      destAuthorDir = sourceMetadata.series;
    } else {
      destAuthorDir = "a2_assorted";
      warnings.push(`No series specified, placing in generic "${destAuthorDir}" directory`);
    }
  } else {
    // Multi-author volume - keep original author
    destAuthorDir = sourceAuthorDir;
  }

  // Build target path
  const targetPath = join(destVolume, destAuthorDir, storyName);

  return { path: targetPath, warnings };
}

/**
 * Move related files (images, covers)
 */
async function moveRelatedFiles(
  sourceStoryPath: string,
  targetStoryPath: string,
): Promise<void> {
  const sourceDir = dirname(sourceStoryPath);
  const targetDir = dirname(targetStoryPath);
  const storyBaseName = basename(sourceStoryPath, ".md");

  // Look for related image files
  const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp"];

  for (const ext of imageExtensions) {
    const sourceImage = join(sourceDir, `${storyBaseName}${ext}`);
    if (await exists(sourceImage)) {
      const targetImage = join(targetDir, `${storyBaseName}${ext}`);
      await Deno.rename(sourceImage, targetImage);
      logger.debug(`Moved image: ${targetImage}`);
    }
  }
}

/**
 * Change command implementation
 */
export const changeCommand: Command = {
  name: "change",
  description: "Move stories between volumes, authors, and series",
  usage: "change [options] <story-path>",
  aliases: ["move", "mv"],
  options: [
    {
      flag: "volume",
      short: "v",
      description: "Target volume",
      type: "string",
    },
    {
      flag: "author",
      short: "a",
      description: "Target author directory",
      type: "string",
    },
    {
      flag: "series",
      short: "s",
      description: "Target series directory",
      type: "string",
    },
  ],
  examples: [
    "change --author AnonymousMoose vol01/AnonymousMouse/story.md",
    "change --volume vol02 vol01/author/story.md",
    "change --series \"Mind Control\" vol01/author/story.md",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    // Validate arguments
    if (args.length === 0) {
      logger.error("Story path is required");
      logger.info("Usage: himeros-press change [options] <story-path>");
      return ExitCode.InvalidArgs;
    }

    let storyPath = args[0];

    // Add .md extension if not provided
    if (!storyPath.endsWith(".md")) {
      storyPath = `${storyPath}.md`;
    }

    // Check if story exists
    if (!(await isFile(storyPath))) {
      logger.error(`Story file not found: ${storyPath}`);
      return ExitCode.NotFound;
    }

    // Check if metadata exists
    const sourceMetadataPath = storyPath.replace(/\.md$/, ".yaml");
    if (!(await exists(sourceMetadataPath))) {
      logger.error(`Metadata file not found: ${sourceMetadataPath}`);
      return ExitCode.NotFound;
    }

    // Extract options
    const targetVolume = options.volume as string | undefined;
    const targetAuthor = options.author as string | undefined;
    const targetSeries = options.series as string | undefined;

    // Validate that at least one target is specified
    if (!targetVolume && !targetAuthor && !targetSeries) {
      logger.error("At least one of --volume, --author, or --series must be specified");
      return ExitCode.InvalidArgs;
    }

    // Load metadata
    let metadata: StoryMetadata;
    try {
      metadata = await loadYaml<StoryMetadata>(sourceMetadataPath);
    } catch (error) {
      logger.error(
        `Failed to load metadata: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }

    // Determine target path
    const { path: targetStoryPath, warnings } = await determineTargetPath(
      storyPath,
      metadata,
      targetVolume,
      targetAuthor,
      targetSeries,
    );

    // Check if source and target are the same
    if (storyPath === targetStoryPath) {
      logger.warn("Source and target paths are the same - no changes made");
      return ExitCode.Success;
    }

    // Show warnings
    for (const warning of warnings) {
      logger.warn(`Note: ${warning}`);
    }

    // Check if target already exists
    if (await exists(targetStoryPath)) {
      logger.error(`Target already exists: ${targetStoryPath}`);
      logger.info("Please choose a different target or remove the existing file");
      return ExitCode.Error;
    }

    const targetMetadataPath = targetStoryPath.replace(/\.md$/, ".yaml");
    if (await exists(targetMetadataPath)) {
      logger.error(`Target metadata already exists: ${targetMetadataPath}`);
      return ExitCode.Error;
    }

    try {
      logger.info("Moving story and related files...\n");

      // Create target directory
      const targetDir = dirname(targetStoryPath);
      await ensureDir(targetDir);

      // Move story file
      await Deno.rename(storyPath, targetStoryPath);
      logger.debug(`Moved story: ${targetStoryPath}`);

      // Move metadata file
      await Deno.rename(sourceMetadataPath, targetMetadataPath);
      logger.debug(`Moved metadata: ${targetMetadataPath}`);

      // Move related files (images, covers)
      await moveRelatedFiles(storyPath, targetStoryPath);

      // Clean up empty source directories
      const sourceDir = dirname(storyPath);
      await removeEmptyDir(sourceDir);

      // Also check parent directory if empty
      const sourceParentDir = dirname(sourceDir);
      if (sourceParentDir !== ".") {
        await removeEmptyDir(sourceParentDir);
      }

      logger.success(`\n✓ Story moved successfully`);
      logger.info(`  From: ${storyPath}`);
      logger.info(`  To:   ${targetStoryPath}`);

      return ExitCode.Success;
    } catch (error) {
      logger.error(
        `Failed to move story: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }
  },
};
