/**
 * Configuration validation for HimerosPress
 *
 * Validates configuration files against expected structures,
 * checking required fields, types, and formats.
 *
 * @module
 */

import type { ValidationResult } from "../types/mod.ts";
import * as logger from "../utils/logger.ts";

/**
 * Validate base configuration structure
 *
 * Checks that base config has required fields and valid structure.
 *
 * @param data - Configuration data to validate
 * @returns Validation result with errors
 *
 * @example
 * ```typescript
 * const result = validateBaseConfig(config);
 * if (!result.valid) {
 *   console.error("Invalid base config:", result.errors);
 * }
 * ```
 */
export function validateBaseConfig(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (typeof data !== "object" || data === null) {
    return {
      valid: false,
      errors: ["Config must be an object"],
    };
  }

  const config = data as Record<string, unknown>;

  // Check volumes array (required)
  if (!("volumes" in config)) {
    errors.push("Missing required field: volumes");
  } else if (!Array.isArray(config.volumes)) {
    errors.push("Field 'volumes' must be an array");
  } else if (config.volumes.length === 0) {
    errors.push("Field 'volumes' cannot be empty");
  } else {
    // Validate each volume name
    for (let i = 0; i < config.volumes.length; i++) {
      if (typeof config.volumes[i] !== "string") {
        errors.push(`Volume at index ${i} must be a string`);
      }
    }
  }

  // Check plugins (optional array of strings)
  if ("plugins" in config) {
    if (!Array.isArray(config.plugins)) {
      errors.push("Field 'plugins' must be an array");
    } else {
      for (let i = 0; i < config.plugins.length; i++) {
        if (typeof config.plugins[i] !== "string") {
          errors.push(`Plugin at index ${i} must be a string`);
        }
      }
    }
  }

  // Check regex patterns (optional array of strings)
  if ("regex" in config) {
    if (!Array.isArray(config.regex)) {
      errors.push("Field 'regex' must be an array");
    } else {
      for (let i = 0; i < config.regex.length; i++) {
        if (typeof config.regex[i] !== "string") {
          errors.push(`Regex pattern at index ${i} must be a string`);
        }
      }
    }
  }

  // Check project metadata (optional)
  if ("project" in config && config.project !== null) {
    if (typeof config.project !== "object") {
      errors.push("Field 'project' must be an object");
    } else {
      const project = config.project as Record<string, unknown>;
      if ("name" in project && typeof project.name !== "string") {
        errors.push("Field 'project.name' must be a string");
      }
    }
  }

  // Check defaults (optional)
  if ("defaults" in config && config.defaults !== null) {
    if (typeof config.defaults !== "object") {
      errors.push("Field 'defaults' must be an object");
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate volume configuration structure
 *
 * Checks that volume config has all required fields with valid values.
 *
 * @param data - Configuration data to validate
 * @returns Validation result with errors
 *
 * @example
 * ```typescript
 * const result = validateVolumeConfig(volConfig);
 * if (!result.valid) {
 *   console.error("Invalid volume config:", result.errors);
 * }
 * ```
 */
export function validateVolumeConfig(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (typeof data !== "object" || data === null) {
    return {
      valid: false,
      errors: ["Volume config must be an object"],
    };
  }

  const config = data as Record<string, unknown>;

  // Required fields
  const requiredFields = ["name", "title", "volume", "authorStyle", "metadata"];
  for (const field of requiredFields) {
    if (!(field in config)) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  // Validate name
  if ("name" in config && typeof config.name !== "string") {
    errors.push("Field 'name' must be a string");
  }

  // Validate title
  if ("title" in config && typeof config.title !== "string") {
    errors.push("Field 'title' must be a string");
  }

  // Validate subtitle
  if ("subtitle" in config && typeof config.subtitle !== "string") {
    errors.push("Field 'subtitle' must be a string");
  }

  // Validate volume number
  if ("volume" in config) {
    if (typeof config.volume !== "number") {
      errors.push("Field 'volume' must be a number");
    } else if (config.volume < 1 || !Number.isInteger(config.volume)) {
      errors.push("Field 'volume' must be a positive integer");
    }
  }

  // Validate authorStyle
  if ("authorStyle" in config) {
    if (typeof config.authorStyle !== "string") {
      errors.push("Field 'authorStyle' must be a string");
    } else if (
      config.authorStyle !== "various" && config.authorStyle !== "single"
    ) {
      errors.push("Field 'authorStyle' must be 'various' or 'single'");
    }
  }

  // Validate author (required if authorStyle is "single")
  if ("authorStyle" in config && config.authorStyle === "single") {
    if (!("author" in config) || config.author === null) {
      errors.push("Field 'author' is required when authorStyle is 'single'");
    } else if (typeof config.author !== "string") {
      errors.push("Field 'author' must be a string");
    }
  }

  // Validate metadata object
  if ("metadata" in config) {
    if (typeof config.metadata !== "object" || config.metadata === null) {
      errors.push("Field 'metadata' must be an object");
    } else {
      const metadata = config.metadata as Record<string, unknown>;

      // Check required metadata fields
      // Note: title is at root level, creator is auto-generated, identifier is optional
      const requiredMetadata = ["lang"];
      for (const field of requiredMetadata) {
        if (!(field in metadata)) {
          errors.push(`Missing required metadata field: ${field}`);
        } else if (typeof metadata[field] !== "string") {
          errors.push(`Metadata field '${field}' must be a string`);
        }
      }

      // Validate date if present
      if ("date" in metadata) {
        if (typeof metadata.date !== "string") {
          errors.push("Metadata field 'date' must be a string");
        } else {
          // Check ISO date format (YYYY-MM-DD or YYYY-MM or YYYY)
          if (!/^\d{4}(-\d{2})?(-\d{2})?$/.test(metadata.date)) {
            errors.push(
              "Metadata field 'date' must be in ISO format (YYYY-MM-DD)",
            );
          }
        }
      }
    }
  }

  // Validate checksum (optional)
  if ("checksum" in config && config.checksum !== null) {
    if (typeof config.checksum !== "string") {
      errors.push("Field 'checksum' must be a string");
    }
  }

  // Validate plugins (optional)
  if ("plugins" in config && config.plugins !== null) {
    if (typeof config.plugins !== "object") {
      errors.push("Field 'plugins' must be an object");
    } else {
      const plugins = config.plugins as Record<string, unknown>;

      if ("parsers" in plugins) {
        if (!Array.isArray(plugins.parsers)) {
          errors.push("Field 'plugins.parsers' must be an array");
        } else {
          for (let i = 0; i < plugins.parsers.length; i++) {
            if (typeof plugins.parsers[i] !== "string") {
              errors.push(`Parser at index ${i} must be a string`);
            }
          }
        }
      }

      if ("regex" in plugins) {
        if (!Array.isArray(plugins.regex)) {
          errors.push("Field 'plugins.regex' must be an array");
        } else {
          for (let i = 0; i < plugins.regex.length; i++) {
            if (typeof plugins.regex[i] !== "string") {
              errors.push(`Regex plugin at index ${i} must be a string`);
            }
          }
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate story metadata structure
 *
 * Checks that story metadata has required fields and valid formats.
 *
 * @param data - Metadata to validate
 * @returns Validation result with errors
 *
 * @example
 * ```typescript
 * const result = validateStoryMetadata(metadata);
 * if (!result.valid) {
 *   console.error("Invalid story metadata:", result.errors);
 * }
 * ```
 */
export function validateStoryMetadata(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (typeof data !== "object" || data === null) {
    return {
      valid: false,
      errors: ["Story metadata must be an object"],
    };
  }

  const metadata = data as Record<string, unknown>;

  // Required fields
  const requiredFields = ["url", "addedAt"];
  for (const field of requiredFields) {
    if (!(field in metadata)) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  // Validate URL
  if ("url" in metadata) {
    if (typeof metadata.url !== "string") {
      errors.push("Field 'url' must be a string");
    } else {
      try {
        new URL(metadata.url);
      } catch {
        errors.push("Field 'url' must be a valid URL");
      }
    }
  }

  // Validate dates (ISO format)
  const dateFields = ["addedAt", "updatedAt", "publicationDate"];
  for (const field of dateFields) {
    if (field in metadata && metadata[field] !== null) {
      if (typeof metadata[field] !== "string") {
        errors.push(`Field '${field}' must be a string`);
      } else {
        const dateStr = metadata[field] as string;
        // Check ISO date format (YYYY-MM-DD)
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          errors.push(`Field '${field}' must be in ISO format (YYYY-MM-DD)`);
        }
      }
    }
  }

  // Validate optional string fields
  const stringFields = [
    "title",
    "author",
    "shortSummary",
    "longSummary",
    "customSummary",
    "category",
    "titleImage",
  ];
  for (const field of stringFields) {
    if (field in metadata && metadata[field] !== null) {
      if (typeof metadata[field] !== "string") {
        errors.push(`Field '${field}' must be a string`);
      }
    }
  }

  // Validate tags (array of strings)
  if ("tags" in metadata && metadata.tags !== null) {
    if (!Array.isArray(metadata.tags)) {
      errors.push("Field 'tags' must be an array");
    } else {
      for (let i = 0; i < metadata.tags.length; i++) {
        if (typeof metadata.tags[i] !== "string") {
          errors.push(`Tag at index ${i} must be a string`);
        }
      }
    }
  }

  // Validate patterns (array of strings)
  if ("patterns" in metadata && metadata.patterns !== null) {
    if (!Array.isArray(metadata.patterns)) {
      errors.push("Field 'patterns' must be an array");
    } else {
      for (let i = 0; i < metadata.patterns.length; i++) {
        if (typeof metadata.patterns[i] !== "string") {
          errors.push(`Pattern at index ${i} must be a string`);
        }
      }
    }
  }

  // Validate spokenVerbs (array of strings)
  if ("spokenVerbs" in metadata && metadata.spokenVerbs !== null) {
    if (!Array.isArray(metadata.spokenVerbs)) {
      errors.push("Field 'spokenVerbs' must be an array");
    } else {
      for (let i = 0; i < metadata.spokenVerbs.length; i++) {
        if (typeof metadata.spokenVerbs[i] !== "string") {
          errors.push(`Spoken verb at index ${i} must be a string`);
        }
      }
    }
  }

  // Validate sections (array of [string, string] pairs)
  if ("sections" in metadata && metadata.sections !== null) {
    if (!Array.isArray(metadata.sections)) {
      errors.push("Field 'sections' must be an array");
    } else {
      for (let i = 0; i < metadata.sections.length; i++) {
        const section = metadata.sections[i];
        if (!Array.isArray(section) || section.length !== 2) {
          errors.push(`Section at index ${i} must be a [string, string] pair`);
        } else if (
          typeof section[0] !== "string" || typeof section[1] !== "string"
        ) {
          errors.push(
            `Section at index ${i} must contain two strings [first, next]`,
          );
        }
      }
    }
  }

  // Validate breaks (array of [string, string] pairs)
  if ("breaks" in metadata && metadata.breaks !== null) {
    if (!Array.isArray(metadata.breaks)) {
      errors.push("Field 'breaks' must be an array");
    } else {
      for (let i = 0; i < metadata.breaks.length; i++) {
        const brk = metadata.breaks[i];
        if (!Array.isArray(brk) || brk.length !== 2) {
          errors.push(`Break at index ${i} must be a [string, string] pair`);
        } else if (typeof brk[0] !== "string" || typeof brk[1] !== "string") {
          errors.push(
            `Break at index ${i} must contain two strings [first, next]`,
          );
        }
      }
    }
  }

  // Validate joins (array of [string, string] pairs)
  if ("joins" in metadata && metadata.joins !== null) {
    if (!Array.isArray(metadata.joins)) {
      errors.push("Field 'joins' must be an array");
    } else {
      for (let i = 0; i < metadata.joins.length; i++) {
        const join = metadata.joins[i];
        if (!Array.isArray(join) || join.length !== 2) {
          errors.push(`Join at index ${i} must be a [string, string] pair`);
        } else if (
          typeof join[0] !== "string" || typeof join[1] !== "string"
        ) {
          errors.push(
            `Join at index ${i} must contain two strings [first, second]`,
          );
        }
      }
    }
  }

  // Validate images (array of image blocks)
  if ("images" in metadata && metadata.images !== null) {
    if (!Array.isArray(metadata.images)) {
      errors.push("Field 'images' must be an array");
    } else {
      for (let i = 0; i < metadata.images.length; i++) {
        const img = metadata.images[i];
        if (typeof img !== "object" || img === null) {
          errors.push(`Image block at index ${i} must be an object`);
          continue;
        }

        const imgObj = img as Record<string, unknown>;

        // Validate first and next strings
        if (!("first" in imgObj)) {
          errors.push(`Image block at index ${i} missing 'first' field`);
        } else if (typeof imgObj.first !== "string") {
          errors.push(`Image block at index ${i} 'first' must be a string`);
        }

        if (!("next" in imgObj)) {
          errors.push(`Image block at index ${i} missing 'next' field`);
        } else if (typeof imgObj.next !== "string") {
          errors.push(`Image block at index ${i} 'next' must be a string`);
        }

        // Validate images array
        if (!("images" in imgObj)) {
          errors.push(`Image block at index ${i} missing 'images' field`);
        } else if (!Array.isArray(imgObj.images)) {
          errors.push(`Image block at index ${i} 'images' must be an array`);
        } else {
          for (let j = 0; j < imgObj.images.length; j++) {
            if (typeof imgObj.images[j] !== "string") {
              errors.push(
                `Image at index ${i}.${j} must be a string (filename)`,
              );
            }
          }
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate and print errors
 *
 * Helper function to validate config and log errors if invalid.
 *
 * @param data - Data to validate
 * @param validator - Validation function
 * @param name - Config name for error messages
 * @returns true if valid
 *
 * @example
 * ```typescript
 * if (!validateAndPrint(config, validateBaseConfig, "base config")) {
 *   Deno.exit(1);
 * }
 * ```
 */
export function validateAndPrint(
  data: unknown,
  validator: (data: unknown) => ValidationResult,
  name: string,
): boolean {
  const result = validator(data);

  if (!result.valid) {
    logger.error(`Invalid ${name}:`);
    for (const error of result.errors) {
      logger.error(`  - ${error}`);
    }
    return false;
  }

  return true;
}
