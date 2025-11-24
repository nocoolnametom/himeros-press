/**
 * Init command - Initialize a new volume or project
 *
 * Creates volume directory structure and configuration files.
 *
 * @module
 */

import { join } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import type { BaseConfig, VolumeConfig } from "../types/config.ts";
import { saveYaml, loadYamlOrDefault } from "../utils/yaml.ts";
import { ensureDir, getBaseConfigPath, getVolumeConfigPath } from "../utils/paths.ts";
import * as logger from "../utils/logger.ts";

/**
 * Init command implementation
 */
export const initCommand: Command = {
  name: "init",
  description: "Initialize a new volume or project",
  usage: "init [volume] [options]",
  aliases: ["i"],
  options: [
    {
      flag: "title",
      short: "t",
      description: "Volume title",
      type: "string",
    },
    {
      flag: "subtitle",
      short: "s",
      description: "Volume subtitle",
      type: "string",
    },
    {
      flag: "volume",
      short: "v",
      description: "Volume number",
      type: "number",
      default: 1,
    },
    {
      flag: "author-style",
      description: "Author organization style (various or single)",
      type: "string",
      choices: ["various", "single"],
      default: "various",
    },
    {
      flag: "author",
      short: "a",
      description: "Author name (for single-author volumes)",
      type: "string",
    },
    {
      flag: "project",
      short: "p",
      description: "Project name (for new projects)",
      type: "string",
    },
    {
      flag: "force",
      short: "f",
      description: "Overwrite existing files",
      type: "boolean",
      default: false,
    },
  ],
  examples: [
    "init vol01 --title \"My Collection\" --subtitle \"Volume One\"",
    "init vol01 --author-style single --author \"John Doe\"",
    "init vol01 --project \"My EPUB Collection\"",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    // Determine volume name
    const volumeName = args[0] || "vol01";
    const projectRoot = Deno.cwd();

    logger.info(`Initializing volume: ${volumeName}`);

    // Check if base config exists
    const baseConfigPath = getBaseConfigPath(projectRoot);
    const baseConfigExists = await exists(baseConfigPath);

    if (!baseConfigExists) {
      // Initialize new project
      const projectName = options.project as string ||
        "My EPUB Collection";

      logger.info("No base config found. Initializing new project...");
      logger.info(`Project name: ${projectName}`);

      const baseConfig: BaseConfig = {
        project: {
          name: projectName,
        },
        volumes: [volumeName],
        regex: [],
        plugins: [],
        defaults: {
          metadata: {
            lang: "en-US",
            publisher: projectName,
          },
        },
      };

      await saveYaml(baseConfigPath, baseConfig);
      logger.success(`Created base config: ${baseConfigPath}`);
    } else {
      // Update existing base config to include new volume
      logger.info("Found existing base config");

      const baseConfig = await loadYamlOrDefault<BaseConfig>(
        baseConfigPath,
        { volumes: [] },
      );

      if (!baseConfig.volumes.includes(volumeName)) {
        baseConfig.volumes.push(volumeName);
        await saveYaml(baseConfigPath, baseConfig);
        logger.info(`Added ${volumeName} to base config`);
      } else {
        logger.info(`Volume ${volumeName} already in base config`);
      }
    }

    // Create volume directory
    const volumeDir = join(projectRoot, volumeName);
    const volumeConfigPath = getVolumeConfigPath(projectRoot, volumeName);

    // Check if volume config already exists
    if (await exists(volumeConfigPath) && !options.force) {
      logger.error(
        `Volume config already exists: ${volumeConfigPath}`,
      );
      logger.info("Use --force to overwrite");
      return ExitCode.Error;
    }

    // Create volume directory
    await ensureDir(volumeDir);
    logger.success(`Created volume directory: ${volumeDir}`);

    // Determine volume config values
    const volumeNumber = (options.volume as number) || 1;
    const title = (options.title as string) ||
      `Collection Volume ${volumeNumber}`;
    const subtitle = (options.subtitle as string) || "";
    const authorStyle = (options["author-style"] as "various" | "single") ||
      "various";
    const author = (options.author as string) || null;

    // Create volume config
    const volumeConfig: VolumeConfig = {
      name: volumeName,
      title,
      subtitle,
      volume: volumeNumber,
      authorStyle,
      author,
      metadata: {
        lang: "en-US",
        publisher: "Self-Published",
      },
      resources: {},
    };

    await saveYaml(volumeConfigPath, volumeConfig);
    logger.success(`Created volume config: ${volumeConfigPath}`);

    // Create example directories based on author style
    if (authorStyle === "various") {
      const exampleAuthor = join(volumeDir, "Example_Author");
      await ensureDir(exampleAuthor);
      logger.info(`Created example author directory: ${exampleAuthor}`);

      // Create README
      const readmePath = join(exampleAuthor, "README.md");
      await Deno.writeTextFile(
        readmePath,
        `# Example Author

Place story files in this directory:
- story-name.md (story content in markdown)
- story-name.yaml (story metadata)

Delete this directory when you're ready to add real stories.
`,
      );
      logger.info(`Created README: ${readmePath}`);
    }

    // Summary
    logger.success("\n✓ Volume initialized successfully");
    logger.success(`  Volume: ${volumeName}`);
    logger.success(`  Title: ${title}`);
    if (subtitle) {
      logger.success(`  Subtitle: ${subtitle}`);
    }
    logger.success(`  Author style: ${authorStyle}`);
    if (author) {
      logger.success(`  Author: ${author}`);
    }
    logger.info("\nNext steps:");
    logger.info(`  1. Review config: ${volumeConfigPath}`);
    logger.info(`  2. Add stories: himeros-press add <url> --volume ${volumeName}`);
    logger.info(`  3. Build EPUB: himeros-press build ${volumeName}`);

    return ExitCode.Success;
  },
};
