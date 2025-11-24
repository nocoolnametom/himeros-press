/**
 * Text processors for HimerosPress
 *
 * Central export point for all text processing functions.
 *
 * @module
 */

// Regex processor
export {
  applyPattern,
  applyPatterns,
  applyPatternString,
  escapeRegex,
  parsePattern,
  validatePattern,
  type ParsedPattern,
  type PatternResult,
} from "./regex.ts";

// Join processor
export {
  applyJoin,
  applyJoins,
  type JoinResult,
} from "./join.ts";

// Break processor
export {
  applyBreak,
  applyBreaks,
  type BreakResult,
} from "./break.ts";

// Section processor
export {
  applySection,
  applySections,
  DEFAULT_SECTION_MARKER,
  type SectionResult,
} from "./section.ts";

// Image processor
export {
  applyImageBlock,
  applyImages,
  formatImageReference,
  type ImageResult,
} from "./image.ts";

// Pipeline
export {
  getProcessingSummary,
  processStory,
  processWithPatterns,
  type PipelineResult,
} from "./pipeline.ts";
