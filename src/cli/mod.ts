/**
 * CLI entry point for HimerosPress
 *
 * Handles command-line argument parsing, command execution, and help text.
 *
 * @module
 */

import { parseArgs, processOptions } from "./parser.ts";
import { createRegistry } from "./registry.ts";
import {
  addCommand,
  initCommand,
  validateCommand,
  markDuplicateCommand,
  updateDuplicatesCommand,
  downloadCommand,
  updateCommand,
  formatCommand,
  buildCommand,
  publishCommand,
  editCommand,
  changeCommand,
  cleanMetadataCommand,
} from "../commands/mod.ts";
import * as logger from "../utils/logger.ts";
import { ExitCode } from "../types/command.ts";

/**
 * Main CLI entry point
 *
 * @param argv - Command-line arguments (default: Deno.args)
 * @returns Exit code
 */
export async function main(argv: string[] = Deno.args): Promise<number> {
  // Parse arguments
  const parsed = parseArgs(argv);

  // Handle global help flag (only if no command specified)
  if (parsed.options.help && !parsed.command) {
    showHelp();
    return ExitCode.Success;
  }

  if (parsed.options.version) {
    showVersion();
    return ExitCode.Success;
  }

  // Configure logger from global flags
  logger.setLevelFromFlags({
    verbose: parsed.options.verbose === true || parsed.options.v === true,
    quiet: parsed.options.quiet === true || parsed.options.q === true,
    silent: parsed.options.silent === true || parsed.options.s === true,
  });

  // Check for command
  if (!parsed.command) {
    logger.error("No command specified");
    showHelp();
    return ExitCode.InvalidArgs;
  }

  // Create registry and register commands
  const registry = createRegistry();
  registry.register(initCommand);
  registry.register(addCommand);
  registry.register(editCommand);
  registry.register(changeCommand);
  registry.register(cleanMetadataCommand);
  registry.register(validateCommand);
  registry.register(markDuplicateCommand);
  registry.register(updateDuplicatesCommand);
  registry.register(downloadCommand);
  registry.register(updateCommand);
  registry.register(formatCommand);
  registry.register(publishCommand);
  registry.register(buildCommand); // Keep for backwards compatibility

  // Find command
  const command = registry.get(parsed.command);
  if (!command) {
    logger.error(`Unknown command: ${parsed.command}`);
    logger.info("\nAvailable commands:");
    for (const cmd of registry.list()) {
      logger.info(`  ${cmd.name.padEnd(12)} ${cmd.description}`);
    }
    return ExitCode.InvalidArgs;
  }

  // Check for command-specific help
  if (parsed.options.help || parsed.options.h) {
    showCommandHelp(command);
    return ExitCode.Success;
  }

  // Process command options
  const { options, errors } = processOptions(command.options, parsed.options);

  if (errors.length > 0) {
    logger.error("Invalid options:");
    for (const error of errors) {
      logger.error(`  ${error}`);
    }
    logger.info(`\nUsage: himeros-press ${command.usage}`);
    return ExitCode.InvalidArgs;
  }

  // Execute command
  try {
    return await command.action(parsed.args, options);
  } catch (error) {
    logger.error(
      `Command failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return ExitCode.Error;
  }
}

/**
 * Show help for a specific command
 */
function showCommandHelp(command: typeof initCommand): void {
  console.log(`\n${command.description}\n`);
  console.log(`Usage:\n  himeros-press ${command.usage}\n`);

  // Show aliases if any
  if (command.aliases && command.aliases.length > 0) {
    console.log(`Aliases: ${command.aliases.join(", ")}\n`);
  }

  // Show options
  if (command.options && command.options.length > 0) {
    console.log("Options:");
    for (const opt of command.options) {
      const shortFlag = opt.short ? `-${opt.short}, ` : "    ";
      const longFlag = `--${opt.flag}`.padEnd(20);
      const defaultValue = opt.default !== undefined ? ` (default: ${opt.default})` : "";
      console.log(`  ${shortFlag}${longFlag} ${opt.description}${defaultValue}`);
    }
    console.log();
  }

  // Show examples
  if (command.examples && command.examples.length > 0) {
    console.log("Examples:");
    for (const example of command.examples) {
      console.log(`  himeros-press ${example}`);
    }
    console.log();
  }
}

/**
 * Show help text
 */
function showHelp(): void {
  console.log(`
HimerosPress - EPUB collection builder for adult stories

Usage:
  himeros-press <command> [options]

Commands:
  init [volume]              Initialize a new volume or project
  add <volume> <url|file>    Add a story from URL or local file
  edit <story>               Interactive story editing (sections/breaks/joins/regex)
  change [options] <story>   Move stories between volumes/authors/series
  clean-metadata [volume]    Clean up YAML metadata files
  validate [volume]          Validate configuration files
  mark-duplicate <path>      Mark duplicated sections between stories
  update-duplicates          Re-copy duplicated stories across volumes
  publish <volume|all>       Build EPUB from volume(s)
  update [volume]            Re-download stories from URLs
  download <url>             Download story content only
  format [volume]            Apply text processors to stories

Global Options:
  -v, --verbose          Show detailed output
  -q, --quiet            Suppress non-error output
  -s, --silent           Suppress all output
  --help                 Show this help message
  --version              Show version

Examples:
  himeros-press init vol01 --title "My Collection"
  himeros-press add vol01 https://www.literotica.com/s/story-title
  himeros-press add vol01 https://mcstories.com/story.html --series "Mind Control"
  himeros-press add vol02 ~/Downloads/story.md --author "Author Name"
  himeros-press publish vol01
  himeros-press publish all
  himeros-press validate --strict

For more information, visit: https://github.com/nocoolnametom/himeros-press
`);
}

/**
 * Show version information
 */
function showVersion(): void {
  // TODO: Read version from deno.json
  console.log("himeros-press v0.1.0");
}

// If this is the main module, run the CLI
if (import.meta.main) {
  const exitCode = await main();
  Deno.exit(exitCode);
}
