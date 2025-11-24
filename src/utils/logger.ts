/**
 * Logging utility with verbosity level support
 *
 * Provides color-coded console output with three verbosity levels:
 * - Default: Silent except for success messages
 * - Verbose: Show each step
 * - Quiet/Silent: Suppress all output
 *
 * @module
 */

import {
  blue,
  bold,
  gray,
  green,
  red,
  yellow,
} from "jsr:@std/fmt@^1.0.3/colors";

/**
 * Verbosity levels
 */
export enum LogLevel {
  /** Suppress all output */
  SILENT = 0,
  /** Default: only success/error messages */
  DEFAULT = 1,
  /** Show detailed step-by-step output */
  VERBOSE = 2,
}

/**
 * Logger configuration
 */
export interface LoggerConfig {
  /** Current log level */
  level: LogLevel;
  /** Whether to use colors */
  useColors: boolean;
}

/**
 * Global logger configuration
 */
let config: LoggerConfig = {
  level: LogLevel.DEFAULT,
  useColors: true,
};

/**
 * Configure the logger
 *
 * @param newConfig - Logger configuration
 *
 * @example
 * ```typescript
 * configure({ level: LogLevel.VERBOSE, useColors: true });
 * ```
 */
export function configure(newConfig: Partial<LoggerConfig>): void {
  config = { ...config, ...newConfig };
}

/**
 * Get current logger configuration
 *
 * @returns Current configuration
 */
export function getConfig(): LoggerConfig {
  return { ...config };
}

/**
 * Set log level from CLI flags
 *
 * @param options - CLI options with verbose/quiet/silent flags
 *
 * @example
 * ```typescript
 * setLevelFromFlags({ verbose: true, quiet: false, silent: false });
 * ```
 */
export function setLevelFromFlags(options: {
  verbose?: boolean;
  quiet?: boolean;
  silent?: boolean;
}): void {
  if (options.silent) {
    config.level = LogLevel.SILENT;
  } else if (options.quiet) {
    config.level = LogLevel.SILENT;
  } else if (options.verbose) {
    config.level = LogLevel.VERBOSE;
  } else {
    config.level = LogLevel.DEFAULT;
  }
}

/**
 * Check if should output at given level
 *
 * @param level - Minimum level required
 * @returns true if should output
 */
function shouldLog(level: LogLevel): boolean {
  return config.level >= level;
}

/**
 * Apply color if colors are enabled
 *
 * @param text - Text to color
 * @param colorFn - Color function
 * @returns Colored or plain text
 */
function applyColor(text: string, colorFn: (s: string) => string): string {
  return config.useColors ? colorFn(text) : text;
}

/**
 * Log success message (always shown unless silent)
 *
 * @param message - Success message
 *
 * @example
 * ```typescript
 * success("Created story ./vol1/Author/story.md");
 * ```
 */
export function success(message: string): void {
  if (shouldLog(LogLevel.DEFAULT)) {
    console.log(applyColor(message, green));
  }
}

/**
 * Log error message (always shown unless silent)
 *
 * @param message - Error message
 *
 * @example
 * ```typescript
 * error("Failed to download story");
 * ```
 */
export function error(message: string): void {
  if (shouldLog(LogLevel.DEFAULT)) {
    console.error(applyColor(`Error: ${message}`, red));
  }
}

/**
 * Log warning message (always shown unless silent)
 *
 * @param message - Warning message
 *
 * @example
 * ```typescript
 * warn("Story may have been updated remotely");
 * ```
 */
export function warn(message: string): void {
  if (shouldLog(LogLevel.DEFAULT)) {
    console.warn(applyColor(`Warning: ${message}`, yellow));
  }
}

/**
 * Log info message (shown in verbose mode only)
 *
 * @param message - Info message
 *
 * @example
 * ```typescript
 * info("Downloading story...");
 * info("Applying patterns...");
 * ```
 */
export function info(message: string): void {
  if (shouldLog(LogLevel.VERBOSE)) {
    console.log(applyColor(message, blue));
  }
}

/**
 * Log debug message (shown in verbose mode only)
 *
 * @param message - Debug message
 *
 * @example
 * ```typescript
 * debug("Parsed URL: https://...");
 * ```
 */
export function debug(message: string): void {
  if (shouldLog(LogLevel.VERBOSE)) {
    console.log(applyColor(`  ${message}`, gray));
  }
}

/**
 * Log step message (shown in verbose mode only)
 *
 * Use for step-by-step progress messages.
 *
 * @param message - Step message
 *
 * @example
 * ```typescript
 * step("Created directory ./vol1/Author");
 * step("Created metadata file ./vol1/Author/story.yaml");
 * ```
 */
export function step(message: string): void {
  if (shouldLog(LogLevel.VERBOSE)) {
    console.log(message);
  }
}

/**
 * Log a blank line
 *
 * Useful for spacing output.
 */
export function blank(): void {
  if (shouldLog(LogLevel.DEFAULT)) {
    console.log();
  }
}

/**
 * Log a header (bold, always shown unless silent)
 *
 * @param message - Header message
 *
 * @example
 * ```typescript
 * header("Building vol1...");
 * ```
 */
export function header(message: string): void {
  if (shouldLog(LogLevel.DEFAULT)) {
    console.log(applyColor(message, bold));
  }
}

/**
 * Create a progress indicator
 *
 * Shows a spinner and message while operation is in progress.
 * Only shown in verbose mode.
 *
 * @param message - Progress message
 * @returns Functions to update and finish progress
 *
 * @example
 * ```typescript
 * const progress = startProgress("Downloading story...");
 * // ... do work ...
 * progress.update("Processing chapters...");
 * // ... more work ...
 * progress.finish("Downloaded successfully");
 * ```
 */
export function startProgress(message: string): {
  update: (msg: string) => void;
  finish: (msg: string) => void;
  fail: (msg: string) => void;
} {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let frameIndex = 0;
  let interval: number | undefined;

  if (shouldLog(LogLevel.VERBOSE)) {
    // Clear line and show initial message
    Deno.stdout.writeSync(new TextEncoder().encode(`\r${message}`));

    // Start spinner
    interval = setInterval(() => {
      frameIndex = (frameIndex + 1) % frames.length;
      const spinner = applyColor(frames[frameIndex], blue);
      Deno.stdout.writeSync(
        new TextEncoder().encode(`\r${spinner} ${message}`),
      );
    }, 80);
  }

  return {
    update: (msg: string) => {
      message = msg;
      if (shouldLog(LogLevel.VERBOSE)) {
        const spinner = applyColor(frames[frameIndex], blue);
        Deno.stdout.writeSync(
          new TextEncoder().encode(`\r${spinner} ${message}`),
        );
      }
    },

    finish: (msg: string) => {
      if (interval !== undefined) {
        clearInterval(interval);
      }
      if (shouldLog(LogLevel.VERBOSE)) {
        const check = applyColor("✓", green);
        Deno.stdout.writeSync(
          new TextEncoder().encode(`\r${check} ${msg}\n`),
        );
      }
    },

    fail: (msg: string) => {
      if (interval !== undefined) {
        clearInterval(interval);
      }
      if (shouldLog(LogLevel.VERBOSE)) {
        const cross = applyColor("✗", red);
        Deno.stdout.writeSync(
          new TextEncoder().encode(`\r${cross} ${msg}\n`),
        );
      }
    },
  };
}

/**
 * Log a list of items
 *
 * @param items - Items to list
 * @param bullet - Bullet character (default: "•")
 *
 * @example
 * ```typescript
 * list(["Item 1", "Item 2", "Item 3"]);
 * ```
 */
export function list(items: string[], bullet = "•"): void {
  if (shouldLog(LogLevel.DEFAULT)) {
    for (const item of items) {
      console.log(`  ${bullet} ${item}`);
    }
  }
}

/**
 * Log a key-value pair
 *
 * @param key - Key name
 * @param value - Value
 *
 * @example
 * ```typescript
 * keyValue("Volume", "vol1");
 * keyValue("Stories", "42");
 * ```
 */
export function keyValue(key: string, value: string): void {
  if (shouldLog(LogLevel.VERBOSE)) {
    const keyStr = applyColor(`${key}:`, bold);
    console.log(`  ${keyStr} ${value}`);
  }
}

/**
 * Log a table of data
 *
 * @param headers - Column headers
 * @param rows - Data rows
 *
 * @example
 * ```typescript
 * table(
 *   ["Name", "Status", "Count"],
 *   [
 *     ["vol1", "built", "42"],
 *     ["vol2", "skipped", "18"]
 *   ]
 * );
 * ```
 */
export function table(headers: string[], rows: string[][]): void {
  if (!shouldLog(LogLevel.DEFAULT)) return;

  // Calculate column widths
  const widths = headers.map((h, i) => {
    const maxRowWidth = Math.max(...rows.map((r) => r[i]?.length || 0));
    return Math.max(h.length, maxRowWidth);
  });

  // Print header
  const headerRow = headers
    .map((h, i) => h.padEnd(widths[i]))
    .join(" | ");
  console.log(applyColor(headerRow, bold));

  // Print separator
  const separator = widths.map((w) => "-".repeat(w)).join("-+-");
  console.log(separator);

  // Print rows
  for (const row of rows) {
    const rowStr = row
      .map((cell, i) => (cell || "").padEnd(widths[i]))
      .join(" | ");
    console.log(rowStr);
  }
}
