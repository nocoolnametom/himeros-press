/**
 * Configuration loader for HimerosPress
 *
 * Loads and parses configuration files from the project directory,
 * merging defaults and validating structure.
 *
 * @module
 */

import type {
  BaseConfig,
  StoryMetadata,
  VolumeConfig,
} from "../types/mod.ts";
import * as logger from "../utils/logger.ts";
import * as paths from "../utils/paths.ts";
import * as yaml from "../utils/yaml.ts";
import {
  validateAndPrint,
  validateBaseConfig,
  validateStoryMetadata,
  validateVolumeConfig,
} from "./validator.ts";

/**
 * Load base configuration
 *
 * Loads and validates the base himeros.conf file from the project root.
 *
 * @param projectRoot - Project root directory
 * @param validate - Whether to validate config (default: true)
 * @returns Base configuration
 * @throws Error if config doesn't exist or is invalid
 *
 * @example
 * ```typescript
 * const config = await loadBaseConfig("/home/user/my-book");
 * console.log("Volumes:", config.volumes);
 * ```
 */
export async function loadBaseConfig(
  projectRoot: string,
  validate = true,
): Promise<BaseConfig> {
  const configPath = paths.getBaseConfigPath(projectRoot);

  logger.debug(`Loading base config from ${configPath}`);

  const config = await yaml.loadYaml<BaseConfig>(configPath);

  if (validate && !validateAndPrint(config, validateBaseConfig, "base config")) {
    throw new Error(`Invalid base config at ${configPath}`);
  }

  logger.debug("Base config loaded successfully");

  return config;
}

/**
 * Load volume configuration
 *
 * Loads and validates a volume himeros.conf file, merging defaults from base config.
 *
 * @param projectRoot - Project root directory
 * @param volumeName - Volume name (e.g., "vol1")
 * @param baseConfig - Base config to merge defaults from (optional)
 * @param validate - Whether to validate config (default: true)
 * @returns Volume configuration
 * @throws Error if config doesn't exist or is invalid
 *
 * @example
 * ```typescript
 * const volConfig = await loadVolumeConfig("/home/user/my-book", "vol1", baseConfig);
 * console.log("Title:", volConfig.title);
 * ```
 */
export async function loadVolumeConfig(
  projectRoot: string,
  volumeName: string,
  baseConfig?: BaseConfig,
  validate = true,
): Promise<VolumeConfig> {
  const configPath = paths.getVolumeConfigPath(projectRoot, volumeName);

  logger.debug(`Loading volume config from ${configPath}`);

  let config = await yaml.loadYaml<VolumeConfig>(configPath);

  // Merge defaults from base config if provided
  // Defaults should be overridden by volume-specific values
  if (baseConfig?.defaults) {
    logger.debug("Merging defaults from base config");

    // Deep merge: defaults first, then volume config overrides
    if (baseConfig.defaults.metadata) {
      const mergedMetadata = yaml.deepMerge(
        baseConfig.defaults.metadata,
        config.metadata || {},
      );
      config.metadata = mergedMetadata;
    }

    if (baseConfig.defaults.resources) {
      const mergedResources = yaml.deepMerge(
        baseConfig.defaults.resources,
        config.resources || {},
      );
      config.resources = mergedResources;
    }
  }

  if (
    validate &&
    !validateAndPrint(config, validateVolumeConfig, `volume config (${volumeName})`)
  ) {
    throw new Error(`Invalid volume config at ${configPath}`);
  }

  logger.debug("Volume config loaded successfully");

  return config;
}

/**
 * Load all volume configurations
 *
 * Loads configs for all volumes listed in base config.
 *
 * @param projectRoot - Project root directory
 * @param baseConfig - Base configuration
 * @param validate - Whether to validate configs (default: true)
 * @returns Map of volume name to config
 *
 * @example
 * ```typescript
 * const volumes = await loadAllVolumeConfigs("/home/user/my-book", baseConfig);
 * for (const [name, config] of volumes) {
 *   console.log(`${name}: ${config.title}`);
 * }
 * ```
 */
export async function loadAllVolumeConfigs(
  projectRoot: string,
  baseConfig: BaseConfig,
  validate = true,
): Promise<Map<string, VolumeConfig>> {
  const volumes = new Map<string, VolumeConfig>();

  logger.info(`Loading configs for ${baseConfig.volumes.length} volumes`);

  for (const volumeName of baseConfig.volumes) {
    try {
      const config = await loadVolumeConfig(
        projectRoot,
        volumeName,
        baseConfig,
        validate,
      );
      volumes.set(volumeName, config);
      logger.debug(`Loaded ${volumeName}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to load ${volumeName}: ${message}`);
      throw error;
    }
  }

  logger.info(`Successfully loaded ${volumes.size} volume configs`);

  return volumes;
}

/**
 * Load story metadata
 *
 * Loads and validates story metadata file.
 *
 * @param storyPath - Path to story file (.md or .yaml)
 * @param validate - Whether to validate metadata (default: true)
 * @returns Story metadata
 * @throws Error if metadata doesn't exist or is invalid
 *
 * @example
 * ```typescript
 * const metadata = await loadStoryMetadata("./vol1/Author/story.yaml");
 * console.log("Story URL:", metadata.url);
 * ```
 */
export async function loadStoryMetadata(
  storyPath: string,
  validate = true,
): Promise<StoryMetadata> {
  // If path is .md, change to .yaml
  let metadataPath = storyPath;
  if (storyPath.endsWith(".md")) {
    metadataPath = storyPath.replace(/\.md$/, ".yaml");
  }

  logger.debug(`Loading story metadata from ${metadataPath}`);

  const metadata = await yaml.loadYaml<StoryMetadata>(metadataPath);

  if (
    validate &&
    !validateAndPrint(metadata, validateStoryMetadata, `story metadata (${metadataPath})`)
  ) {
    throw new Error(`Invalid story metadata at ${metadataPath}`);
  }

  logger.debug("Story metadata loaded successfully");

  return metadata;
}

/**
 * Load story metadata or return empty default
 *
 * Attempts to load metadata, but returns a minimal valid metadata if file doesn't exist.
 *
 * @param storyPath - Path to story file (.md or .yaml)
 * @param url - Story URL for default metadata
 * @param validate - Whether to validate metadata (default: true)
 * @returns Story metadata
 *
 * @example
 * ```typescript
 * const metadata = await loadStoryMetadataOrDefault(
 *   "./vol1/Author/story.yaml",
 *   "https://example.com/story"
 * );
 * ```
 */
export async function loadStoryMetadataOrDefault(
  storyPath: string,
  url: string,
  validate = true,
): Promise<StoryMetadata> {
  try {
    return await loadStoryMetadata(storyPath, validate);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("not found")) {
      logger.debug(`Metadata not found, returning default for ${storyPath}`);
      return {
        url,
        addedAt: new Date().toISOString().split("T")[0],
      };
    }
    throw error;
  }
}

/**
 * Save story metadata
 *
 * Saves story metadata to YAML file.
 *
 * @param storyPath - Path to story file (.md or .yaml)
 * @param metadata - Story metadata to save
 *
 * @example
 * ```typescript
 * await saveStoryMetadata("./vol1/Author/story.md", {
 *   url: "https://example.com/story",
 *   addedAt: "2024-01-01",
 * });
 * ```
 */
export async function saveStoryMetadata(
  storyPath: string,
  metadata: StoryMetadata,
): Promise<void> {
  // If path is .md, change to .yaml
  let metadataPath = storyPath;
  if (storyPath.endsWith(".md")) {
    metadataPath = storyPath.replace(/\.md$/, ".yaml");
  }

  logger.debug(`Saving story metadata to ${metadataPath}`);

  await yaml.saveYaml(metadataPath, metadata, {
    indent: 2,
    lineWidth: 80,
    sortKeys: false,
  });

  logger.debug("Story metadata saved successfully");
}

/**
 * Update story metadata
 *
 * Loads existing metadata, merges updates, and saves.
 *
 * @param storyPath - Path to story file (.md or .yaml)
 * @param updates - Metadata fields to update
 * @returns Updated metadata
 *
 * @example
 * ```typescript
 * const updated = await updateStoryMetadata("./vol1/Author/story.md", {
 *   updatedAt: "2024-01-15",
 *   patterns: [...existingPatterns, "s/foo/bar/g"]
 * });
 * ```
 */
export async function updateStoryMetadata(
  storyPath: string,
  updates: Partial<StoryMetadata>,
): Promise<StoryMetadata> {
  // If path is .md, change to .yaml
  let metadataPath = storyPath;
  if (storyPath.endsWith(".md")) {
    metadataPath = storyPath.replace(/\.md$/, ".yaml");
  }

  logger.debug(`Updating story metadata at ${metadataPath}`);

  const existing = await loadStoryMetadata(storyPath, false);
  const merged = yaml.deepMerge(existing, updates);

  await saveStoryMetadata(storyPath, merged);

  logger.debug("Story metadata updated successfully");

  return merged;
}

/**
 * Save volume configuration
 *
 * Saves volume config to YAML file.
 *
 * @param projectRoot - Project root directory
 * @param volumeName - Volume name
 * @param config - Volume configuration to save
 *
 * @example
 * ```typescript
 * await saveVolumeConfig("/home/user/my-book", "vol1", volConfig);
 * ```
 */
export async function saveVolumeConfig(
  projectRoot: string,
  volumeName: string,
  config: VolumeConfig,
): Promise<void> {
  const configPath = paths.getVolumeConfigPath(projectRoot, volumeName);

  logger.debug(`Saving volume config to ${configPath}`);

  await yaml.saveYaml(configPath, config, {
    indent: 2,
    lineWidth: 80,
    sortKeys: false,
  });

  logger.debug("Volume config saved successfully");
}

/**
 * Update volume configuration
 *
 * Loads existing config, merges updates, and saves.
 *
 * @param projectRoot - Project root directory
 * @param volumeName - Volume name
 * @param updates - Config fields to update
 * @returns Updated configuration
 *
 * @example
 * ```typescript
 * const updated = await updateVolumeConfig("/home/user/my-book", "vol1", {
 *   checksum: "abc123def456"
 * });
 * ```
 */
export async function updateVolumeConfig(
  projectRoot: string,
  volumeName: string,
  updates: Partial<VolumeConfig>,
): Promise<VolumeConfig> {
  logger.debug(`Updating volume config for ${volumeName}`);

  const existing = await loadVolumeConfig(projectRoot, volumeName, undefined, false);
  const merged = yaml.deepMerge(existing, updates);

  await saveVolumeConfig(projectRoot, volumeName, merged);

  logger.debug("Volume config updated successfully");

  return merged;
}

/**
 * Save base configuration
 *
 * Saves base config to YAML file.
 *
 * @param projectRoot - Project root directory
 * @param config - Base configuration to save
 *
 * @example
 * ```typescript
 * await saveBaseConfig("/home/user/my-book", baseConfig);
 * ```
 */
export async function saveBaseConfig(
  projectRoot: string,
  config: BaseConfig,
): Promise<void> {
  const configPath = paths.getBaseConfigPath(projectRoot);

  logger.debug(`Saving base config to ${configPath}`);

  await yaml.saveYaml(configPath, config, {
    indent: 2,
    lineWidth: 80,
    sortKeys: false,
  });

  logger.debug("Base config saved successfully");
}

/**
 * Check if project is initialized
 *
 * Checks if the project root has a valid himeros.conf file.
 *
 * @param projectRoot - Project root directory (default: current directory)
 * @returns true if project is initialized
 *
 * @example
 * ```typescript
 * if (!await isProjectInitialized()) {
 *   console.error("Not in a himeros-press project");
 *   Deno.exit(1);
 * }
 * ```
 */
export async function isProjectInitialized(
  projectRoot: string = Deno.cwd(),
): Promise<boolean> {
  const configPath = paths.getBaseConfigPath(projectRoot);
  return await paths.isFile(configPath);
}

/**
 * Ensure project is initialized
 *
 * Checks if project is initialized and exits with error if not.
 *
 * @param projectRoot - Project root directory (default: current directory)
 * @throws Error if project is not initialized
 *
 * @example
 * ```typescript
 * await ensureProjectInitialized();
 * // Project is initialized, continue...
 * ```
 */
export async function ensureProjectInitialized(
  projectRoot: string = Deno.cwd(),
): Promise<void> {
  if (!await isProjectInitialized(projectRoot)) {
    throw new Error(
      `Not in a himeros-press project. Run 'himeros-press init' to create a new project.`,
    );
  }
}
