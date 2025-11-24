/**
 * Story scanner utilities
 *
 * Helpers for scanning and discovering stories in volumes.
 *
 * @module
 */

import { join } from "@std/path";
import { exists } from "@std/fs";

/**
 * Story file information
 */
export interface StoryFile {
  /** Path to story .md file */
  storyPath: string;
  /** Path to story .yaml metadata file */
  metadataPath: string;
  /** Volume name */
  volume: string;
  /** Author directory name */
  author: string;
  /** Story file name (without extension) */
  name: string;
}

/**
 * Discover all volumes in current directory
 */
export async function discoverVolumes(): Promise<string[]> {
  const volumes: string[] = [];

  try {
    for await (const entry of Deno.readDir(".")) {
      if (!entry.isDirectory) continue;

      const volumeConfigPath = join(entry.name, "himeros.conf");
      if (await exists(volumeConfigPath)) {
        volumes.push(entry.name);
      }
    }
  } catch {
    return [];
  }

  return volumes.sort();
}

/**
 * Scan a volume for all story files
 */
export async function scanVolumeStories(volumePath: string): Promise<StoryFile[]> {
  const stories: StoryFile[] = [];
  const volumeName = volumePath.split("/").pop() || volumePath;

  try {
    for await (const authorEntry of Deno.readDir(volumePath)) {
      if (!authorEntry.isDirectory) continue;
      if (authorEntry.name.startsWith(".")) continue;
      if (authorEntry.name === "resources") continue;
      if (authorEntry.name === "duplicated_stories") continue;

      const authorDir = join(volumePath, authorEntry.name);

      for await (const fileEntry of Deno.readDir(authorDir)) {
        if (!fileEntry.isFile) continue;
        if (!fileEntry.name.endsWith(".md")) continue;

        const storyPath = join(authorDir, fileEntry.name);
        const metadataPath = storyPath.replace(/\.md$/, ".yaml");

        // Only include stories with metadata
        if (await exists(metadataPath)) {
          stories.push({
            storyPath,
            metadataPath,
            volume: volumeName,
            author: authorEntry.name,
            name: fileEntry.name.replace(/\.md$/, ""),
          });
        }
      }
    }
  } catch {
    // Return what we found so far
  }

  return stories;
}

/**
 * Scan all volumes for stories
 */
export async function scanAllStories(): Promise<StoryFile[]> {
  const volumes = await discoverVolumes();
  const allStories: StoryFile[] = [];

  for (const volume of volumes) {
    const stories = await scanVolumeStories(volume);
    allStories.push(...stories);
  }

  return allStories;
}
