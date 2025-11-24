/**
 * Parser and plugin types for HimerosPress
 *
 * Defines the interface for story source parsers and plugin system.
 *
 * @module
 */

import type { StoryMetadata } from "./config.ts";

/**
 * Story source parser interface
 *
 * All parsers (built-in and plugins) must implement this interface.
 * Parsers are responsible for:
 * - Recognizing URLs they can handle
 * - Fetching metadata from remote sources
 * - Downloading story content as markdown
 *
 * @example
 * ```typescript
 * export const MyParser: StoryParser = {
 *   name: "my-site",
 *   domains: ["mysite.com"],
 *
 *   canHandle(url: string): boolean {
 *     return url.includes("mysite.com/story/");
 *   },
 *
 *   async fetchMetadata(url: string): Promise<StoryMetadata> {
 *     // Fetch and parse metadata
 *     return { url, addedAt: new Date().toISOString().split('T')[0], ... };
 *   },
 *
 *   async downloadStory(url: string): Promise<string> {
 *     // Download and return markdown
 *     return "# Story Title\n\n...";
 *   }
 * };
 * ```
 */
export interface StoryParser {
  /** Parser name (should be unique) */
  name: string;

  /** Domains this parser handles (for documentation) */
  domains: string[];

  /**
   * Check if this parser can handle a URL
   *
   * @param url - URL to check
   * @returns true if this parser can handle the URL
   */
  canHandle(url: string): boolean;

  /**
   * Fetch metadata for a story
   *
   * Should fetch and parse metadata from the source site, including:
   * - Publication date
   * - Author
   * - Title
   * - Summary/description
   * - Tags/categories
   * - Any other available metadata
   *
   * @param url - Story URL
   * @returns Story metadata
   * @throws Error if fetch or parse fails
   */
  fetchMetadata(url: string): Promise<StoryMetadata>;

  /**
   * Download story content as markdown
   *
   * Should fetch the story content and convert it to clean markdown format.
   * For multi-chapter stories, should combine all chapters into a single file.
   *
   * @param url - Story URL
   * @param indexMetadata - Optional metadata extracted from index page (for recursive downloads)
   * @returns Story content in markdown format
   * @throws Error if download or conversion fails
   */
  downloadStory(
    url: string,
    indexMetadata?: { title?: string; author?: string }
  ): Promise<string>;
}

/**
 * Parser registry
 *
 * Manages registration and lookup of parsers.
 */
export interface ParserRegistry {
  /** All registered parsers */
  parsers: Map<string, StoryParser>;

  /**
   * Register a parser
   *
   * @param parser - Parser to register
   * @throws Error if parser with same name already registered
   */
  register(parser: StoryParser): void;

  /**
   * Find parser for a URL
   *
   * @param url - URL to find parser for
   * @returns Parser that can handle URL, or null if none found
   */
  findParser(url: string): StoryParser | null;

  /**
   * Get parser by name
   *
   * @param name - Parser name
   * @returns Parser, or null if not found
   */
  getParser(name: string): StoryParser | null;

  /**
   * List all registered parsers
   *
   * @returns Array of all parsers
   */
  listParsers(): StoryParser[];

  /**
   * List all domains covered by registered parsers
   *
   * @returns Array of domain patterns
   */
  listDomains(): string[];
}

/**
 * Plugin metadata
 *
 * Information about a loaded plugin.
 */
export interface PluginInfo {
  /** Plugin name */
  name: string;

  /** Plugin source (file path or URL) */
  source: string;

  /** Parser provided by plugin */
  parser: StoryParser;

  /** Whether plugin loaded successfully */
  loaded: boolean;

  /** Error message if load failed */
  error?: string;
}

/**
 * Plugin loader result
 */
export interface PluginLoadResult {
  /** Successfully loaded plugins */
  loaded: PluginInfo[];

  /** Failed plugin loads */
  failed: PluginInfo[];

  /** Total plugins attempted */
  total: number;

  /** Success count */
  success: number;
}
