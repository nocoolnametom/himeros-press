/**
 * Format command - Apply text processors to stories
 *
 * Applies regex patterns, joins, breaks, sections, and images.
 * Supports both individual stories and entire volumes.
 *
 * @module
 */

import { basename } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import type { StoryMetadata } from "../types/config.ts";
import { loadYaml } from "../utils/yaml.ts";
import { isFile, isDirectory } from "../utils/paths.ts";
import { processStory, parseSkipOptions } from "../processors/pipeline.ts";
import * as logger from "../utils/logger.ts";
import { scanVolumeStories, scanAllStories } from "../utils/story-scanner.ts";

/**
 * Format a single story
 */
async function formatStory(
  storyPath: string,
  metadataPath: string,
  options: ParsedOptions,
): Promise<{ success: boolean; modified: boolean }> {
  const dryRun = options["dry-run"] as boolean || false;
  const backup = options.backup as boolean || false;

  // Load metadata
  let metadata: StoryMetadata;
  try {
    metadata = await loadYaml<StoryMetadata>(metadataPath);
  } catch (error) {
    logger.error(
      `Failed to load metadata: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { success: false, modified: false };
  }

  // Load current content
  const originalContent = await Deno.readTextFile(storyPath);

  // Parse skip options
  const noRegexValue = (options["no-regex"] as string) || "";
  const skipOptions = parseSkipOptions(noRegexValue);

  // Process through pipeline
  const result = await processStory(originalContent, metadata, true, skipOptions);

  if (!result.modified) {
    return { success: true, modified: false };
  }

  if (dryRun) {
    logger.info(`  Would modify: ${basename(storyPath)}`);
    return { success: true, modified: true };
  }

  // Create backup if requested
  if (backup) {
    const backupPath = `${storyPath}.bak`;
    await Deno.writeTextFile(backupPath, originalContent);
  }

  // Save formatted content
  await Deno.writeTextFile(storyPath, result.text);
  return { success: true, modified: true };
}

/**
 * Format command implementation
 */
export const formatCommand: Command = {
  name: "format",
  description: "Apply text processors to stories",
  usage: "format [volume|story-path] [options]",
  aliases: ["fmt", "process"],
  options: [
    {
      flag: "dry-run",
      short: "n",
      description: "Show what would be changed without saving",
      type: "boolean",
      default: false,
    },
    {
      flag: "backup",
      short: "b",
      description: "Create backup before formatting",
      type: "boolean",
      default: false,
    },
    {
      flag: "no-regex",
      short: "r",
      description:
        "Skip formatting steps (CSV): global,domain,patterns,sections,breaks,joins,images",
      type: "string",
      default: "",
    },
  ],
  examples: [
    "format",
    "format vol01",
    "format vol01/author/story.md",
    "format --dry-run",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    const dryRun = options["dry-run"] as boolean || false;

    try {
      let stories;

      if (args.length === 0) {
        // No argument - format all stories in all volumes
        logger.info("Formatting all stories...\n");
        stories = await scanAllStories();

        if (stories.length === 0) {
          logger.warn("No stories found");
          logger.info("Run 'init' to create a volume");
          return ExitCode.Success;
        }
      } else {
        const target = args[0];

        // Check if it's a story file
        if (await isFile(target)) {
          // Single story
          const metadataPath = target.replace(/\.md$/, ".yaml");
          if (!(await exists(metadataPath))) {
            logger.error(`Metadata file not found: ${metadataPath}`);
            return ExitCode.NotFound;
          }

          logger.info(`Formatting: ${basename(target)}\n`);
          const result = await formatStory(target, metadataPath, options);

          if (!result.success) {
            return ExitCode.Error;
          }

          if (!result.modified) {
            logger.success("✓ No changes needed");
          } else if (dryRun) {
            logger.success("✓ Dry run complete (no changes saved)");
          } else {
            logger.success("✓ Story formatted successfully");
          }

          return ExitCode.Success;
        }

        // Check if it's a volume directory
        if (await isDirectory(target)) {
          logger.info(`Formatting volume: ${target}\n`);
          stories = await scanVolumeStories(target);

          if (stories.length === 0) {
            logger.warn(`No stories found in ${target}`);
            return ExitCode.Success;
          }
        } else {
          logger.error(`Not a valid story file or volume: ${target}`);
          return ExitCode.InvalidArgs;
        }
      }

      // Format multiple stories
      logger.info(`Running edits against ${stories.length} stories...\n`);

      let modifiedCount = 0;
      let errorCount = 0;

      for (const story of stories) {
        try {
          const result = await formatStory(
            story.storyPath,
            story.metadataPath,
            options,
          );

          if (!result.success) {
            errorCount++;
            logger.error(`✗ Failed: ${story.author}/${story.name}.md`);
          } else if (result.modified) {
            modifiedCount++;
            logger.success(`✓ Modified: ${story.author}/${story.name}.md`);
          }
        } catch (error) {
          errorCount++;
          logger.error(
            `✗ Error formatting ${story.author}/${story.name}.md: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      // Summary
      logger.info("\n" + "=".repeat(50));
      logger.info("Summary:");
      logger.info(`  Total stories: ${stories.length}`);
      logger.info(`  Modified: ${modifiedCount}`);
      logger.info(`  Unchanged: ${stories.length - modifiedCount - errorCount}`);
      if (errorCount > 0) {
        logger.info(`  Errors: ${errorCount}`);
      }

      if (modifiedCount === 0 && errorCount === 0) {
        logger.success("\n✓ No changes made to stories");
      } else if (modifiedCount > 0 && errorCount === 0) {
        if (dryRun) {
          logger.success(`\n✓ Dry run complete (${modifiedCount} stories would be modified)`);
        } else {
          logger.success(`\n✓ Formatting complete (${modifiedCount} stories modified)`);
        }
      } else if (errorCount > 0) {
        logger.error(`\n✗ Completed with ${errorCount} error(s)`);
        return ExitCode.Error;
      }

      return ExitCode.Success;
    } catch (error) {
      logger.error(
        `Format failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }
  },
};
