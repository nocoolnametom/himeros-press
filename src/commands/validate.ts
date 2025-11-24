/**
 * Validate command - Validate configuration files and story metadata
 *
 * Checks for common errors and inconsistencies in configs and metadata.
 *
 * @module
 */

import { join } from "@std/path";
import { exists } from "@std/fs";
import type { Command, ParsedOptions } from "../types/command.ts";
import { ExitCode } from "../types/command.ts";
import type { BaseConfig, VolumeConfig, StoryMetadata } from "../types/config.ts";
import { loadYaml } from "../utils/yaml.ts";
import { getBaseConfigPath, getVolumeConfigPath, isDirectory, isFile } from "../utils/paths.ts";
import * as logger from "../utils/logger.ts";

interface ValidationError {
  file: string;
  error: string;
  level: "error" | "warning";
}

/**
 * Validate command implementation
 */
export const validateCommand: Command = {
  name: "validate",
  description: "Validate configuration files and metadata",
  usage: "validate [volume] [options]",
  aliases: ["check", "lint"],
  options: [
    {
      flag: "strict",
      short: "s",
      description: "Treat warnings as errors",
      type: "boolean",
      default: false,
    },
    {
      flag: "fix",
      short: "f",
      description: "Auto-fix common issues",
      type: "boolean",
      default: false,
    },
  ],
  examples: [
    "validate",
    "validate vol01",
    "validate --strict",
    "validate vol01 --fix",
  ],
  action: async (args: string[], options: ParsedOptions): Promise<number> => {
    const projectRoot = Deno.cwd();
    const volumeName = args[0];
    const strict = options.strict as boolean || false;
    const errors: ValidationError[] = [];
    const warnings: ValidationError[] = [];

    logger.info("Validating configuration...\n");

    // Validate base config
    const baseConfigPath = getBaseConfigPath(projectRoot);
    if (!(await exists(baseConfigPath))) {
      errors.push({
        file: baseConfigPath,
        error: "Base config file not found. Run 'init' to create it.",
        level: "error",
      });
    } else {
      try {
        const baseConfig = await loadYaml<BaseConfig>(baseConfigPath);

        // Check required fields
        if (!baseConfig.volumes || baseConfig.volumes.length === 0) {
          errors.push({
            file: baseConfigPath,
            error: "No volumes defined in base config",
            level: "error",
          });
        }

        // Check volume directories exist
        if (baseConfig.volumes) {
          for (const vol of baseConfig.volumes) {
            const volDir = join(projectRoot, vol);
            if (!(await isDirectory(volDir))) {
              warnings.push({
                file: baseConfigPath,
                error: `Volume directory does not exist: ${vol}`,
                level: "warning",
              });
            }
          }
        }

        logger.info(`✓ Base config: ${baseConfigPath}`);
      } catch (error) {
        errors.push({
          file: baseConfigPath,
          error: `Failed to parse YAML: ${error instanceof Error ? error.message : String(error)}`,
          level: "error",
        });
      }
    }

    // Get volumes to validate
    let volumesToValidate: string[] = [];
    if (volumeName) {
      volumesToValidate = [volumeName];
    } else if (await exists(baseConfigPath)) {
      try {
        const baseConfig = await loadYaml<BaseConfig>(baseConfigPath);
        volumesToValidate = baseConfig.volumes || [];
      } catch {
        // Already reported above
      }
    }

    // Validate each volume
    for (const vol of volumesToValidate) {
      await validateVolume(projectRoot, vol, errors, warnings);
    }

    // Report results
    logger.blank();
    if (errors.length === 0 && warnings.length === 0) {
      logger.success("✓ No issues found");
      return ExitCode.Success;
    }

    // Show warnings
    if (warnings.length > 0) {
      logger.warn(`Found ${warnings.length} warning(s):`);
      for (const warning of warnings) {
        logger.warn(`  ${warning.file}`);
        logger.warn(`    ${warning.error}`);
      }
      logger.blank();
    }

    // Show errors
    if (errors.length > 0) {
      logger.error(`Found ${errors.length} error(s):`);
      for (const error of errors) {
        logger.error(`  ${error.file}`);
        logger.error(`    ${error.error}`);
      }
      logger.blank();
      return ExitCode.Error;
    }

    // In strict mode, warnings count as errors
    if (strict && warnings.length > 0) {
      logger.error("Validation failed (strict mode)");
      return ExitCode.Error;
    }

    return ExitCode.Success;
  },
};

/**
 * Validate a single volume
 */
async function validateVolume(
  projectRoot: string,
  volumeName: string,
  errors: ValidationError[],
  warnings: ValidationError[],
): Promise<void> {
  const volumeDir = join(projectRoot, volumeName);
  const volumeConfigPath = getVolumeConfigPath(projectRoot, volumeName);

  logger.info(`\nValidating volume: ${volumeName}`);

  // Check volume directory exists
  if (!(await isDirectory(volumeDir))) {
    errors.push({
      file: volumeDir,
      error: "Volume directory does not exist",
      level: "error",
    });
    return;
  }

  // Check volume config exists
  if (!(await exists(volumeConfigPath))) {
    errors.push({
      file: volumeConfigPath,
      error: "Volume config file not found",
      level: "error",
    });
    return;
  }

  // Parse volume config
  let volumeConfig: VolumeConfig;
  try {
    volumeConfig = await loadYaml<VolumeConfig>(volumeConfigPath);
  } catch (error) {
    errors.push({
      file: volumeConfigPath,
      error: `Failed to parse YAML: ${error instanceof Error ? error.message : String(error)}`,
      level: "error",
    });
    return;
  }

  // Validate required fields
  if (!volumeConfig.title) {
    errors.push({
      file: volumeConfigPath,
      error: "Missing required field: title",
      level: "error",
    });
  }

  if (!volumeConfig.authorStyle) {
    errors.push({
      file: volumeConfigPath,
      error: "Missing required field: authorStyle",
      level: "error",
    });
  }

  if (volumeConfig.authorStyle === "single" && !volumeConfig.author) {
    warnings.push({
      file: volumeConfigPath,
      error: "Single-author volume but no author specified",
      level: "warning",
    });
  }

  logger.info(`  ✓ Volume config: ${volumeConfigPath}`);

  // Validate stories
  await validateStories(volumeDir, volumeConfigPath, errors, warnings);
}

/**
 * Validate stories in a volume
 */
async function validateStories(
  volumeDir: string,
  volumeConfigPath: string,
  errors: ValidationError[],
  warnings: ValidationError[],
): Promise<void> {
  let storyCount = 0;
  const seriesMap = new Map<string, number[]>();

  // Scan volume directory for author directories
  try {
    for await (const authorEntry of Deno.readDir(volumeDir)) {
      if (!authorEntry.isDirectory) continue;
      if (authorEntry.name.startsWith(".")) continue;
      if (authorEntry.name === "resources") continue;

      const authorDir = join(volumeDir, authorEntry.name);

      // Scan author directory for stories
      for await (const fileEntry of Deno.readDir(authorDir)) {
        if (!fileEntry.isFile) continue;

        const fileName = fileEntry.name;

        // Check for story files
        if (fileName.endsWith(".md")) {
          const baseName = fileName.replace(/\.md$/, "");
          const mdPath = join(authorDir, fileName);
          const yamlPath = join(authorDir, `${baseName}.yaml`);

          storyCount++;

          // Check for corresponding YAML file
          if (!(await isFile(yamlPath))) {
            warnings.push({
              file: mdPath,
              error: "Missing metadata file (story.yaml)",
              level: "warning",
            });
            continue;
          }

          // Validate story metadata
          try {
            const metadata = await loadYaml<StoryMetadata>(yamlPath);

            // Check required fields
            if (!metadata.url) {
              errors.push({
                file: yamlPath,
                error: "Missing required field: url",
                level: "error",
              });
            }

            if (!metadata.addedAt) {
              errors.push({
                file: yamlPath,
                error: "Missing required field: addedAt",
                level: "error",
              });
            } else if (!/^\d{4}-\d{2}-\d{2}$/.test(metadata.addedAt)) {
              errors.push({
                file: yamlPath,
                error: `Invalid date format: addedAt (expected YYYY-MM-DD)`,
                level: "error",
              });
            }

            // Check series consistency
            if (metadata.series) {
              const seriesName = metadata.series;
              const seriesNumber = metadata.seriesNumber || 1;

              if (!seriesMap.has(seriesName)) {
                seriesMap.set(seriesName, []);
              }
              seriesMap.get(seriesName)!.push(seriesNumber);
            }
          } catch (error) {
            errors.push({
              file: yamlPath,
              error: `Failed to parse YAML: ${error instanceof Error ? error.message : String(error)}`,
              level: "error",
            });
          }
        }
      }
    }
  } catch (error) {
    errors.push({
      file: volumeDir,
      error: `Failed to read directory: ${error instanceof Error ? error.message : String(error)}`,
      level: "error",
    });
    return;
  }

  logger.info(`  ✓ Found ${storyCount} stories`);

  // Validate series numbering
  for (const [seriesName, numbers] of seriesMap.entries()) {
    const sorted = numbers.sort((a, b) => a - b);
    const unique = [...new Set(sorted)];

    // Check for duplicates
    if (sorted.length !== unique.length) {
      warnings.push({
        file: volumeConfigPath,
        error: `Series "${seriesName}" has duplicate numbers`,
        level: "warning",
      });
    }

    // Check for gaps
    for (let i = 0; i < unique.length - 1; i++) {
      if (unique[i + 1] - unique[i] > 1) {
        warnings.push({
          file: volumeConfigPath,
          error: `Series "${seriesName}" has gaps in numbering (${unique[i]} -> ${unique[i + 1]})`,
          level: "warning",
        });
      }
    }

    logger.info(`  ✓ Series "${seriesName}": ${unique.length} stories`);
  }
}
