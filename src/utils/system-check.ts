/**
 * System dependency checker
 *
 * Verifies that required external command-line tools are available on the system PATH.
 * HimerosPress requires: pandoc, imagemagick (magick/identify/mogrify), and jq or yq.
 *
 * @module
 */

import { red, yellow, green, bold } from "jsr:@std/fmt@^1.0.3/colors";

/**
 * Required external command-line tools
 */
export interface SystemDependencies {
  /** Pandoc for document conversion and EPUB generation */
  pandoc: boolean;
  /** ImageMagick 'magick' command for image manipulation */
  magick: boolean;
  /** ImageMagick 'identify' command for image analysis */
  identify: boolean;
  /** ImageMagick 'mogrify' command for batch image processing */
  mogrify: boolean;
  /** jq for JSON processing (alternative to yq) */
  jq: boolean;
  /** yq for YAML/JSON processing (alternative to jq) */
  yq: boolean;
}

/**
 * Result of system dependency check
 */
export interface SystemCheckResult {
  /** All required dependencies are met */
  ok: boolean;
  /** Detailed status of each dependency */
  dependencies: SystemDependencies;
  /** List of missing required tools */
  missing: string[];
  /** List of warnings (optional tools) */
  warnings: string[];
}

/**
 * Checks if a command exists on the system PATH
 *
 * @param command - Command name to check
 * @returns Promise resolving to true if command exists, false otherwise
 *
 * @example
 * ```ts
 * const hasPandoc = await commandExists("pandoc");
 * if (!hasPandoc) {
 *   console.error("pandoc is not installed");
 * }
 * ```
 */
export async function commandExists(command: string): Promise<boolean> {
  try {
    const cmd = Deno.build.os === "windows" ? "where" : "which";
    const process = new Deno.Command(cmd, {
      args: [command],
      stdout: "piped",
      stderr: "piped",
    });

    const { code } = await process.output();
    return code === 0;
  } catch {
    return false;
  }
}

/**
 * Checks all required system dependencies
 *
 * Verifies that required command-line tools are available:
 * - pandoc (required)
 * - ImageMagick commands: magick, identify, mogrify (required)
 * - jq OR yq (at least one required)
 *
 * @returns Promise resolving to SystemCheckResult with detailed status
 *
 * @example
 * ```ts
 * const result = await checkSystemDependencies();
 * if (!result.ok) {
 *   console.error("Missing dependencies:", result.missing);
 *   Deno.exit(1);
 * }
 * ```
 */
export async function checkSystemDependencies(): Promise<SystemCheckResult> {
  const [pandoc, magick, identify, mogrify, jq, yq] = await Promise.all([
    commandExists("pandoc"),
    commandExists("magick"),
    commandExists("identify"),
    commandExists("mogrify"),
    commandExists("jq"),
    commandExists("yq"),
  ]);

  const dependencies: SystemDependencies = {
    pandoc,
    magick,
    identify,
    mogrify,
    jq,
    yq,
  };

  const missing: string[] = [];
  const warnings: string[] = [];

  // Check required dependencies
  if (!pandoc) missing.push("pandoc");
  if (!magick) missing.push("magick");
  if (!identify) missing.push("identify");
  if (!mogrify) missing.push("mogrify");

  // At least one of jq or yq is required
  if (!jq && !yq) {
    missing.push("jq or yq");
  } else if (!jq) {
    warnings.push("jq not found (using yq)");
  } else if (!yq) {
    warnings.push("yq not found (using jq)");
  }

  return {
    ok: missing.length === 0,
    dependencies,
    missing,
    warnings,
  };
}

/**
 * Prints a formatted system dependency check report
 *
 * Outputs a color-coded status report of all dependencies to the console.
 * Use this for user-facing dependency verification.
 *
 * @param result - Result from checkSystemDependencies()
 * @param verbose - Show all dependencies (default: false, only shows issues)
 *
 * @example
 * ```ts
 * const result = await checkSystemDependencies();
 * printSystemCheck(result, true);
 * ```
 */
export function printSystemCheck(result: SystemCheckResult, verbose = false): void {
  console.log(bold("\nSystem Dependencies Check:\n"));

  const deps = result.dependencies;

  // Helper to format status
  const status = (available: boolean) =>
    available ? green("✓ available") : red("✗ missing");

  if (verbose || !deps.pandoc) {
    console.log(`  pandoc:   ${status(deps.pandoc)}`);
  }

  if (verbose || !deps.magick) {
    console.log(`  magick:   ${status(deps.magick)}`);
  }

  if (verbose || !deps.identify) {
    console.log(`  identify: ${status(deps.identify)}`);
  }

  if (verbose || !deps.mogrify) {
    console.log(`  mogrify:  ${status(deps.mogrify)}`);
  }

  if (verbose || (!deps.jq && !deps.yq)) {
    const jqStatus = deps.jq ? green("✓ available") : yellow("○ not found");
    const yqStatus = deps.yq ? green("✓ available") : yellow("○ not found");
    console.log(`  jq:       ${jqStatus}`);
    console.log(`  yq:       ${yqStatus}`);
    if (!deps.jq && !deps.yq) {
      console.log(red("  ⚠ At least one of jq or yq is required"));
    }
  }

  // Print warnings
  if (result.warnings.length > 0) {
    console.log();
    for (const warning of result.warnings) {
      console.log(yellow(`  ⚠ ${warning}`));
    }
  }

  // Print missing dependencies
  if (!result.ok) {
    console.log();
    console.log(red(bold("Missing required dependencies:")));
    for (const dep of result.missing) {
      console.log(red(`  • ${dep}`));
    }
    console.log();
    console.log("Please install missing dependencies:");
    console.log();
    console.log(bold("Ubuntu/Debian:"));
    console.log("  sudo apt install pandoc imagemagick jq");
    console.log();
    console.log(bold("macOS (Homebrew):"));
    console.log("  brew install pandoc imagemagick jq");
    console.log();
    console.log(bold("Windows:"));
    console.log("  See: https://pandoc.org/installing.html");
    console.log("       https://imagemagick.org/script/download.php");
    console.log("       https://jqlang.github.io/jq/download/");
  } else {
    console.log();
    console.log(green("✓ All required dependencies are available"));
  }

  console.log();
}

/**
 * Checks system dependencies and exits with error if any are missing
 *
 * Convenience function for CLI applications that require all dependencies
 * to be present before continuing. Prints a report and exits with code 1
 * if dependencies are missing.
 *
 * @param verbose - Show all dependencies in report (default: false)
 * @returns Promise that resolves if all dependencies are met
 *
 * @example
 * ```ts
 * // At the start of your CLI application
 * await ensureSystemDependencies();
 * // Continue with application logic...
 * ```
 */
export async function ensureSystemDependencies(verbose = false): Promise<void> {
  const result = await checkSystemDependencies();
  printSystemCheck(result, verbose);

  if (!result.ok) {
    Deno.exit(1);
  }
}
