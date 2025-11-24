/**
 * Publish command - Build EPUB from volume(s)
 *
 * Builds EPUB file(s) from volume's stories with appendices.
 * Processes stories, generates appendices, and creates EPUB using pandoc.
 * Supports building all volumes with "all" argument.
 *
 * @module
 */

import { basename, join } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import type { StoryMetadata, VolumeConfig } from "../types/config.ts";
import { loadVolumeConfig } from "../config/loader.ts";
import { loadYaml } from "../utils/yaml.ts";
import { isDirectory, isFile } from "../utils/paths.ts";
import { processStory } from "../processors/pipeline.ts";
import {
  cleanupBuildContext,
  copyResourcesToBuild,
  copyStoryToBuild,
  createBuildContext,
  processStoriesInBuild,
  type BuildStory,
} from "../build/temp-builder.ts";
import {
  extractTitle,
  generateAppendices,
  type StoryEntry,
} from "../build/appendices.ts";
import * as logger from "../utils/logger.ts";

/**
 * Discover available volume directories
 *
 * Scans the current directory for subdirectories containing himeros.conf config files.
 *
 * @returns Array of volume directory names
 */
async function discoverVolumes(): Promise<string[]> {
  const volumes: string[] = [];

  try {
    // Scan current directory
    for await (const entry of Deno.readDir(".")) {
      if (!entry.isDirectory) {
        continue;
      }

      // Check if himeros.conf exists in this directory
      const volumeConfigPath = join(entry.name, "himeros.conf");
      try {
        await Deno.stat(volumeConfigPath);
        // himeros.conf exists - this is a volume directory
        volumes.push(entry.name);
      } catch {
        // No himeros.conf - not a volume directory
        continue;
      }
    }
  } catch {
    // Failed to read directory - return empty array
    return [];
  }

  return volumes.sort(); // Return sorted for consistent ordering
}

/**
 * Build a single volume
 */
async function buildVolume(
  volumeName: string,
  options: ParsedOptions,
): Promise<number> {
  const volumePath = join(Deno.cwd(), volumeName);

  // Check if volume exists
  if (!(await isDirectory(volumePath))) {
    logger.error(`Volume directory not found: ${volumeName}`);
    return ExitCode.NotFound;
  }

  // Load volume configuration
  const configPath = join(volumePath, "himeros.conf");
  if (!(await isFile(configPath))) {
    logger.error(`Volume config not found: ${configPath}`);
    logger.info("Run 'init' to create volume configuration");
    return ExitCode.NotFound;
  }

  let volumeConfig: VolumeConfig;
  try {
    volumeConfig = await loadVolumeConfig(Deno.cwd(), volumeName);
  } catch (error) {
    logger.error(
      `Failed to load volume config: ${error instanceof Error ? error.message : String(error)}`,
    );
    return ExitCode.Error;
  }

  logger.info(`Building EPUB: ${volumeConfig.title}`);
  logger.info(`  Volume: ${volumeName}`);

  // Determine appendix settings
  const noAppendices = options["no-appendices"] as boolean;
  const appendixOptions = {
    dateSort: !noAppendices && !(options["no-date-sort"] as boolean),
    createSort: !noAppendices && !(options["no-create-sort"] as boolean),
    figures: !noAppendices && !(options["no-figures"] as boolean),
    duplicates: !noAppendices && !(options["no-duplicates"] as boolean),
  };

  // Override with volume config if present
  if (volumeConfig.appendices) {
    if (volumeConfig.appendices.dateSort !== undefined) {
      appendixOptions.dateSort = volumeConfig.appendices.dateSort;
    }
    if (volumeConfig.appendices.createSort !== undefined) {
      appendixOptions.createSort = volumeConfig.appendices.createSort;
    }
    if (volumeConfig.appendices.figures !== undefined) {
      appendixOptions.figures = volumeConfig.appendices.figures;
    }
    if (volumeConfig.appendices.duplicates !== undefined) {
      appendixOptions.duplicates = volumeConfig.appendices.duplicates;
    }
  }

  // Create temporary build context
  logger.info("\nCreating build environment...");
  const context = await createBuildContext();

  try {
    // Copy resources (cover, CSS, etc.)
    await copyResourcesToBuild(volumePath, context);

    // Scan for all stories in volume
    logger.info("Scanning stories...");
    const stories: BuildStory[] = [];
    const storyEntries: StoryEntry[] = [];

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

        // Load metadata
        if (!(await exists(metadataPath))) {
          logger.warn(`Skipping story without metadata: ${fileEntry.name}`);
          continue;
        }

        let metadata: StoryMetadata;
        try {
          metadata = await loadYaml<StoryMetadata>(metadataPath);
        } catch (error) {
          logger.warn(
            `Failed to load metadata for ${fileEntry.name}: ${error}`,
          );
          continue;
        }

        // Apply text processors to original content
        const originalContent = await Deno.readTextFile(storyPath);
        const result = await processStory(originalContent, metadata, false);

        // Write processed content back temporarily
        await Deno.writeTextFile(storyPath, result.text);

        // Copy to build directory
        const buildStory = await copyStoryToBuild(
          storyPath,
          metadata,
          context,
        );
        stories.push(buildStory);

        // Restore original content
        await Deno.writeTextFile(storyPath, originalContent);

        // Get file modification time
        const stat = await Deno.stat(storyPath);

        // Extract title from content
        const title = extractTitle(result.text);

        // Add to story entries for appendices
        storyEntries.push({
          storyPath: buildStory.tempPath,
          metadata,
          title: title || metadata.title || fileEntry.name,
          author: buildStory.author,
          name: buildStory.name,
          mtime: stat.mtime || new Date(),
        });
      }
    }

    logger.info(`Found ${stories.length} stories`);

    // Process stories in temp directory (add IDs, update images, etc.)
    await processStoriesInBuild(stories, context, {
      prependAuthor: volumeConfig.authorStyle === "various",
    });

    // Generate appendices
    logger.info("\nGenerating appendices...");
    const appendices = await generateAppendices(storyEntries, appendixOptions);

    // Write appendices to temp directory
    if (appendices.figures) {
      await Deno.writeTextFile(join(context.chaptersDir, "figures.md"), appendices.figures);
      logger.info("  ✓ Illustrations appendix");
    }
    if (appendices.duplicates) {
      await Deno.writeTextFile(join(context.chaptersDir, "duplicates.md"), appendices.duplicates);
      logger.info("  ✓ Duplicated stories appendix");
    }
    if (appendices.createSort) {
      await Deno.writeTextFile(join(context.chaptersDir, "createsort.md"), appendices.createSort);
      logger.info("  ✓ Stories by date written appendix");
    }
    if (appendices.dateSort) {
      await Deno.writeTextFile(join(context.chaptersDir, "datesort.md"), appendices.dateSort);
      logger.info("  ✓ Stories by date appendix");
    }

    // Determine output path
    let outputPath = options.output as string;
    if (!outputPath) {
      const volNum = volumeConfig.volume || volumeName.replace(/\D/g, "");
      outputPath = `lit${volNum}.epub`;
    }
    if (!outputPath.endsWith(".epub")) {
      outputPath += ".epub";
    }

    // Build EPUB with pandoc
    logger.info("\nBuilding EPUB with pandoc...");
    logger.info(`  Output: ${outputPath}`);

    // Import pandoc utilities
    const {
      assembleInputFiles,
      generatePandocDefaultsFixed,
      generatePandocMetadata,
      runPandoc,
    } = await import("../build/pandoc.ts");

    // Generate metadata YAML
    const metadataYaml = generatePandocMetadata(volumeConfig);
    const metadataPath = join(context.tempDir, "metadata.yml");
    await Deno.writeTextFile(metadataPath, metadataYaml);

    // Find cover image
    let coverPath = join(context.resourcesDir, "cover.jpg");
    try {
      await Deno.stat(coverPath);
    } catch {
      // Try PNG
      coverPath = join(context.resourcesDir, "cover.png");
      try {
        await Deno.stat(coverPath);
      } catch {
        // No cover found
        coverPath = "";
        logger.warn("No cover image found (cover.jpg or cover.png)");
      }
    }

    // Find CSS files
    const cssFiles: string[] = [];
    try {
      for await (const entry of Deno.readDir(context.resourcesDir)) {
        if (entry.isFile && entry.name.endsWith(".css")) {
          cssFiles.push(join(context.resourcesDir, entry.name));
        }
      }
    } catch {
      // No CSS files
    }

    // Generate pandoc defaults
    const defaultsYaml = generatePandocDefaultsFixed(
      coverPath,
      join(Deno.cwd(), outputPath),
      cssFiles,
      volumeConfig.title,
      volumeConfig.metadata.lang,
      volumeConfig.metadata.publisher,
    );
    const defaultsPath = join(context.tempDir, "defaults.yml");
    await Deno.writeTextFile(defaultsPath, defaultsYaml);

    // Assemble input files
    const inputFiles = await assembleInputFiles(
      context.chaptersDir,
      metadataPath,
    );

    logger.info(`  Input files: ${inputFiles.length}`);
    logger.info(`  Cover: ${coverPath ? basename(coverPath) : "none"}`);
    logger.info(`  CSS files: ${cssFiles.length}`);

    // Run pandoc
    const success = await runPandoc(defaultsPath, inputFiles);

    if (!success) {
      throw new Error("Pandoc build failed");
    }

    // Clean up (unless --keep-temp)
    if (!options["keep-temp"]) {
      await cleanupBuildContext(context);
    } else {
      logger.info(`\nKept temporary directory: ${context.tempDir}`);
    }

    logger.success(`\n✓ Built ${outputPath}`);
    return ExitCode.Success;
  } catch (error) {
    logger.error(
      `Build failed: ${error instanceof Error ? error.message : String(error)}`,
    );

    // Clean up on error
    if (!options["keep-temp"]) {
      await cleanupBuildContext(context);
    }

    return ExitCode.Error;
  }
}

/**
 * Publish command implementation
 */
export const publishCommand: Command = {
  name: "publish",
  description: "Build EPUB from volume(s)",
  usage: "publish <volume|all> [options]",
  aliases: ["build", "make", "epub"],
  options: [
    {
      flag: "output",
      short: "o",
      description: "Output EPUB file path (only for single volume)",
      type: "string",
    },
    {
      flag: "no-appendices",
      description: "Skip all appendices",
      type: "boolean",
      default: false,
    },
    {
      flag: "no-date-sort",
      description: "Skip date-sorted appendix",
      type: "boolean",
      default: false,
    },
    {
      flag: "no-create-sort",
      description: "Skip creation date-sorted appendix",
      type: "boolean",
      default: false,
    },
    {
      flag: "no-figures",
      description: "Skip illustrations appendix",
      type: "boolean",
      default: false,
    },
    {
      flag: "no-duplicates",
      description: "Skip duplicates appendix",
      type: "boolean",
      default: false,
    },
    {
      flag: "keep-temp",
      description: "Keep temporary build directory (for debugging)",
      type: "boolean",
      default: false,
    },
    {
      flag: "force",
      short: "f",
      description: "Force rebuild even if checksums match",
      type: "boolean",
      default: false,
    },
  ],
  examples: [
    "publish vol01",
    "publish all",
    "publish vol01 --output my-collection.epub",
    "publish vol01 --no-appendices",
    "publish vol01 --force",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    // Validate arguments
    if (args.length === 0) {
      logger.error("Volume name or 'all' is required");
      logger.info("Usage: himeros-press publish <volume|all>");
      return ExitCode.InvalidArgs;
    }

    const volumeArg = args[0];

    // Handle "all" volumes
    if (volumeArg.toLowerCase() === "all") {
      if (options.output) {
        logger.error("Cannot specify --output with 'all' volumes");
        return ExitCode.InvalidArgs;
      }

      logger.info("Building all volumes...\n");
      const volumes = await discoverVolumes();

      if (volumes.length === 0) {
        logger.error("No volumes found");
        logger.info("Run 'init' to create a volume");
        return ExitCode.NotFound;
      }

      logger.info(`Found ${volumes.length} volume(s): ${volumes.join(", ")}\n`);

      let hasErrors = false;
      for (const volume of volumes) {
        logger.info(`\n${"=".repeat(60)}`);
        logger.info(`Building ${volume}...`);
        logger.info("=".repeat(60) + "\n");

        const result = await buildVolume(volume, options);
        if (result !== ExitCode.Success) {
          hasErrors = true;
          logger.error(`Failed to build ${volume}\n`);
        }
      }

      if (hasErrors) {
        logger.error("\n✗ Some volumes failed to build");
        return ExitCode.Error;
      }

      logger.success("\n✓ All volumes built successfully");
      return ExitCode.Success;
    }

    // Build single volume
    return await buildVolume(volumeArg, options);
  },
};
