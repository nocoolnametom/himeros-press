/**
 * Text processing pipeline for HimerosPress
 *
 * Orchestrates all text processors in the correct order:
 * 1. Regex patterns (one full-text pass per pattern)
 * 2. Joins (merge paragraphs)
 * 3. Breaks (add line breaks)
 * 4. Sections (add section markers)
 * 5. Images (insert images)
 *
 * @module
 */

import type { StoryMetadata } from "../types/mod.ts";
import * as logger from "../utils/logger.ts";
import { applyPatterns, type PatternResult } from "./regex.ts";
import { applyJoins, type JoinResult } from "./join.ts";
import { applyBreaks, type BreakResult } from "./break.ts";
import { applySections, type SectionResult } from "./section.ts";
import { applyImages, type ImageResult } from "./image.ts";
import { globalRegistry } from "../parsers/mod.ts";

/**
 * Options for skipping processing steps
 */
export interface ProcessingSkipOptions {
  /** Skip global patterns */
  skipGlobal?: boolean;
  /** Skip domain-specific patterns */
  skipDomain?: boolean;
  /** Skip story-specific patterns */
  skipPatterns?: boolean;
  /** Skip joins */
  skipJoins?: boolean;
  /** Skip breaks */
  skipBreaks?: boolean;
  /** Skip sections */
  skipSections?: boolean;
  /** Skip images */
  skipImages?: boolean;
}

/**
 * Parse --no-regex CSV string into skip options
 *
 * @param noRegexValue - CSV string like "global,domain,patterns"
 * @returns Skip options object
 *
 * @example
 * ```typescript
 * const opts = parseSkipOptions("global,patterns");
 * // Returns: { skipGlobal: true, skipPatterns: true }
 * ```
 */
export function parseSkipOptions(noRegexValue: string): ProcessingSkipOptions {
  if (!noRegexValue || noRegexValue.trim() === "") {
    return {};
  }

  const parts = noRegexValue.split(",").map((s) => s.trim().toLowerCase());
  return {
    skipGlobal: parts.includes("global"),
    skipDomain: parts.includes("domain"),
    skipPatterns: parts.includes("patterns"),
    skipJoins: parts.includes("joins"),
    skipBreaks: parts.includes("breaks"),
    skipSections: parts.includes("sections"),
    skipImages: parts.includes("images"),
  };
}

/**
 * Pipeline processing result
 */
export interface PipelineResult {
  /** Processed text */
  text: string;

  /** Processing statistics */
  stats: {
    /** Regex pattern results */
    patterns: PatternResult[];
    /** Join result */
    joins: JoinResult;
    /** Break result */
    breaks: BreakResult;
    /** Section result */
    sections: SectionResult;
    /** Image result */
    images: ImageResult;
  };

  /** Whether text was modified */
  modified: boolean;

  /** Processing duration (ms) */
  duration: number;
}

/**
 * Process story text through the full pipeline
 *
 * Applies all transformations from story metadata in the correct order.
 *
 * @param text - Story text to process
 * @param metadata - Story metadata with processing instructions
 * @param verbose - Log each processing step
 * @param skipOptions - Optional steps to skip
 * @returns Pipeline result with processed text and stats
 *
 * @example
 * ```typescript
 * const result = await processStory(storyText, storyMetadata, true);
 * console.log(`Processed: ${result.stats.patterns.length} patterns applied`);
 * ```
 */
export async function processStory(
  text: string,
  metadata: StoryMetadata,
  verbose = false,
  skipOptions: ProcessingSkipOptions = {},
): Promise<PipelineResult> {
  const startTime = performance.now();
  let current = text;

  if (verbose) {
    logger.header("Processing story");
  }

  // 1. Apply regex patterns (global + domain-specific + story-specific)
  let patternResult = applyPatterns(current, [], verbose);

  if (!skipOptions.skipGlobal || !skipOptions.skipDomain || !skipOptions.skipPatterns) {
    // Determine parser name from URL if available
    let parserName: string | undefined;
    if (metadata.url) {
      const parser = globalRegistry.findParser(metadata.url);
      parserName = parser?.name;
    }

    // Load patterns based on skip options
    const patterns: string[] = [];

    if (!skipOptions.skipGlobal || !skipOptions.skipDomain) {
      const { loadGlobalPatterns, loadDomainPatterns } = await import("../utils/patterns.ts");

      if (!skipOptions.skipGlobal) {
        const globalPatterns = await loadGlobalPatterns();
        patterns.push(...globalPatterns);
      }

      if (!skipOptions.skipDomain && parserName) {
        const domainPatterns = await loadDomainPatterns(parserName);
        patterns.push(...domainPatterns);
      }
    }

    if (!skipOptions.skipPatterns) {
      const storyPatterns = metadata.patterns || [];
      patterns.push(...storyPatterns);
    }

    if (verbose && patterns.length > 0) {
      logger.info(`Applying ${patterns.length} regex patterns`);
    }
    patternResult = applyPatterns(current, patterns, verbose);
    current = patternResult.text;
  }

  // 2. Apply joins
  let joinResult = applyJoins(current, [], verbose);
  if (!skipOptions.skipJoins) {
    const joins = metadata.joins || [];
    if (verbose && joins.length > 0) {
      logger.info(`Applying ${joins.length} join operations`);
    }
    joinResult = applyJoins(current, joins, verbose);
    current = joinResult.text;
  }

  // 3. Apply breaks
  let breakResult = applyBreaks(current, [], verbose);
  if (!skipOptions.skipBreaks) {
    const breaks = metadata.breaks || [];
    if (verbose && breaks.length > 0) {
      logger.info(`Applying ${breaks.length} break operations`);
    }
    breakResult = applyBreaks(current, breaks, verbose);
    current = breakResult.text;
  }

  // 4. Apply sections
  let sectionResult = applySections(current, [], undefined, verbose);
  if (!skipOptions.skipSections) {
    const sections = metadata.sections || [];
    if (verbose && sections.length > 0) {
      logger.info(`Applying ${sections.length} section operations`);
    }
    sectionResult = applySections(current, sections, undefined, verbose);
    current = sectionResult.text;
  }

  // 5. Apply images
  let imageResult = applyImages(current, [], verbose);
  if (!skipOptions.skipImages) {
    const images = metadata.images || [];
    if (verbose && images.length > 0) {
      logger.info(`Applying ${images.length} image blocks`);
    }
    imageResult = applyImages(current, images, verbose);
    current = imageResult.text;
  }

  const duration = performance.now() - startTime;

  // Check if anything was modified
  const modified = current !== text;

  if (verbose) {
    logger.success(
      `Processing complete (${duration.toFixed(2)}ms)${modified ? " - text modified" : " - no changes"}`,
    );
  }

  return {
    text: current,
    stats: {
      patterns: patternResult.results,
      joins: joinResult.result,
      breaks: breakResult.result,
      sections: sectionResult.result,
      images: imageResult.result,
    },
    modified,
    duration,
  };
}

/**
 * Process story text with only regex patterns
 *
 * Useful for applying global/source-type/author-level patterns.
 *
 * @param text - Story text to process
 * @param patterns - Regex patterns to apply
 * @param verbose - Log each pattern
 * @returns Processed text
 *
 * @example
 * ```typescript
 * const result = processWithPatterns(text, globalPatterns);
 * ```
 */
export function processWithPatterns(
  text: string,
  patterns: string[],
  verbose = false,
): string {
  if (patterns.length === 0) {
    return text;
  }

  const result = applyPatterns(text, patterns, verbose);
  return result.text;
}

/**
 * Get processing summary for reporting
 *
 * @param result - Pipeline result
 * @returns Human-readable summary
 *
 * @example
 * ```typescript
 * const summary = getProcessingSummary(result);
 * console.log(summary);
 * ```
 */
export function getProcessingSummary(result: PipelineResult): string {
  const parts: string[] = [];

  const patternCount = result.stats.patterns.filter((p) => p.modified).length;
  if (patternCount > 0) {
    parts.push(`${patternCount} patterns`);
  }

  if (result.stats.joins.modified) {
    parts.push(`${result.stats.joins.count} joins`);
  }

  if (result.stats.breaks.modified) {
    parts.push(`${result.stats.breaks.count} breaks`);
  }

  if (result.stats.sections.modified) {
    parts.push(`${result.stats.sections.count} sections`);
  }

  if (result.stats.images.modified) {
    parts.push(`${result.stats.images.totalImages} images`);
  }

  if (parts.length === 0) {
    return "No modifications";
  }

  return `Applied: ${parts.join(", ")}`;
}
