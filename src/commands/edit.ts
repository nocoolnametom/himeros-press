/**
 * Edit command - Interactive story editing
 *
 * Interactive menu for adding sections, breaks, joins, and regex patterns to stories.
 *
 * @module
 */

import { basename } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import type { StoryMetadata } from "../types/config.ts";
import { loadYaml, saveYaml } from "../utils/yaml.ts";
import { isFile } from "../utils/paths.ts";
import { readLine } from "../utils/input.ts";
import * as logger from "../utils/logger.ts";
import { validatePattern } from "../processors/regex.ts";

/**
 * Interactive sections editor
 */
async function editSections(metadata: StoryMetadata): Promise<[string, string][]> {
  const sections: [string, string][] = (metadata.sections || []) as [string, string][];

  logger.info("\nAdd New Sections");
  logger.info("Enter the first part of the line before where the section will be added,");
  logger.info("then the part of the line after the new section. A section break will be");
  logger.info("placed between them. Press Ctrl-C when done.\n");

  while (true) {
    try {
      const first = await readLine("First line: ");
      if (!first || !first.trim()) break;

      const second = await readLine("Next line: ");
      if (!second || !second.trim()) break;

      sections.push([first.trim(), second.trim()]);
      logger.success(`✓ Added section break`);
    } catch {
      // Ctrl-C pressed
      break;
    }
  }

  return sections;
}

/**
 * Interactive breaks editor
 */
async function editBreaks(metadata: StoryMetadata): Promise<[string, string][]> {
  const breaks: [string, string][] = (metadata.breaks || []) as [string, string][];

  logger.info("\nAdd New Breaks");
  logger.info("Enter the first part of the line before where the newline will be added,");
  logger.info("then the part of the line after the new newline. Two newlines will be");
  logger.info("placed between them. Press Ctrl-C when done.\n");

  while (true) {
    try {
      const first = await readLine("First line: ");
      if (!first || !first.trim()) break;

      const second = await readLine("Next line: ");
      if (!second || !second.trim()) break;

      breaks.push([first.trim(), second.trim()]);
      logger.success(`✓ Added paragraph break`);
    } catch {
      // Ctrl-C pressed
      break;
    }
  }

  return breaks;
}

/**
 * Interactive joins editor
 */
async function editJoins(metadata: StoryMetadata): Promise<[string, string][]> {
  const joins: [string, string][] = (metadata.joins || []) as [string, string][];

  logger.info("\nJoin Lines");
  logger.info("If the downloaded story has an improper break with one or more newlines");
  logger.info("breaking a line, enter the end of the first line followed by the start");
  logger.info("of the second line. All intervening newlines, whitespace, and punctuation");
  logger.info("will be replaced by a single space. Press Ctrl-C when done.\n");

  while (true) {
    try {
      const first = await readLine("End of first line: ");
      if (!first || !first.trim()) break;

      const second = await readLine("Start of second line: ");
      if (!second || !second.trim()) break;

      joins.push([first.trim(), second.trim()]);
      logger.success(`✓ Added line join`);
    } catch {
      // Ctrl-C pressed
      break;
    }
  }

  return joins;
}

/**
 * Interactive regex patterns editor
 */
async function editPatterns(metadata: StoryMetadata): Promise<string[]> {
  const patterns = metadata.patterns || [];

  logger.info("\nRegex Patterns");
  logger.info("Add regex patterns in sed-style syntax (s/find/replace/flags).");
  logger.info("Press Ctrl-C when done.\n");

  while (true) {
    try {
      const pattern = await readLine("Pattern: ");
      if (!pattern || !pattern.trim()) break;

      // Validate pattern
      const validation = validatePattern(pattern.trim());
      if (!validation.valid) {
        logger.error(`Invalid pattern: ${validation.error}`);
        logger.info("Please re-check and try again!");
        continue;
      }

      patterns.push(pattern.trim());
      logger.success(`✓ Added pattern`);
    } catch {
      // Ctrl-C pressed
      break;
    }
  }

  return patterns;
}

/**
 * Edit command implementation
 */
export const editCommand: Command = {
  name: "edit",
  description: "Interactive story editing (sections, breaks, joins, regex)",
  usage: "edit <story-path>",
  aliases: [],
  options: [],
  examples: [
    "edit vol01/author/story.md",
  ],
  action: async (args: string[], _options: ParsedOptions): Promise<number> => {
    // Validate arguments
    if (args.length === 0) {
      logger.error("Story path is required");
      logger.info("Usage: himeros-press edit <story-path>");
      return ExitCode.InvalidArgs;
    }

    let storyPath = args[0];

    // Add .md extension if not provided
    if (!storyPath.endsWith(".md")) {
      storyPath = `${storyPath}.md`;
    }

    // Check if story exists
    if (!(await isFile(storyPath))) {
      logger.error(`Story file not found: ${storyPath}`);
      return ExitCode.NotFound;
    }

    // Check if metadata exists
    const metadataPath = storyPath.replace(/\.md$/, ".yaml");
    if (!(await exists(metadataPath))) {
      logger.error(`Metadata file not found: ${metadataPath}`);
      return ExitCode.NotFound;
    }

    // Load metadata
    let metadata: StoryMetadata;
    try {
      metadata = await loadYaml<StoryMetadata>(metadataPath);
    } catch (error) {
      logger.error(
        `Failed to load metadata: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }

    logger.info(`Editing: ${basename(storyPath)}`);
    logger.info("\nWhat types of edits do you want to make?");

    // Interactive menu loop
    while (true) {
      try {
        const choice = await readLine("\n(s)ections, (b)reaks, (j)oin, (r)egex, (q)uit: ");

        if (!choice) continue;

        const cmd = choice.trim().toLowerCase();

        if (cmd === "q" || cmd === "quit") {
          break;
        } else if (cmd === "s" || cmd === "sections") {
          metadata.sections = await editSections(metadata);
        } else if (cmd === "b" || cmd === "breaks") {
          metadata.breaks = await editBreaks(metadata);
        } else if (cmd === "j" || cmd === "join" || cmd === "joins") {
          metadata.joins = await editJoins(metadata);
        } else if (cmd === "r" || cmd === "regex" || cmd === "patterns") {
          metadata.patterns = await editPatterns(metadata);
        } else {
          logger.warn("Invalid choice. Use s, b, j, r, or q.");
        }
      } catch {
        // Ctrl-C or error
        break;
      }
    }

    // Save updated metadata
    try {
      await saveYaml(metadataPath, metadata);
      logger.success(`\n✓ Metadata updated: ${basename(metadataPath)}`);

      // Show summary
      const changes = [];
      if (metadata.sections && metadata.sections.length > 0) {
        changes.push(`${metadata.sections.length} sections`);
      }
      if (metadata.breaks && metadata.breaks.length > 0) {
        changes.push(`${metadata.breaks.length} breaks`);
      }
      if (metadata.joins && metadata.joins.length > 0) {
        changes.push(`${metadata.joins.length} joins`);
      }
      if (metadata.patterns && metadata.patterns.length > 0) {
        changes.push(`${metadata.patterns.length} patterns`);
      }

      if (changes.length > 0) {
        logger.info(`\nConfigured: ${changes.join(", ")}`);
        logger.info(`\nRun 'format ${storyPath}' to apply these changes to the story.`);
      } else {
        logger.info("\nNo changes made.");
      }

      return ExitCode.Success;
    } catch (error) {
      logger.error(
        `Failed to save metadata: ${error instanceof Error ? error.message : String(error)}`,
      );
      return ExitCode.Error;
    }
  },
};
