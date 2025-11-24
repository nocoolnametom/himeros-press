/**
 * Command system types
 *
 * Defines the interface for CLI commands and their options.
 *
 * @module
 */

/**
 * Exit codes for CLI commands
 */
export enum ExitCode {
  /** Command completed successfully */
  Success = 0,
  /** General error */
  Error = 1,
  /** Invalid arguments or usage */
  InvalidArgs = 2,
  /** Resource not found */
  NotFound = 3,
  /** Permission denied */
  PermissionDenied = 4,
  /** Operation cancelled by user */
  Cancelled = 5,
}

/**
 * Command option type
 */
export type OptionType = "string" | "number" | "boolean";

/**
 * Command option definition
 */
export interface CommandOption {
  /** Long flag name (e.g., "output") */
  flag: string;

  /** Short flag name (e.g., "o") */
  short?: string;

  /** Option description for help text */
  description: string;

  /** Option value type */
  type: OptionType;

  /** Default value if not provided */
  default?: unknown;

  /** Whether this option is required */
  required?: boolean;

  /** Possible values (for validation) */
  choices?: string[];
}

/**
 * Parsed command-line options
 */
export interface ParsedOptions {
  /** Named options (--flag value) */
  [key: string]: unknown;
}

/**
 * Command action function
 *
 * @param args - Positional arguments
 * @param options - Parsed options
 * @returns Exit code (0 for success, non-zero for error)
 */
export type CommandAction = (
  args: string[],
  options: ParsedOptions,
) => Promise<number>;

/**
 * Command definition
 */
export interface Command {
  /** Command name (e.g., "add") */
  name: string;

  /** Brief description */
  description: string;

  /** Usage string (e.g., "add <url> [options]") */
  usage: string;

  /** Command options */
  options: CommandOption[];

  /** Command action */
  action: CommandAction;

  /** Aliases for this command */
  aliases?: string[];

  /** Examples for help text */
  examples?: string[];
}

/**
 * Command registry
 */
export interface CommandRegistry {
  /** Registered commands */
  commands: Map<string, Command>;

  /** Register a command */
  register(command: Command): void;

  /** Get command by name or alias */
  get(name: string): Command | undefined;

  /** List all commands */
  list(): Command[];
}
