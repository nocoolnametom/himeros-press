/**
 * Command registry
 *
 * Manages registration and lookup of CLI commands.
 *
 * @module
 */

import type { Command, CommandRegistry } from "../types/command.ts";

/**
 * Create a new command registry
 *
 * @returns Command registry instance
 */
export function createRegistry(): CommandRegistry {
  const commands = new Map<string, Command>();

  return {
    commands,

    register(command: Command): void {
      // Register main command name
      commands.set(command.name, command);

      // Register aliases
      if (command.aliases) {
        for (const alias of command.aliases) {
          commands.set(alias, command);
        }
      }
    },

    get(name: string): Command | undefined {
      return commands.get(name);
    },

    list(): Command[] {
      // Return unique commands (not aliases)
      const unique = new Set<Command>();
      for (const cmd of commands.values()) {
        unique.add(cmd);
      }
      return Array.from(unique);
    },
  };
}
