/**
 * Configuration management for HimerosPress
 *
 * Central export point for configuration loading, validation, and management.
 *
 * @module
 */

// Loader functions
export {
  ensureProjectInitialized,
  isProjectInitialized,
  loadAllVolumeConfigs,
  loadBaseConfig,
  loadStoryMetadata,
  loadStoryMetadataOrDefault,
  loadVolumeConfig,
  saveBaseConfig,
  saveStoryMetadata,
  saveVolumeConfig,
  updateStoryMetadata,
  updateVolumeConfig,
} from "./loader.ts";

// Validator functions
export {
  validateAndPrint,
  validateBaseConfig,
  validateStoryMetadata,
  validateVolumeConfig,
} from "./validator.ts";
