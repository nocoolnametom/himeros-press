/**
 * YAML utilities for HimerosPress
 *
 * Provides functions for loading, saving, and validating YAML files.
 * Uses @std/yaml for parsing with error handling and validation.
 *
 * @module
 */

import { parse, stringify } from "@std/yaml";
import { exists } from "@std/fs";
import * as logger from "./logger.ts";

/**
 * Load and parse a YAML file
 *
 * @param path - Path to YAML file
 * @returns Parsed YAML data
 * @throws Error if file doesn't exist or parsing fails
 *
 * @example
 * ```typescript
 * const config = await loadYaml<BaseConfig>("./himeros.conf");
 * ```
 */
export async function loadYaml<T = unknown>(path: string): Promise<T> {
  if (!await exists(path)) {
    throw new Error(`YAML file not found: ${path}`);
  }

  try {
    const content = await Deno.readTextFile(path);
    const data = parse(content);

    if (data === undefined || data === null) {
      throw new Error("YAML file is empty or invalid");
    }

    return data as T;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to parse YAML file ${path}: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Load YAML file if it exists, otherwise return default
 *
 * @param path - Path to YAML file
 * @param defaultValue - Default value if file doesn't exist
 * @returns Parsed YAML data or default
 *
 * @example
 * ```typescript
 * const config = await loadYamlOrDefault<BaseConfig>("./himeros.conf", {
 *   volumes: [],
 * });
 * ```
 */
export async function loadYamlOrDefault<T>(
  path: string,
  defaultValue: T,
): Promise<T> {
  try {
    return await loadYaml<T>(path);
  } catch {
    return defaultValue;
  }
}

/**
 * Save data to a YAML file
 *
 * @param path - Path to save to
 * @param data - Data to serialize
 * @param options - Serialization options
 * @throws Error if serialization or write fails
 *
 * @example
 * ```typescript
 * await saveYaml("./himeros.conf", config, {
 *   indent: 2,
 *   lineWidth: 80
 * });
 * ```
 */
export async function saveYaml(
  path: string,
  data: unknown,
  options: {
    indent?: number;
    lineWidth?: number;
    sortKeys?: boolean;
  } = {},
): Promise<void> {
  try {
    const yaml = stringify(data, {
      indent: options.indent ?? 2,
      lineWidth: options.lineWidth ?? 80,
      sortKeys: options.sortKeys ?? false,
    });

    await Deno.writeTextFile(path, yaml);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to save YAML file ${path}: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Update a YAML file by merging with new data
 *
 * Loads existing file, merges with new data (deep merge), and saves.
 *
 * @param path - Path to YAML file
 * @param updates - Data to merge
 * @param options - Save options
 * @returns Updated data
 * @throws Error if file doesn't exist or operation fails
 *
 * @example
 * ```typescript
 * const updated = await updateYaml("./himeros.conf", {
 *   volumes: [...config.volumes, "vol3"]
 * });
 * ```
 */
export async function updateYaml<T extends Record<string, unknown>>(
  path: string,
  updates: Partial<T>,
  options?: {
    indent?: number;
    lineWidth?: number;
    sortKeys?: boolean;
  },
): Promise<T> {
  const existing = await loadYaml<T>(path);
  const merged = deepMerge(existing, updates);
  await saveYaml(path, merged, options);
  return merged;
}

/**
 * Validate YAML structure matches expected type
 *
 * @param data - Data to validate
 * @param validator - Validation function
 * @returns Validation result with errors
 *
 * @example
 * ```typescript
 * const result = validateYaml(data, (d): d is BaseConfig => {
 *   return typeof d === "object" &&
 *          d !== null &&
 *          "volumes" in d &&
 *          Array.isArray(d.volumes);
 * });
 *
 * if (!result.valid) {
 *   console.error("Invalid config:", result.errors);
 * }
 * ```
 */
export function validateYaml<T>(
  data: unknown,
  validator: (data: unknown) => data is T,
): { valid: boolean; data?: T; errors: string[] } {
  const errors: string[] = [];

  if (data === null || data === undefined) {
    errors.push("Data is null or undefined");
    return { valid: false, errors };
  }

  if (validator(data)) {
    return { valid: true, data, errors: [] };
  }

  errors.push("Data does not match expected structure");
  return { valid: false, errors };
}

/**
 * Deep merge two objects
 *
 * Recursively merges properties from source into target.
 * Arrays are replaced, not merged.
 *
 * @param target - Target object
 * @param source - Source object to merge
 * @returns Merged object
 *
 * @example
 * ```typescript
 * const merged = deepMerge({ a: 1, b: { c: 2 } }, { b: { d: 3 } });
 * // Returns: { a: 1, b: { c: 2, d: 3 } }
 * ```
 */
export function deepMerge<T>(
  target: T,
  source: Partial<T>,
): T {
  if (typeof target !== "object" || target === null) {
    return target;
  }

  const result = { ...target };

  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      const sourceValue = source[key];
      const targetValue = (result as Record<string, unknown>)[key];

      if (
        sourceValue &&
        typeof sourceValue === "object" &&
        !Array.isArray(sourceValue) &&
        targetValue &&
        typeof targetValue === "object" &&
        !Array.isArray(targetValue)
      ) {
        // Both are objects, merge recursively
        (result as Record<string, unknown>)[key] = deepMerge(
          targetValue,
          sourceValue as Partial<typeof targetValue>,
        );
      } else {
        // Replace value (including arrays)
        (result as Record<string, unknown>)[key] = sourceValue;
      }
    }
  }

  return result;
}

/**
 * Safely get a nested property from an object
 *
 * @param obj - Object to get property from
 * @param path - Property path (e.g., "metadata.lang")
 * @param defaultValue - Default value if property doesn't exist
 * @returns Property value or default
 *
 * @example
 * ```typescript
 * const lang = getProperty(config, "metadata.lang", "en-US");
 * ```
 */
export function getProperty<T>(
  obj: unknown,
  path: string,
  defaultValue?: T,
): T | undefined {
  if (typeof obj !== "object" || obj === null) {
    return defaultValue;
  }

  const parts = path.split(".");
  let current: unknown = obj;

  for (const part of parts) {
    if (typeof current !== "object" || current === null) {
      return defaultValue;
    }

    if (!(part in current)) {
      return defaultValue;
    }

    current = (current as Record<string, unknown>)[part];
  }

  return current as T;
}

/**
 * Pretty-print YAML data to console
 *
 * @param data - Data to print
 * @param label - Optional label
 *
 * @example
 * ```typescript
 * printYaml(config, "Base Config");
 * ```
 */
export function printYaml(data: unknown, label?: string): void {
  if (label) {
    logger.header(label);
  }

  const yaml = stringify(data, {
    indent: 2,
    lineWidth: 80,
    sortKeys: false,
  });

  console.log(yaml);
}

/**
 * Convert YAML data to JSON
 *
 * @param yamlString - YAML string
 * @returns JSON string
 * @throws Error if parsing fails
 *
 * @example
 * ```typescript
 * const json = yamlToJson("name: vol1\ntitle: My Book");
 * // Returns: '{"name":"vol1","title":"My Book"}'
 * ```
 */
export function yamlToJson(yamlString: string): string {
  const data = parse(yamlString);
  return JSON.stringify(data, null, 2);
}

/**
 * Convert JSON data to YAML
 *
 * @param jsonString - JSON string
 * @returns YAML string
 * @throws Error if parsing fails
 *
 * @example
 * ```typescript
 * const yaml = jsonToYaml('{"name":"vol1","title":"My Book"}');
 * // Returns: "name: vol1\ntitle: My Book\n"
 * ```
 */
export function jsonToYaml(jsonString: string): string {
  const data = JSON.parse(jsonString);
  return stringify(data, { indent: 2, lineWidth: 80 });
}

/**
 * Validate required fields exist in data
 *
 * @param data - Data to validate
 * @param requiredFields - List of required field paths
 * @returns Validation result with missing fields
 *
 * @example
 * ```typescript
 * const result = validateRequiredFields(config, [
 *   "name",
 *   "title",
 *   "metadata.lang"
 * ]);
 *
 * if (!result.valid) {
 *   console.error("Missing fields:", result.missing);
 * }
 * ```
 */
export function validateRequiredFields(
  data: unknown,
  requiredFields: string[],
): { valid: boolean; missing: string[] } {
  const missing: string[] = [];

  for (const field of requiredFields) {
    const value = getProperty(data, field);
    if (value === undefined || value === null || value === "") {
      missing.push(field);
    }
  }

  return {
    valid: missing.length === 0,
    missing,
  };
}
