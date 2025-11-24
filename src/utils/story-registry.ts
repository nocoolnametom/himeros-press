/**
 * Story registry utilities
 *
 * Provides UUID-based story lookup and indexing.
 *
 * @module
 */

import { join } from "@std/path";
import { loadYaml } from "./yaml.ts";
import { isFile } from "./paths.ts";
import type { StoryMetadata } from "../types/config.ts";
import * as logger from "./logger.ts";

/**
 * Story registry entry
 */
export interface StoryEntry {
  /** Story UUID */
  uuid: string;

  /** Absolute path to story markdown file */
  storyPath: string;

  /** Absolute path to metadata file */
  metadataPath: string;

  /** Volume name */
  volume: string;

  /** Author/series directory name */
  authorDir: string;

  /** Story metadata */
  metadata: StoryMetadata;
}

/**
 * Story registry for UUID-based lookups
 */
export interface StoryRegistry {
  /** UUID → StoryEntry mapping */
  [uuid: string]: StoryEntry;
}

/**
 * Build story registry for a project
 *
 * Scans all volumes and creates a UUID → story mapping.
 * This allows fast lookups regardless of file location.
 *
 * @param projectRoot - Project root directory
 * @param volumes - List of volume names to scan
 * @returns Story registry
 *
 * @example
 * ```typescript
 * const registry = await buildStoryRegistry("/project", ["vol01", "vol02"]);
 * const story = registry["550e8400-e29b-41d4-a057-446655440000"];
 * console.log(story.storyPath);
 * ```
 */
export async function buildStoryRegistry(
  projectRoot: string,
  volumes: string[],
): Promise<StoryRegistry> {
  const registry: StoryRegistry = {};
  let scannedCount = 0;
  let missingUuidCount = 0;

  logger.info("Building story registry...");

  for (const volume of volumes) {
    const volumeDir = join(projectRoot, volume);

    try {
      // Scan volume directory for author/series directories
      for await (const authorEntry of Deno.readDir(volumeDir)) {
        if (!authorEntry.isDirectory) continue;
        if (authorEntry.name.startsWith(".")) continue;
        if (authorEntry.name === "resources") continue;
        // Skip duplicated_stories directories - these contain cross-volume copies
        // with the same UUIDs as their originals, so we only want to index the originals
        if (authorEntry.name === "duplicated_stories") continue;

        const authorDir = join(volumeDir, authorEntry.name);

        // Scan author directory for stories
        for await (const fileEntry of Deno.readDir(authorDir)) {
          if (!fileEntry.isFile) continue;

          const fileName = fileEntry.name;

          // Check for story metadata files
          if (fileName.endsWith(".yaml")) {
            const baseName = fileName.replace(/\.yaml$/, "");
            const metadataPath = join(authorDir, fileName);
            const storyPath = join(authorDir, `${baseName}.md`);

            // Check if markdown file exists
            if (!(await isFile(storyPath))) {
              continue;
            }

            scannedCount++;

            try {
              const metadata = await loadYaml<StoryMetadata>(metadataPath);

              // Check for UUID
              if (!metadata.uuid) {
                missingUuidCount++;
                logger.warn(
                  `Story missing UUID: ${volume}/${authorEntry.name}/${baseName}`,
                );
                continue;
              }

              // Check for duplicate UUID
              if (registry[metadata.uuid]) {
                logger.error(
                  `Duplicate UUID detected: ${metadata.uuid}\n` +
                    `  Existing: ${registry[metadata.uuid].storyPath}\n` +
                    `  Duplicate: ${storyPath}`,
                );
                continue;
              }

              // Add to registry
              registry[metadata.uuid] = {
                uuid: metadata.uuid,
                storyPath,
                metadataPath,
                volume,
                authorDir: authorEntry.name,
                metadata,
              };
            } catch (error) {
              logger.warn(
                `Failed to load metadata: ${metadataPath}\n` +
                  `  ${error instanceof Error ? error.message : String(error)}`,
              );
            }
          }
        }
      }
    } catch (error) {
      logger.warn(
        `Failed to scan volume: ${volume}\n` +
          `  ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  const registeredCount = Object.keys(registry).length;
  logger.info(
    `Registry built: ${registeredCount} stories registered` +
      (missingUuidCount > 0 ? ` (${missingUuidCount} missing UUIDs)` : ""),
  );

  return registry;
}

/**
 * Find story by UUID
 *
 * @param uuid - Story UUID to find
 * @param registry - Story registry
 * @returns Story entry or undefined if not found
 */
export function findStoryByUUID(
  uuid: string,
  registry: StoryRegistry,
): StoryEntry | undefined {
  return registry[uuid];
}

/**
 * Find stories by UUIDs (batch lookup)
 *
 * @param uuids - Array of UUIDs to find
 * @param registry - Story registry
 * @returns Array of found stories (may be shorter if some not found)
 */
export function findStoriesByUUIDs(
  uuids: string[],
  registry: StoryRegistry,
): StoryEntry[] {
  return uuids
    .map((uuid) => registry[uuid])
    .filter((entry): entry is StoryEntry => entry !== undefined);
}

/**
 * Get all stories in a volume
 *
 * @param volume - Volume name
 * @param registry - Story registry
 * @returns Array of stories in the volume
 */
export function getStoriesInVolume(
  volume: string,
  registry: StoryRegistry,
): StoryEntry[] {
  return Object.values(registry).filter((entry) => entry.volume === volume);
}

/**
 * Get all stories with duplications
 *
 * @param registry - Story registry
 * @returns Array of stories that have duplication metadata
 */
export function getStoriesWithDuplications(
  registry: StoryRegistry,
): StoryEntry[] {
  return Object.values(registry).filter(
    (entry) => entry.metadata.duplications && entry.metadata.duplications.length > 0,
  );
}

/**
 * Generate short UUID for display
 *
 * Uses first segment of UUID for brevity.
 *
 * @param uuid - Full UUID
 * @returns Short UUID (e.g., "550e8400")
 */
export function shortUUID(uuid: string): string {
  return uuid.split("-")[0];
}

/**
 * Generate match ID from UUIDs
 *
 * Creates a consistent match ID by sorting UUIDs and using short forms.
 *
 * @param uuids - Array of story UUIDs
 * @param matchNumber - Match number (for multiple duplications)
 * @returns Match ID (e.g., "550e8400_123e4567_match_001")
 */
export function generateMatchId(uuids: string[], matchNumber: number): string {
  const sorted = [...uuids].sort();
  const short = sorted.map(shortUUID);
  return `${short.join("_")}_match_${String(matchNumber).padStart(3, "0")}`;
}
