/**
 * Clean-metadata command - Clean up YAML metadata files
 *
 * Reformats metadata files to use clean YAML syntax, removing JSON-like
 * formatting, unnecessary quotes, and brackets.
 *
 * @module
 */

import { basename } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import type { StoryMetadata } from "../types/config.ts";
import { loadYaml, saveYaml } from "../utils/yaml.ts";
import { isFile, isDirectory } from "../utils/paths.ts";
import * as logger from "../utils/logger.ts";
import { scanVolumeStories, scanAllStories } from "../utils/story-scanner.ts";

/**
 * Clean a single metadata file
 */
async function cleanMetadataFile(
  metadataPath: string,
  dryRun: boolean,
): Promise<{ success: boolean; cleaned: boolean }> {
  try {
    // Load metadata
    const metadata = await loadYaml<StoryMetadata>(metadataPath);

    // Read original file content
    const originalContent = await Deno.readTextFile(metadataPath);

    // Re-save with clean formatting
    const tempPath = `${metadataPath}.tmp`;
    await saveYaml(tempPath, metadata, {
      indent: 2,
      lineWidth: 80,
      sortKeys: false,
    });

    // Read cleaned content
    const cleanedContent = await Deno.readTextFile(tempPath);

    // Check if content changed
    const hasChanges = originalContent !== cleanedContent;

    if (hasChanges) {
      if (dryRun) {
        logger.info(`  Would clean: ${basename(metadataPath)}`);
      } else {
        // Replace original with cleaned version
        await Deno.rename(tempPath, metadataPath);
      }
    } else {
      // Remove temp file if no changes
      await Deno.remove(tempPath).catch(() => {});
    }

    return { success: true, cleaned: hasChanges };
  } catch (error) {
    logger.error(
      `Failed to clean ${basename(metadataPath)}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { success: false, cleaned: false };
  }
}

/**
 * Clean-metadata command implementation
 */
export const cleanMetadataCommand: Command = {
  name: "clean-metadata",
  description: "Clean up YAML metadata files",
  usage: "clean-metadata [volume|story-path] [options]",
  aliases: ["clean", "tidy"],
  options: [
    {
      flag: "dry-run",
      short: "n",
      description: "Show what would be cleaned without saving",
      type: "boolean",
      default: false,
    },
  ],
  examples: [
    "clean-metadata",
    "clean-metadata vol01",
    "clean-metadata vol01/author/story.yaml",
    "clean-metadata --dry-run",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    const dryRun = options["dry-run"] as boolean || false;

    try {
      let metadataFiles: string[] = [];

      if (args.length === 0) {
        // No argument - clean all metadata in all volumes
        logger.info("Cleaning all metadata files...\n");
        const stories = await scanAllStories();

        if (stories.length === 0) {
          logger.warn("No stories found");
          return ExitCode.Success;
        }

        metadataFiles = stories.map((s) => s.metadataPath);
      } else {
        const target = args[0];

        // Check if it's a metadata file
        if (target.endsWith(".yaml") && await isFile(target)) {
          // Single metadata file
          metadataFiles = [target];
        } else if (target.endsWith(".md")) {
          // Story file - convert to metadata path
          const metadataPath = target.replace(/\.md$/, ".yaml");
          if (!(await exists(metadataPath))) {
            logger.error(`Metadata file not found: ${metadataPath}`);
            return ExitCode.NotFound;
          }
          metadataFiles = [metadataPath];
        } else if (await isDirectory(target)) {
          // Volume directory
          logger.info(`Cleaning metadata in volume: ${target}\n`);
          const stories = await scanVolumeStories(target);

          if (stories.length === 0) {
            logger.warn(`No stories found in ${target}`);
            return ExitCode.Success;
          }

          metadataFiles = stories.map((s) => s.metadataPath);
        } else {
          logger.error(`Not a valid metadata file, story file, or volume: ${target}`);
          return ExitCode.InvalidArgs;
        }
      }

      // Clean metadata files
      let cleanedCount = 0;
      let errorCount = 0;

      for (const metadataPath of metadataFiles) {
        const result = await cleanMetadataFile(metadataPath, dryRun);

        if (!result.success) {
          errorCount++;
        } else if (result.cleaned) {
          cleanedCount++;
          if (!dryRun) {
            logger.success(`✓ Cleaned: ${basename(metadataPath)}`);
          }
        }
      }

      // Summary
      logger.info("\n" + "=".repeat(50));
      logger.info("Summary:");
      logger.info(`  Total files: ${metadataFiles.length}`);
      logger.info(`  Cleaned: ${cleanedCount}`);
      logger.info(`  Unchanged: ${metadataFiles.length - cleanedCount - errorCount}`);
      if (errorCount > 0) {
        logger.info(`  Errors: ${errorCount}`);
      }

      if (cleanedCount === 0 && errorCount === 0) {
        logger.success("\n✓ All metadata files are already clean");
      } else if (cleanedCount > 0 && errorCount === 0) {
        if (dryRun) {
          logger.success(`\n✓ Dry run complete (${cleanedCount} files would be cleaned)`);
        } else {
          logger.success(`\n✓ Cleaning complete (${cleanedCount} files cleaned)`);
        }
      } else if (errorCount > 0) {
        logger.error(`\n✗ Completed with ${errorCount} error(s)`);
        return ExitCode.Error;
      }

      return ExitCode.Success;
    } catch (error) {
      logger.error(
        `Clean-metadata failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }
  },
};
