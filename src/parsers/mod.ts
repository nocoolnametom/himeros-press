/**
 * Parser system for HimerosPress
 *
 * Provides built-in parsers for popular story sites and a plugin system
 * for custom parsers.
 *
 * @module
 */

// Export types
export type { StoryParser, ParserRegistry, PluginInfo, PluginLoadResult } from "../types/parser.ts";

// Export registry
export { createRegistry, globalRegistry } from "./registry.ts";

// Export built-in parsers
export { LiteroticaParser } from "./literotica.ts";
export { MCStoriesParser } from "./mcstories.ts";
export { SmashwordsParser } from "./smashwords.ts";

// Auto-register built-in parsers
import { globalRegistry } from "./registry.ts";
import { LiteroticaParser } from "./literotica.ts";
import { MCStoriesParser } from "./mcstories.ts";
import { SmashwordsParser } from "./smashwords.ts";
import * as logger from "../utils/logger.ts";

/**
 * Initialize built-in parsers
 *
 * Registers all built-in parsers with the global registry.
 * Called automatically when this module is imported.
 */
export function initializeBuiltInParsers(): void {
  try {
    globalRegistry.register(LiteroticaParser);
    logger.debug("Registered built-in parser: Literotica");
  } catch (error) {
    logger.warn(`Failed to register Literotica parser: ${error}`);
  }

  try {
    globalRegistry.register(MCStoriesParser);
    logger.debug("Registered built-in parser: MCStories");
  } catch (error) {
    logger.warn(`Failed to register MCStories parser: ${error}`);
  }

  try {
    globalRegistry.register(SmashwordsParser);
    logger.debug("Registered built-in parser: Smashwords");
  } catch (error) {
    logger.warn(`Failed to register Smashwords parser: ${error}`);
  }
}

// Auto-initialize on module import
initializeBuiltInParsers();

/**
 * Find a parser for a given URL
 *
 * Convenience function that uses the global registry.
 *
 * @param url - Story URL
 * @returns Parser that can handle the URL, or null if none found
 *
 * @example
 * ```typescript
 * import { findParser } from "./parsers/mod.ts";
 *
 * const parser = findParser("https://www.literotica.com/s/story-name");
 * if (parser) {
 *   const metadata = await parser.fetchMetadata(url);
 *   const content = await parser.downloadStory(url);
 * }
 * ```
 */
export function findParser(url: string) {
  return globalRegistry.findParser(url);
}

/**
 * Get a parser by name
 *
 * Convenience function that uses the global registry.
 *
 * @param name - Parser name
 * @returns Parser, or null if not found
 *
 * @example
 * ```typescript
 * import { getParser } from "./parsers/mod.ts";
 *
 * const parser = getParser("literotica");
 * ```
 */
export function getParser(name: string) {
  return globalRegistry.getParser(name);
}

/**
 * List all registered parsers
 *
 * Convenience function that uses the global registry.
 *
 * @returns Array of all parsers
 *
 * @example
 * ```typescript
 * import { listParsers } from "./parsers/mod.ts";
 *
 * const parsers = listParsers();
 * console.log(`Available parsers: ${parsers.map(p => p.name).join(", ")}`);
 * ```
 */
export function listParsers() {
  return globalRegistry.listParsers();
}

/**
 * List all domains covered by registered parsers
 *
 * Convenience function that uses the global registry.
 *
 * @returns Array of domain patterns
 *
 * @example
 * ```typescript
 * import { listDomains } from "./parsers/mod.ts";
 *
 * const domains = listDomains();
 * console.log(`Supported domains: ${domains.join(", ")}`);
 * ```
 */
export function listDomains() {
  return globalRegistry.listDomains();
}
