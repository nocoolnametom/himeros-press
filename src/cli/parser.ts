/**
 * CLI argument parser
 *
 * Parses command-line arguments into commands, positional args, and options.
 *
 * @module
 */

import type { CommandOption, ParsedOptions } from "../types/command.ts";

/**
 * Parsed CLI arguments
 */
export interface ParsedArgs {
  /** Command name */
  command?: string;

  /** Positional arguments */
  args: string[];

  /** Named options */
  options: ParsedOptions;
}

/**
 * Parse command-line arguments
 *
 * @param argv - Command-line arguments (e.g., Deno.args)
 * @returns Parsed arguments
 */
export function parseArgs(argv: string[]): ParsedArgs {
  const result: ParsedArgs = {
    args: [],
    options: {},
  };

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];

    if (arg.startsWith("--")) {
      // Long option: --flag or --flag=value
      const parts = arg.slice(2).split("=");
      const flag = parts[0];
      const value = parts.length > 1 ? parts[1] : argv[++i];

      result.options[flag] = value || true;
    } else if (arg.startsWith("-") && arg.length > 1 && arg !== "-") {
      // Short option(s): -f or -abc
      const flags = arg.slice(1);

      // Handle grouped short flags (-abc = -a -b -c)
      for (let j = 0; j < flags.length; j++) {
        const flag = flags[j];

        // If this is the last flag and next arg doesn't start with -, use it as value
        if (j === flags.length - 1 && i + 1 < argv.length && !argv[i + 1].startsWith("-")) {
          result.options[flag] = argv[++i];
        } else {
          result.options[flag] = true;
        }
      }
    } else {
      // Positional argument
      if (!result.command) {
        result.command = arg;
      } else {
        result.args.push(arg);
      }
    }

    i++;
  }

  return result;
}

/**
 * Map short flags to long flags
 *
 * @param options - Command options definitions
 * @param parsed - Parsed options with short flags
 * @returns Options with long flag names
 */
export function mapShortFlags(
  options: CommandOption[],
  parsed: ParsedOptions,
): ParsedOptions {
  const mapped: ParsedOptions = { ...parsed };

  for (const opt of options) {
    if (opt.short && opt.short in parsed) {
      // Map short flag to long flag
      mapped[opt.flag] = parsed[opt.short];
      delete mapped[opt.short];
    }
  }

  return mapped;
}

/**
 * Apply default values to options
 *
 * @param options - Command options definitions
 * @param parsed - Parsed options
 * @returns Options with defaults applied
 */
export function applyDefaults(
  options: CommandOption[],
  parsed: ParsedOptions,
): ParsedOptions {
  const result: ParsedOptions = { ...parsed };

  for (const opt of options) {
    if (!(opt.flag in result) && opt.default !== undefined) {
      result[opt.flag] = opt.default;
    }
  }

  return result;
}

/**
 * Validate options against definitions
 *
 * @param options - Command options definitions
 * @param parsed - Parsed options
 * @returns Validation errors (empty if valid)
 */
export function validateOptions(
  options: CommandOption[],
  parsed: ParsedOptions,
): string[] {
  const errors: string[] = [];

  for (const opt of options) {
    const value = parsed[opt.flag];

    // Check required
    if (opt.required && value === undefined) {
      errors.push(`Missing required option: --${opt.flag}`);
      continue;
    }

    // Skip if no value provided and not required
    if (value === undefined) continue;

    // Type validation
    if (opt.type === "number") {
      const num = Number(value);
      if (isNaN(num)) {
        errors.push(`Option --${opt.flag} must be a number`);
      } else {
        // Convert to number
        parsed[opt.flag] = num;
      }
    } else if (opt.type === "boolean") {
      // Convert to boolean
      if (typeof value === "string") {
        parsed[opt.flag] = value === "true" || value === "1" || value === "yes";
      } else {
        parsed[opt.flag] = Boolean(value);
      }
    }

    // Choice validation
    if (opt.choices && !opt.choices.includes(String(value))) {
      errors.push(
        `Invalid value for --${opt.flag}. Must be one of: ${opt.choices.join(", ")}`,
      );
    }
  }

  return errors;
}

/**
 * Process parsed arguments with command options
 *
 * @param options - Command options definitions
 * @param parsed - Parsed options
 * @returns Processed options with defaults and type conversions
 */
export function processOptions(
  options: CommandOption[],
  parsed: ParsedOptions,
): { options: ParsedOptions; errors: string[] } {
  let result = mapShortFlags(options, parsed);
  result = applyDefaults(options, result);
  const errors = validateOptions(options, result);

  return { options: result, errors };
}
