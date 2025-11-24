/**
 * Download command - Download story content without adding to collection
 *
 * Simple story download for previewing or extracting content.
 *
 * @module
 */

import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import { globalRegistry } from "../parsers/mod.ts";
import { sanitizeFilename } from "../utils/paths.ts";
import * as logger from "../utils/logger.ts";

/**
 * Download command implementation
 */
export const downloadCommand: Command = {
  name: "download",
  description: "Download story content without adding to collection",
  usage: "download <url> [options]",
  aliases: ["dl", "fetch"],
  options: [
    {
      flag: "output",
      short: "o",
      description: "Output file path",
      type: "string",
    },
    {
      flag: "format",
      short: "f",
      description: "Output format (markdown only for now)",
      type: "string",
      default: "markdown",
      choices: ["markdown", "md"],
    },
    {
      flag: "metadata",
      short: "m",
      description: "Also fetch and display metadata",
      type: "boolean",
      default: false,
    },
  ],
  examples: [
    "download https://www.literotica.com/s/story-title",
    "download https://mcstories.com/story.html --output story.md",
    "download https://example.com/story --metadata",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    // Validate arguments
    if (args.length === 0) {
      logger.error("URL is required");
      logger.info("Usage: himeros-press download <url> [options]");
      return ExitCode.InvalidArgs;
    }

    const url = args[0];

    // Find parser for URL
    const parser = globalRegistry.findParser(url);
    if (!parser) {
      logger.error(`No parser found for URL: ${url}`);
      logger.info("\nSupported sources:");
      for (const p of globalRegistry.listParsers()) {
        logger.info(`  - ${p.name}: ${p.domains.join(", ")}`);
      }
      return ExitCode.NotFound;
    }

    logger.info(`Using parser: ${parser.name}`);

    try {
      // Fetch metadata if requested
      if (options.metadata) {
        logger.info("\nFetching metadata...");
        const metadata = await parser.fetchMetadata(url);

        logger.info("\nMetadata:");
        logger.info(`  Title: ${metadata.title || "Unknown"}`);
        logger.info(`  Author: ${metadata.author || "Unknown"}`);
        if (metadata.publicationDate) {
          logger.info(`  Published: ${metadata.publicationDate}`);
        }
        if (metadata.series) {
          logger.info(`  Series: ${metadata.series} #${metadata.seriesNumber || 1}`);
        }
        if (metadata.tags && metadata.tags.length > 0) {
          logger.info(`  Tags: ${metadata.tags.join(", ")}`);
        }
        logger.blank();
      }

      // Download content
      logger.info("Downloading story content...");
      const content = await parser.downloadStory(url);

      logger.info(`Downloaded ${content.length} characters`);

      // Determine output path
      let outputPath = options.output as string;

      if (!outputPath) {
        // Generate filename from URL
        const urlParts = url.split("/");
        const lastPart = urlParts[urlParts.length - 1] || "story";
        const slug = sanitizeFilename(lastPart);
        outputPath = `${slug}.md`;
      }

      // Ensure .md extension
      if (!outputPath.endsWith(".md")) {
        outputPath += ".md";
      }

      // Save to file
      await Deno.writeTextFile(outputPath, content);

      // Summary
      logger.success(`\n✓ Story downloaded successfully`);
      logger.success(`  Output: ${outputPath}`);
      logger.success(`  Size: ${content.length} characters`);

      return ExitCode.Success;
    } catch (error) {
      logger.error(
        `Download failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }
  },
};
