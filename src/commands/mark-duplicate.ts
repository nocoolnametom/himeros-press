/**
 * mark-duplicate command - Mark duplicated sections between stories
 *
 * Interactive command to mark shared content and create cross-volume copies.
 *
 * @module
 */

import { basename, join } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import type { StoryMetadata, DuplicationEntry } from "../types/config.ts";
import { loadYaml, saveYaml } from "../utils/yaml.ts";
import { ensureDir, isFile } from "../utils/paths.ts";
import { readLine } from "../utils/input.ts";
import {
  buildStoryRegistry,
  generateMatchId,
  findStoryByUUID,
} from "../utils/story-registry.ts";
import { findLineNumber, insertBookmarkBefore } from "../utils/markdown.ts";
import * as logger from "../utils/logger.ts";

/**
 * Mark-duplicate command implementation
 */
export const markDuplicateCommand: Command = {
  name: "mark-duplicate",
  description: "Mark duplicated sections between stories",
  usage: "mark-duplicate <story-path>",
  aliases: ["mark-dup", "duplicate"],
  options: [],
  examples: [
    "mark-duplicate ./vol2/author/story.md",
    "mark-duplicate vol01/author/series-003-title.md",
  ],
  action: async (args: string[], _options: ParsedOptions): Promise<number> => {
    // Validate arguments
    if (args.length === 0) {
      logger.error("Story path is required");
      logger.info("Usage: himeros-press mark-duplicate <story-path>");
      return ExitCode.InvalidArgs;
    }

    const currentStoryPath = args[0];
    const projectRoot = Deno.cwd();

    // Check if story exists
    if (!(await isFile(currentStoryPath))) {
      logger.error(`Story file not found: ${currentStoryPath}`);
      return ExitCode.NotFound;
    }

    // Load metadata for current story
    const metadataPath = currentStoryPath.replace(/\.md$/, ".yaml");
    if (!(await exists(metadataPath))) {
      logger.error(`Metadata file not found: ${metadataPath}`);
      return ExitCode.NotFound;
    }

    let currentMetadata: StoryMetadata;
    try {
      currentMetadata = await loadYaml<StoryMetadata>(metadataPath);
    } catch (error) {
      logger.error(
        `Failed to load metadata: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }

    // Check for UUID
    if (!currentMetadata.uuid) {
      logger.error("Story is missing UUID. Was it added with 'add' command?");
      logger.info("Run: himeros-press validate --fix");
      return ExitCode.Error;
    }

    // Load current story content
    const currentContent = await Deno.readTextFile(currentStoryPath);

    // Check for existing duplications
    const existingCount = currentMetadata.duplications?.length || 0;
    if (existingCount > 0) {
      logger.info(`File has ${existingCount} existing duplication(s) marked.`);
    } else {
      logger.info("File does not have any existing duplications marked.");
    }

    // Get opening line in current story
    logger.info("\nEnter the opening line for where a duplication exists:");
    const currentOpeningLine = await readLine("> ");

    if (!currentOpeningLine) {
      logger.error("Opening line is required");
      return ExitCode.InvalidArgs;
    }

    // Find line number in current story
    const currentLineNum = findLineNumber(currentContent, currentOpeningLine);
    if (currentLineNum === -1) {
      logger.error("Opening line not found in story");
      logger.info(`Searched for: "${currentOpeningLine}"`);
      return ExitCode.Error;
    }

    logger.info(`Found at line ${currentLineNum + 1} in current story`);

    // Build story registry (need to find other stories)
    logger.info("\nBuilding story registry...");
    const baseConfig = await loadYaml<{ volumes: string[] }>(
      join(projectRoot, "himeros.conf"),
    );
    const registry = await buildStoryRegistry(projectRoot, baseConfig.volumes);

    // Collect other stories interactively
    logger.info(
      "\nWhat stories will I find this duplicated section in? (Ctrl-C to finish)",
    );
    logger.info("Format: <path or UUID> on one line, <opening line> on next line");
    logger.info("Tip: Use UUID for easier entry without tab-completion");

    const otherStories: Array<{
      path: string;
      openingLine: string;
      metadata: StoryMetadata;
      content: string;
    }> = [];

    while (true) {
      try {
        // Get story path or UUID
        const input = await readLine("\nStory path or UUID (or Ctrl-C): ");
        if (!input) break;

        // Determine if input is UUID or path
        let otherPath: string;
        let otherMetadata: StoryMetadata;

        // UUID format: 8-4-4-4-12 hex characters
        const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (uuidPattern.test(input)) {
          // Input is UUID - look it up in registry
          const storyEntry = findStoryByUUID(input, registry);
          if (!storyEntry) {
            logger.warn(`Story not found with UUID: ${input}`);
            continue;
          }

          otherPath = storyEntry.storyPath;
          otherMetadata = storyEntry.metadata;
          logger.info(`  Found: ${basename(otherPath)} in ${storyEntry.volume}`);
        } else {
          // Input is path - load from file
          otherPath = input;

          // Check if file exists
          if (!(await isFile(otherPath))) {
            logger.warn(`File not found: ${otherPath}`);
            continue;
          }

          // Load metadata
          const otherMetadataPath = otherPath.replace(/\.md$/, ".yaml");
          if (!(await exists(otherMetadataPath))) {
            logger.warn(`Metadata not found: ${otherMetadataPath}`);
            continue;
          }

          otherMetadata = await loadYaml<StoryMetadata>(otherMetadataPath);
          if (!otherMetadata.uuid) {
            logger.warn(`Story missing UUID: ${otherPath}`);
            continue;
          }
        }

        // Load content (if not already loaded via UUID)
        const otherContent = await Deno.readTextFile(otherPath);

        // Get opening line
        const otherOpeningLine = await readLine("Opening line in that story: ");
        if (!otherOpeningLine) {
          logger.warn("Opening line is required");
          continue;
        }

        // Verify line exists
        const otherLineNum = findLineNumber(otherContent, otherOpeningLine);

        if (otherLineNum === -1) {
          logger.warn("Opening line not found in that story");
          continue;
        }

        logger.info(`✓ Found at line ${otherLineNum + 1} in ${basename(otherPath)}`);

        otherStories.push({
          path: otherPath,
          openingLine: otherOpeningLine,
          metadata: otherMetadata,
          content: otherContent,
        });
      } catch (error) {
        if (error instanceof Deno.errors.Interrupted) {
          break;
        }
        throw error;
      }
    }

    if (otherStories.length === 0) {
      logger.error("\nNo other stories specified. Need at least one duplicate.");
      return ExitCode.InvalidArgs;
    }

    logger.info(`\n✓ Collected ${otherStories.length + 1} stories total`);

    // Generate match ID
    const allUUIDs = [
      currentMetadata.uuid,
      ...otherStories.map((s) => s.metadata.uuid!),
    ];
    const matchNumber = (existingCount + 1);
    const matchId = generateMatchId(allUUIDs, matchNumber);

    logger.info(`Generated match ID: ${matchId}`);

    // Check for cross-volume duplications
    const currentVolume = currentStoryPath.split("/")[0];
    const otherVolumes = new Set(
      otherStories.map((s) => s.path.split("/")[0]).filter((v) => v !== currentVolume),
    );

    if (otherVolumes.size > 0) {
      logger.warn(
        "\n⚠ Cross-volume duplication detected!",
      );
      logger.info("Stories will be copied to duplicated_stories/ directories");
    }

    // Insert bookmarks in all stories
    logger.info("\nInserting bookmark anchors...");

    // Current story
    const currentAnchorId = `${currentMetadata.uuid}_${matchId}`;
    const currentTargetIds = otherStories.map((s) => `${s.metadata.uuid}_${matchId}`);

    let modifiedCurrent = currentContent;
    for (const targetId of currentTargetIds) {
      modifiedCurrent = insertBookmarkBefore(
        modifiedCurrent,
        currentLineNum,
        "duplicated story",
        targetId,
        currentAnchorId,
      );
    }

    await Deno.writeTextFile(currentStoryPath, modifiedCurrent);
    logger.success(`✓ Updated ${basename(currentStoryPath)}`);

    // Other stories
    for (const other of otherStories) {
      const otherAnchorId = `${other.metadata.uuid}_${matchId}`;
      const lineNum = findLineNumber(other.content, other.openingLine);

      let modified = other.content;
      modified = insertBookmarkBefore(
        modified,
        lineNum,
        "duplicated story",
        currentAnchorId,
        otherAnchorId,
      );

      await Deno.writeTextFile(other.path, modified);
      logger.success(`✓ Updated ${basename(other.path)}`);
    }

    // Update metadata for all stories
    logger.info("\nUpdating metadata files...");

    // Current story metadata
    const currentDuplication: DuplicationEntry = {
      id: matchId,
      openingLine: currentOpeningLine,
      duplicatedWith: otherStories.map((s) => ({
        uuid: s.metadata.uuid!,
        openingLine: s.openingLine,
      })),
    };

    currentMetadata.duplications = currentMetadata.duplications || [];
    currentMetadata.duplications.push(currentDuplication);
    await saveYaml(metadataPath, currentMetadata);
    logger.success(`✓ Updated ${basename(metadataPath)}`);

    // Other stories metadata
    for (const other of otherStories) {
      const otherMetadataPath = other.path.replace(/\.md$/, ".yaml");

      const otherDuplication: DuplicationEntry = {
        id: matchId,
        openingLine: other.openingLine,
        duplicatedWith: [
          {
            uuid: currentMetadata.uuid!,
            openingLine: currentOpeningLine,
          },
          ...otherStories
            .filter((s) => s.metadata.uuid !== other.metadata.uuid)
            .map((s) => ({
              uuid: s.metadata.uuid!,
              openingLine: s.openingLine,
            })),
        ],
      };

      other.metadata.duplications = other.metadata.duplications || [];
      other.metadata.duplications.push(otherDuplication);
      await saveYaml(otherMetadataPath, other.metadata);
      logger.success(`✓ Updated ${basename(otherMetadataPath)}`);
    }

    // Handle cross-volume copying
    if (otherVolumes.size > 0) {
      logger.info("\nCopying stories for cross-volume duplication...");

      const allStories = [
        { path: currentStoryPath, metadata: currentMetadata, content: modifiedCurrent },
        ...otherStories,
      ];

      for (const volume of [currentVolume, ...Array.from(otherVolumes)]) {
        const dupDir = join(projectRoot, volume, "duplicated_stories");
        await ensureDir(dupDir);
        logger.info(`Created/verified: ${dupDir}`);

        // Copy stories from OTHER volumes to this volume
        for (const story of allStories) {
          const storyVolume = story.path.split("/")[0];
          if (storyVolume === volume) continue; // Skip stories already in this volume

          const storyName = basename(story.path);
          const metadataName = storyName.replace(/\.md$/, ".yaml");

          // Copy markdown
          const targetMd = join(dupDir, storyName);
          await Deno.writeTextFile(targetMd, story.content);
          logger.success(`  ✓ Copied ${storyName} to ${volume}`);

          // Copy metadata
          const targetYaml = join(dupDir, metadataName);
          await saveYaml(targetYaml, story.metadata);
          logger.success(`  ✓ Copied ${metadataName} to ${volume}`);

          // TODO: Copy images and covers if they exist
        }
      }
    }

    // Summary
    logger.success("\n✓ Duplication marked successfully");
    logger.info(`  Match ID: ${matchId}`);
    logger.info(`  Stories involved: ${otherStories.length + 1}`);
    if (otherVolumes.size > 0) {
      logger.info(`  Cross-volume copies created in: ${Array.from(otherVolumes).join(", ")}`);
    }

    return ExitCode.Success;
  },
};
