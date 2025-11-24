/**
 * Add command - Add a story from URL or local file
 *
 * Downloads story metadata and content, saves to volume directory.
 * Supports both URLs (with parsers) and local files (with optional metadata URL).
 *
 * @module
 */

import { join, basename, isAbsolute, resolve } from "@std/path";
import { ensureDir, exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import { globalRegistry } from "../parsers/mod.ts";
import { sanitizeFilename, sanitizeDirname, isFile } from "../utils/paths.ts";
import { saveYaml } from "../utils/yaml.ts";
import * as logger from "../utils/logger.ts";
import type { StoryMetadata } from "../types/config.ts";
import { processStory, parseSkipOptions } from "../processors/pipeline.ts";
import { readLine } from "../utils/input.ts";

/**
 * Check if string is a URL
 */
function isUrl(str: string): boolean {
  try {
    const url = new URL(str);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Generate file name for story
 *
 * @param metadata - Story metadata
 * @returns File name with .md extension
 */
function generateFileName(metadata: StoryMetadata): string {
  const slug = sanitizeFilename(metadata.title || "untitled");

  if (metadata.series) {
    const num = String(metadata.seriesNumber || 1).padStart(3, "0");
    const seriesSlug = sanitizeFilename(metadata.series);
    return `${seriesSlug}-${num}-${slug}.md`;
  }

  return `${slug}.md`;
}

/**
 * Add command implementation
 */
export const addCommand: Command = {
  name: "add",
  description: "Add a story from URL or local file",
  usage: "add <volume> <url|file> [options]",
  aliases: ["a"],
  options: [
    {
      flag: "series",
      short: "s",
      description: "Series name",
      type: "string",
    },
    {
      flag: "number",
      short: "n",
      description: "Series number",
      type: "number",
    },
    {
      flag: "author",
      short: "a",
      description: "Author name (required for multi-author volumes when adding files)",
      type: "string",
    },
    {
      flag: "title",
      short: "t",
      description: "Override story title",
      type: "string",
    },
    {
      flag: "no-download",
      description: "Fetch metadata only, skip content download (URLs only)",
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
    "add vol01 https://www.literotica.com/s/story-title",
    "add vol01 https://mcstories.com/story.html --series \"Mind Control\" --number 1",
    "add vol02 ~/Downloads/flippant.md --series sintendo-2025 --author \"Kris P. Kreme\"",
    "add vol01 ./story.md --author \"Anonymous\"",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    // Validate arguments
    if (args.length < 2) {
      logger.error("Volume and URL/file are required");
      logger.info("Usage: himeros-press add <volume> <url|file> [options]");
      return ExitCode.InvalidArgs;
    }

    const volumeName = args[0];
    const source = args[1];

    // Validate volume exists
    const volumePath = join(Deno.cwd(), volumeName);
    try {
      const volumeStat = await Deno.stat(volumePath);
      if (!volumeStat.isDirectory) {
        logger.error(`Volume is not a directory: ${volumeName}`);
        return ExitCode.InvalidArgs;
      }
    } catch {
      logger.error(`Volume directory not found: ${volumeName}`);
      logger.info("Run 'init' to create volume");
      return ExitCode.NotFound;
    }

    // Check if himeros.conf exists in volume
    const volumeConfigPath = join(volumePath, "himeros.conf");
    if (!(await exists(volumeConfigPath))) {
      logger.error(`Volume config not found: ${volumeConfigPath}`);
      logger.info("Run 'init' to create volume configuration");
      return ExitCode.NotFound;
    }

    // Determine if source is URL or file
    const isSourceUrl = isUrl(source);
    const isSourceFile = !isSourceUrl && await isFile(source);

    if (!isSourceUrl && !isSourceFile) {
      logger.error(`Source is neither a valid URL nor an existing file: ${source}`);
      return ExitCode.InvalidArgs;
    }

    try {
      let metadata: StoryMetadata;
      let content = "";

      if (isSourceUrl) {
        // Handle URL source
        logger.info("Source: URL");

        // Find parser for URL
        const parser = globalRegistry.findParser(source);
        if (!parser) {
          logger.error(`No parser found for URL: ${source}`);
          logger.info("\nSupported sources:");
          for (const p of globalRegistry.listParsers()) {
            logger.info(`  - ${p.name}: ${p.domains.join(", ")}`);
          }
          return ExitCode.NotFound;
        }

        logger.info(`Using parser: ${parser.name}`);

        // Fetch metadata
        logger.info("Fetching metadata...");
        metadata = await parser.fetchMetadata(source);

        // Download content (unless --no-download)
        if (!options["no-download"]) {
          logger.info("Downloading story content...");
          content = await parser.downloadStory(source);
          logger.info(`Downloaded ${content.length} characters`);
        } else {
          logger.info("Skipping content download (--no-download)");
        }
      } else {
        // Handle local file source
        logger.info("Source: Local file");

        // Read file content
        const resolvedPath = isAbsolute(source) ? source : resolve(source);
        content = await Deno.readTextFile(resolvedPath);
        logger.info(`Read ${content.length} characters from file`);

        // Initialize basic metadata
        const fileName = basename(resolvedPath, ".md");
        metadata = {
          url: "", // Will be set if metadata URL provided
          addedAt: new Date().toISOString().split("T")[0],
          title: options.title as string || fileName,
          author: options.author as string || "",
        };

        // Prompt for optional metadata URL
        logger.info("\nThis is a local file. You can optionally provide a URL for metadata.");
        const metadataUrl = await readLine(
          "Enter URL for story metadata (press Enter to skip): ",
        );

        if (metadataUrl && metadataUrl.trim()) {
          const trimmedUrl = metadataUrl.trim();
          metadata.url = trimmedUrl;

          // Try to fetch metadata from URL
          const parser = globalRegistry.findParser(trimmedUrl);
          if (parser) {
            logger.info(`Found parser: ${parser.name}`);
            logger.info("Fetching metadata...");
            try {
              const fetchedMetadata = await parser.fetchMetadata(trimmedUrl);
              // Merge fetched metadata, keeping CLI overrides
              metadata = {
                ...fetchedMetadata,
                ...metadata,
                url: trimmedUrl,
              };
              logger.info("Metadata fetched successfully");
            } catch (error) {
              logger.warn(
                `Failed to fetch metadata: ${error instanceof Error ? error.message : String(error)}`,
              );
              logger.warn("Continuing with basic metadata");
            }
          } else {
            logger.warn("No parser found for URL. Adding URL to metadata without fetching.");
          }
        } else {
          logger.info("No metadata URL provided. Using basic metadata.");
        }
      }

      // Generate UUID for this story
      metadata = {
        ...metadata,
        uuid: crypto.randomUUID(),
      };

      // Apply CLI overrides
      if (options.author && typeof options.author === "string") {
        metadata = { ...metadata, author: options.author };
      }
      if (options.title && typeof options.title === "string") {
        metadata = { ...metadata, title: options.title };
      }
      if (options.series && typeof options.series === "string") {
        metadata = {
          ...metadata,
          series: options.series,
          seriesNumber: typeof options.number === "number" ? options.number : 1,
        };
      } else if (options.number && typeof options.number === "number") {
        // If number specified without series, only apply if metadata already has series
        if (metadata.series) {
          metadata = {
            ...metadata,
            seriesNumber: options.number,
          };
        }
      }

      // Validate author for multi-author volumes
      if (!metadata.author) {
        logger.error("Author name is required");
        logger.info("Use --author flag to specify author name");
        return ExitCode.InvalidArgs;
      }

      logger.info(`\nTitle: ${metadata.title}`);
      logger.info(`Author: ${metadata.author}`);
      if (metadata.series) {
        logger.info(
          `Series: ${metadata.series} #${metadata.seriesNumber || 1}`,
        );
      }

      // Determine file paths
      const authorDir = join(volumePath, sanitizeDirname(metadata.author));
      const fileName = generateFileName(metadata);
      const storyPath = join(authorDir, fileName);
      const metadataPath = join(authorDir, fileName.replace(/\.md$/, ".yaml"));

      logger.info(`Target path: ${storyPath}`);

      // Check if file already exists
      try {
        await Deno.stat(storyPath);
        logger.error(`Story already exists at ${storyPath}`);
        logger.info("Use 'update' command to re-download existing stories");
        return ExitCode.Error;
      } catch {
        // File doesn't exist, continue
      }

      // Apply formatting pipeline if we have content
      if (content) {
        const noRegexValue = (options["no-regex"] as string) || "";
        const skipOptions = parseSkipOptions(noRegexValue);

        logger.info("Applying formatting pipeline...");
        const processed = await processStory(content, metadata, false, skipOptions);
        content = processed.text;

        if (processed.modified) {
          const totalPatterns = processed.stats.patterns.filter(p => p.modified).length;
          if (totalPatterns > 0) {
            logger.info(`  Applied ${totalPatterns} patterns`);
          }
        }
      }

      // Create author directory
      await ensureDir(authorDir);
      logger.success(`Created directory: ${authorDir}`);

      // Save content
      if (content) {
        await Deno.writeTextFile(storyPath, content);
        logger.success(`Saved formatted content: ${storyPath}`);
      }

      // Save metadata (filter out undefined values for clean YAML)
      const cleanMetadata = Object.fromEntries(
        Object.entries(metadata).filter(([_, v]) => v !== undefined && v !== "")
      );
      await saveYaml(metadataPath, cleanMetadata);
      logger.success(`Saved metadata: ${metadataPath}`);

      // Summary
      logger.success("\n✓ Story added successfully");
      logger.success(`  Story: ${metadata.title}`);
      logger.success(`  Author: ${metadata.author}`);
      if (metadata.series) {
        logger.success(
          `  Series: ${metadata.series} #${metadata.seriesNumber || 1}`,
        );
      }
      logger.success(`  UUID: ${metadata.uuid}`);
      logger.success(`  Path: ${storyPath}`);

      return ExitCode.Success;
    } catch (error) {
      logger.error(
        error instanceof Error ? error.message : String(error),
      );
      return ExitCode.Error;
    }
  },
};
