/**
 * Pandoc EPUB generation utilities
 *
 * Handles metadata YAML generation and pandoc execution for EPUB creation.
 *
 * @module
 */

import { join } from "@std/path";
import type { VolumeConfig } from "../types/config.ts";
import * as logger from "../utils/logger.ts";


/**
 * Generate pandoc metadata YAML file
 *
 * Creates metadata file with book information (title, author, ISBN, etc.).
 * Matches format from old vol_*.yml files.
 *
 * @param config - Volume configuration
 * @returns YAML content for metadata file
 */
export function generatePandocMetadata(config: VolumeConfig): string {
  const lines: string[] = [];

  lines.push("---");

  // Title
  lines.push("title:");
  lines.push("- type: main");
  lines.push(`  text: ${config.title}`);
  if (config.subtitle) {
    lines.push("- type: subtitle");
    lines.push(`  text: ${config.subtitle}`);
  }

  // ISBN (optional)
  if (config.metadata.isbn) {
    lines.push("identifier:");
    lines.push("  scheme: ISBN-13");
    lines.push(`  text: ${config.metadata.isbn}`);
  }

  // Creator/Author
  lines.push("creator:");
  if (config.authorStyle === "single" && config.author) {
    lines.push("- role: author");
    lines.push(`  text: ${config.author}`);
  } else {
    lines.push("- role: author");
    lines.push("  text: Various Authors");
  }

  // Editor (optional)
  if (config.metadata.editor) {
    lines.push("- role: editor");
    lines.push(`  text: ${config.metadata.editor}`);
  }

  // Description (optional)
  if (config.metadata.description) {
    lines.push("description: |");
    // Indent each line of description
    for (const line of config.metadata.description.split("\n")) {
      lines.push(`  ${line}`);
    }
  }

  // Subjects/tags (optional)
  if (config.metadata.subjects && Array.isArray(config.metadata.subjects)) {
    lines.push("subject:");
    for (const subject of config.metadata.subjects) {
      if (typeof subject === "object") {
        lines.push(`- authority: ${subject.authority || "Thema"}`);
        lines.push(`  term: ${subject.term}`);
        lines.push(`  text: ${subject.text}`);
      } else {
        lines.push(`- text: ${subject}`);
      }
    }
  }

  lines.push("---");
  lines.push("");
  lines.push("");
  return lines.join("\n");
}

/**
 * Assemble input files for pandoc in correct order
 *
 * Order matches old build script:
 * 1. Metadata YAML
 * 2. figures.md (if exists)
 * 3. All story markdown files (sorted by author, then filename)
 * 4. duplicates.md (if exists)
 * 5. createsort.md (if exists)
 * 6. datesort.md (if exists)
 *
 * @param chaptersDir - Path to chapters directory
 * @returns Array of file paths in correct order
 */
export async function assembleInputFiles(
  chaptersDir: string,
  metadataPath: string,
): Promise<string[]> {
  const files: string[] = [];

  // 1. Metadata file (must be first)
  files.push(metadataPath);

  // 2. Figures appendix
  const figuresPath = join(chaptersDir, "figures.md");
  try {
    await Deno.stat(figuresPath);
    files.push(figuresPath);
  } catch {
    // File doesn't exist, skip
  }

  // 3. All story markdown files (sorted)
  const storyFiles: string[] = [];
  for await (const authorEntry of Deno.readDir(chaptersDir)) {
    if (!authorEntry.isDirectory) continue;
    if (authorEntry.name.startsWith(".")) continue;

    const authorDir = join(chaptersDir, authorEntry.name);
    for await (const fileEntry of Deno.readDir(authorDir)) {
      if (!fileEntry.isFile) continue;
      if (!fileEntry.name.endsWith(".md")) continue;

      storyFiles.push(join(authorDir, fileEntry.name));
    }
  }
  // Sort for consistent ordering
  storyFiles.sort();
  files.push(...storyFiles);

  // 4. Duplicates appendix
  const duplicatesPath = join(chaptersDir, "duplicates.md");
  try {
    await Deno.stat(duplicatesPath);
    files.push(duplicatesPath);
  } catch {
    // File doesn't exist, skip
  }

  // 5. Create-sorted appendix
  const createsortPath = join(chaptersDir, "createsort.md");
  try {
    await Deno.stat(createsortPath);
    files.push(createsortPath);
  } catch {
    // File doesn't exist, skip
  }

  // 6. Date-sorted appendix
  const datesortPath = join(chaptersDir, "datesort.md");
  try {
    await Deno.stat(datesortPath);
    files.push(datesortPath);
  } catch {
    // File doesn't exist, skip
  }

  return files;
}

/**
 * Run pandoc to generate EPUB
 *
 * Executes pandoc with defaults file and input files to create EPUB.
 *
 * @param defaultsPath - Path to pandoc defaults YAML file
 * @param inputFiles - Array of input markdown file paths
 * @returns True if successful, false otherwise
 */
export async function runPandoc(
  defaultsPath: string,
  inputFiles: string[],
): Promise<boolean> {
  try {
    logger.info("Running pandoc...");

    const command = new Deno.Command("pandoc", {
      args: [
        ...inputFiles,
        "--defaults",
        defaultsPath,
      ],
      stdout: "piped",
      stderr: "piped",
    });

    const process = await command.output();

    if (!process.success) {
      const stderr = new TextDecoder().decode(process.stderr);
      logger.error("Pandoc failed:");
      logger.error(stderr);
      return false;
    }

    const stdout = new TextDecoder().decode(process.stdout);
    if (stdout) {
      logger.debug(stdout);
    }

    return true;
  } catch (error) {
    logger.error(`Failed to run pandoc: ${error instanceof Error ? error.message : String(error)}`);
    logger.error("Make sure pandoc is installed and in your PATH");
    return false;
  }
}

// Fix: Remove reference to volumeConfig outside function scope
export function generatePandocDefaultsFixed(
  coverPath: string,
  outputPath: string,
  cssFiles: string[],
  title: string,
  lang: string,
  publisher: string,
): string {
  const lines: string[] = [];

  lines.push(`epub-cover-image: ${coverPath}`);
  lines.push(`output-file: ${outputPath}`);
  lines.push("from: markdown+smart+emoji+fenced_divs+bracketed_spans");
  lines.push("to: epub3");
  lines.push("toc: true");
  lines.push("toc-depth: 2");
  lines.push("metadata:");
  lines.push(`  belongs-to-collection: ${title || "Story Collection"}`);
  lines.push(`  lang: ${lang || "en-US"}`);
  lines.push(`  publisher: ${publisher || "Various Websites"}`);

  if (cssFiles.length > 0) {
    lines.push("css:");
    for (const cssFile of cssFiles) {
      lines.push(`  - ${cssFile}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}
