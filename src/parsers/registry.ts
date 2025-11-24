/**
 * Parser registry implementation
 *
 * Manages registration and lookup of story parsers.
 *
 * @module
 */

import type { ParserRegistry, StoryParser } from "../types/parser.ts";
import * as logger from "../utils/logger.ts";

/**
 * Create a new parser registry
 *
 * @returns New parser registry
 *
 * @example
 * ```typescript
 * const registry = createRegistry();
 * registry.register(myParser);
 * const parser = registry.findParser("https://example.com/story");
 * ```
 */
export function createRegistry(): ParserRegistry {
  const parsers = new Map<string, StoryParser>();

  return {
    parsers,

    register(parser: StoryParser): void {
      if (parsers.has(parser.name)) {
        throw new Error(`Parser "${parser.name}" is already registered`);
      }

      parsers.set(parser.name, parser);
      logger.debug(`Registered parser: ${parser.name} (${parser.domains.join(", ")})`);
    },

    findParser(url: string): StoryParser | null {
      for (const parser of parsers.values()) {
        try {
          if (parser.canHandle(url)) {
            return parser;
          }
        } catch (error) {
          // If a parser throws during canHandle, skip it
          logger.debug(`Parser ${parser.name} threw error in canHandle: ${error}`);
          continue;
        }
      }
      return null;
    },

    getParser(name: string): StoryParser | null {
      return parsers.get(name) || null;
    },

    listParsers(): StoryParser[] {
      return Array.from(parsers.values());
    },

    listDomains(): string[] {
      const domains: string[] = [];
      for (const parser of parsers.values()) {
        domains.push(...parser.domains);
      }
      return domains;
    },
  };
}

/**
 * Global parser registry
 *
 * Singleton registry for all parsers (built-in and plugins).
 */
export const globalRegistry = createRegistry();
