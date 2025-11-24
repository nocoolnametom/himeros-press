/**
 * update-duplicates command - Re-copy duplicated stories across volumes
 *
 * Ensures cross-volume duplicate copies are up to date with originals.
 *
 * @module
 */

import { basename, join } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import { loadYaml, saveYaml } from "../utils/yaml.ts";
import { ensureDir } from "../utils/paths.ts";
import {
  buildStoryRegistry,
  getStoriesWithDuplications,
  findStoryByUUID,
} from "../utils/story-registry.ts";
import * as logger from "../utils/logger.ts";

/**
 * Calculate FNV-1a hash for content comparison
 *
 * @param content - Content to hash
 * @returns Hash value
 */
function hashContent(content: string): number {
  let hash = 2166136261;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Update-duplicates command implementation
 */
export const updateDuplicatesCommand: Command = {
  name: "update-duplicates",
  description: "Re-copy duplicated stories across volumes",
  usage: "update-duplicates [volume]",
  aliases: ["update-dup", "sync-duplicates"],
  options: [
    {
      flag: "force",
      short: "f",
      description: "Update all duplicates regardless of changes",
      type: "boolean",
      default: false,
    },
  ],
  examples: [
    "update-duplicates",
    "update-duplicates vol01",
    "update-duplicates --force",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    const projectRoot = Deno.cwd();
    const targetVolume = args[0]; // Optional: specific volume to update
    const force = options.force as boolean || false;

    // Load base config
    const baseConfigPath = join(projectRoot, "himeros.conf");
    if (!(await exists(baseConfigPath))) {
      logger.error("Base config not found. Not in a himeros-press project?");
      return ExitCode.NotFound;
    }

    const baseConfig = await loadYaml<{ volumes: string[] }>(baseConfigPath);

    // Filter volumes if specific one requested
    const volumesToUpdate = targetVolume
      ? [targetVolume]
      : baseConfig.volumes;

    // Build story registry
    logger.info("Building story registry...");
    const registry = await buildStoryRegistry(projectRoot, baseConfig.volumes);

    // Find all stories with duplications
    const storiesWithDups = getStoriesWithDuplications(registry);

    if (storiesWithDups.length === 0) {
      logger.info("No stories with duplications found.");
      return ExitCode.Success;
    }

    logger.info(`Found ${storiesWithDups.length} stories with duplications`);

    // Track what we update
    let updatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    // Process each story with duplications
    for (const story of storiesWithDups) {
      const storyVolume = story.volume;

      // Skip if not in target volumes
      if (!volumesToUpdate.includes(storyVolume)) {
        continue;
      }

      logger.info(`\nChecking: ${story.volume}/${story.authorDir}/${basename(story.storyPath)}`);

      // Load current content
      const currentContent = await Deno.readTextFile(story.storyPath);
      const currentHash = hashContent(currentContent);

      // Get all unique volumes involved in duplications
      const involvedVolumes = new Set<string>();
      involvedVolumes.add(storyVolume);

      for (const dup of story.metadata.duplications || []) {
        for (const ref of dup.duplicatedWith) {
          const otherStory = findStoryByUUID(ref.uuid, registry);
          if (otherStory) {
            involvedVolumes.add(otherStory.volume);
          }
        }
      }

      // If only one volume involved, no cross-volume copying needed
      if (involvedVolumes.size === 1) {
        logger.info("  Single volume only, skipping");
        skippedCount++;
        continue;
      }

      logger.info(`  Cross-volume duplication (${involvedVolumes.size} volumes)`);

      // Copy to other volumes
      let copiedToAny = false;

      for (const targetVol of involvedVolumes) {
        if (targetVol === storyVolume) continue; // Don't copy to own volume

        const dupDir = join(projectRoot, targetVol, "duplicated_stories");
        const targetMd = join(dupDir, basename(story.storyPath));
        const targetYaml = join(dupDir, basename(story.metadataPath));

        // Check if needs update
        let needsUpdate = force;

        if (!needsUpdate && await exists(targetMd)) {
          const existingContent = await Deno.readTextFile(targetMd);
          const existingHash = hashContent(existingContent);

          if (existingHash !== currentHash) {
            needsUpdate = true;
            logger.info(`  Detected changes in ${targetVol}`);
          }
        } else if (!await exists(targetMd)) {
          needsUpdate = true;
          logger.info(`  Missing in ${targetVol}`);
        }

        if (needsUpdate) {
          try {
            // Ensure directory exists
            await ensureDir(dupDir);

            // Copy markdown
            await Deno.writeTextFile(targetMd, currentContent);

            // Copy metadata
            await saveYaml(targetYaml, story.metadata);

            logger.success(`  ✓ Copied to ${targetVol}/duplicated_stories/`);
            copiedToAny = true;

            // TODO: Copy images and covers
          } catch (error) {
            logger.error(
              `  ✗ Failed to copy to ${targetVol}: ${
                error instanceof Error ? error.message : String(error)
              }`,
            );
            errorCount++;
          }
        } else {
          logger.info(`  Already up to date in ${targetVol}`);
        }
      }

      if (copiedToAny) {
        updatedCount++;
      } else {
        skippedCount++;
      }
    }

    // Summary
    logger.info("\n" + "=".repeat(50));
    logger.success(`✓ Update complete`);
    logger.info(`  Stories updated: ${updatedCount}`);
    logger.info(`  Stories skipped: ${skippedCount}`);
    if (errorCount > 0) {
      logger.warn(`  Errors: ${errorCount}`);
    }

    return errorCount > 0 ? ExitCode.Error : ExitCode.Success;
  },
};
