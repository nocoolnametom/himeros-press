/**
 * Update command - Re-download stories from their URLs
 *
 * Updates story content and metadata from remote sources.
 * Supports both individual stories and entire volumes.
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
import { globalRegistry } from "../parsers/mod.ts";
import * as logger from "../utils/logger.ts";
import { processStory, parseSkipOptions } from "../processors/pipeline.ts";
import { scanVolumeStories, scanAllStories } from "../utils/story-scanner.ts";

/**
 * Update a single story
 */
async function updateStory(
  storyPath: string,
  metadataPath: string,
  options: ParsedOptions,
): Promise<{ success: boolean; updated: boolean }> {
  const storyExists = await isFile(storyPath);

  // Load metadata
  let existingMetadata: StoryMetadata;
  try {
    existingMetadata = await loadYaml<StoryMetadata>(metadataPath);
  } catch (error) {
    logger.error(
      `Failed to load metadata: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { success: false, updated: false };
  }

  // Check for URL
  if (!existingMetadata.url) {
    return { success: true, updated: false }; // Skip stories without URLs
  }

  const url = existingMetadata.url;

  // Find parser for URL
  const parser = globalRegistry.findParser(url);
  if (!parser) {
    logger.warn(`No parser found for URL: ${url}`);
    return { success: true, updated: false };
  }

  try {
    const metadataOnly = options["metadata-only"] as boolean;
    const contentOnly = options["content-only"] as boolean;
    const force = options.force as boolean;

    let hasChanges = false;

    // Update metadata (unless content-only)
    if (!contentOnly) {
      const newMetadata = await parser.fetchMetadata(url);

      // Check for changes
      const hasMetadataChanges =
        newMetadata.title !== existingMetadata.title ||
        newMetadata.author !== existingMetadata.author ||
        newMetadata.publicationDate !== existingMetadata.publicationDate;

      if (hasMetadataChanges || force) {
        // Update metadata, preserving custom fields
        const updatedMetadata: Record<string, unknown> = {
          ...existingMetadata,
          ...newMetadata,
          uuid: existingMetadata.uuid,
          addedAt: existingMetadata.addedAt,
          updatedAt: new Date().toISOString().split("T")[0],
        };

        // Preserve custom fields
        if (existingMetadata.duplications !== undefined) {
          updatedMetadata.duplications = existingMetadata.duplications;
        }
        if (existingMetadata.patterns !== undefined) {
          updatedMetadata.patterns = existingMetadata.patterns;
        }
        if (existingMetadata.joins !== undefined) {
          updatedMetadata.joins = existingMetadata.joins;
        }
        if (existingMetadata.breaks !== undefined) {
          updatedMetadata.breaks = existingMetadata.breaks;
        }
        if (existingMetadata.sections !== undefined) {
          updatedMetadata.sections = existingMetadata.sections;
        }
        if (existingMetadata.images !== undefined) {
          updatedMetadata.images = existingMetadata.images;
        }

        const cleanMetadata = Object.fromEntries(
          Object.entries(updatedMetadata).filter(([_, v]) => v !== undefined)
        );

        existingMetadata = cleanMetadata as unknown as StoryMetadata;
        await saveYaml(metadataPath, cleanMetadata);
        hasChanges = true;
      }
    }

    // Update content (unless metadata-only)
    if (!metadataOnly) {
      let newContent = await parser.downloadStory(url);

      const noRegexValue = (options["no-regex"] as string) || "";
      const skipOptions = parseSkipOptions(noRegexValue);

      const processed = await processStory(newContent, existingMetadata, false, skipOptions);
      newContent = processed.text;

      let existingContent = "";
      if (storyExists) {
        existingContent = await Deno.readTextFile(storyPath);
      }

      if (newContent !== existingContent || force || !storyExists) {
        await Deno.writeTextFile(storyPath, newContent);
        hasChanges = true;

        // Update timestamp in metadata
        existingMetadata.updatedAt = new Date().toISOString().split("T")[0];
        await saveYaml(metadataPath, existingMetadata);
      }
    }

    return { success: true, updated: hasChanges };
  } catch (error) {
    logger.error(
      `Error updating ${basename(storyPath)}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { success: false, updated: false };
  }
}

/**
 * Update command implementation
 */
export const updateCommand: Command = {
  name: "update",
  description: "Re-download stories from their URLs",
  usage: "update [volume|story-path] [options]",
  aliases: ["refresh", "sync"],
  options: [
    {
      flag: "metadata-only",
      short: "m",
      description: "Update metadata only",
      type: "boolean",
      default: false,
    },
    {
      flag: "content-only",
      short: "c",
      description: "Update content only",
      type: "boolean",
      default: false,
    },
    {
      flag: "force",
      short: "f",
      description: "Update even if no changes detected",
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
    "update",
    "update vol01",
    "update vol01/author/story.md",
    "update --metadata-only",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    try {
      let stories;

      if (args.length === 0) {
        // No argument - update all stories in all volumes
        logger.info("Checking stories for updates...\n");
        stories = await scanAllStories();

        if (stories.length === 0) {
          logger.warn("No stories found");
          return ExitCode.Success;
        }

        // Filter to only stories with URLs
        stories = stories.filter(async (story) => {
          try {
            const metadata = await loadYaml<StoryMetadata>(story.metadataPath);
            return !!metadata.url;
          } catch {
            return false;
          }
        });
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

          logger.info(`Updating: ${basename(target)}\n`);
          const result = await updateStory(target, metadataPath, options);

          if (!result.success) {
            return ExitCode.Error;
          }

          if (!result.updated) {
            logger.success("✓ Story is already up to date");
          } else {
            logger.success("✓ Story updated successfully");
          }

          return ExitCode.Success;
        }

        // Check if it's a volume directory
        if (await isDirectory(target)) {
          logger.info(`Checking volume for updates: ${target}\n`);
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

      // Update multiple stories
      let updatedCount = 0;
      let skippedCount = 0;
      let errorCount = 0;

      for (const story of stories) {
        // Check if story has URL
        let metadata;
        try {
          metadata = await loadYaml<StoryMetadata>(story.metadataPath);
          if (!metadata.url) {
            skippedCount++;
            continue; // Skip stories without URLs
          }
        } catch {
          errorCount++;
          continue;
        }

        logger.info(`Checking: ${story.author}/${story.name}.md`);

        const result = await updateStory(
          story.storyPath,
          story.metadataPath,
          options,
        );

        if (!result.success) {
          errorCount++;
        } else if (result.updated) {
          updatedCount++;
          logger.success(`  ✓ Updated`);
        } else {
          logger.info(`  • No changes`);
        }
      }

      // Summary
      logger.info("\n" + "=".repeat(50));
      logger.info("Summary:");
      logger.info(`  Total stories: ${stories.length}`);
      logger.info(`  Updated: ${updatedCount}`);
      logger.info(`  No changes: ${stories.length - updatedCount - errorCount - skippedCount}`);
      if (skippedCount > 0) {
        logger.info(`  Skipped (no URL): ${skippedCount}`);
      }
      if (errorCount > 0) {
        logger.info(`  Errors: ${errorCount}`);
      }

      if (updatedCount === 0 && errorCount === 0) {
        logger.success("\n✓ No updates to stories");
      } else if (updatedCount > 0 && errorCount === 0) {
        logger.success(`\n✓ Update complete (${updatedCount} stories updated)`);
      } else if (errorCount > 0) {
        logger.error(`\n✗ Completed with ${errorCount} error(s)`);
        return ExitCode.Error;
      }

      return ExitCode.Success;
    } catch (error) {
      logger.error(
        `Update failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }
  },
};
