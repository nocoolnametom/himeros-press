/**
 * Build and publishing types for HimerosPress
 *
 * Defines types for EPUB building, checksums, and publishing operations.
 *
 * @module
 */

/**
 * Build options for EPUB generation
 */
export interface BuildOptions {
  /** Volume name to build */
  volume: string;

  /** Force rebuild even if checksum matches */
  force: boolean;

  /** Optimize images during build (slow) */
  optimize: boolean;

  /** Verbosity level */
  verbose: boolean;
  quiet: boolean;
}

/**
 * Checksum result
 *
 * Contains checksum and files that contributed to it.
 */
export interface ChecksumResult {
  /** Combined checksum string */
  checksum: string;

  /** Files included in checksum */
  files: {
    /** Markdown files */
    markdown: string[];
    /** Metadata files */
    metadata: string[];
    /** Image files */
    images: string[];
    /** Directory structure */
    directories: string[];
  };

  /** Total number of files */
  totalFiles: number;

  /** Time taken to generate checksum (ms) */
  duration: number;
}

/**
 * Publish result
 *
 * Contains information about EPUB build.
 */
export interface PublishResult {
  /** Volume name */
  volume: string;

  /** Output EPUB path */
  output: string;

  /** Whether build was performed */
  built: boolean;

  /** Reason for skipping (if not built) */
  skipReason?: "checksum-match" | "no-changes";

  /** Build duration (ms) */
  duration?: number;

  /** New checksum */
  checksum: string;

  /** Whether checksum changed */
  checksumChanged: boolean;
}

/**
 * Story processing result
 *
 * Information about processing a single story file.
 */
export interface StoryProcessingResult {
  /** Story file path */
  path: string;

  /** Whether file was modified */
  modified: boolean;

  /** Processing operations performed */
  operations: {
    /** Regex patterns applied */
    patterns: number;
    /** Joins performed */
    joins: number;
    /** Breaks added */
    breaks: number;
    /** Sections added */
    sections: number;
    /** Images inserted */
    images: number;
  };

  /** Any errors during processing */
  errors: string[];
}

/**
 * Appendix generation result
 */
export interface AppendixResult {
  /** Appendix type */
  type: "datesort" | "createsort" | "figures" | "duplicates";

  /** Output file path */
  output: string;

  /** Number of stories included */
  storyCount: number;

  /** Whether appendix was generated */
  generated: boolean;
}

/**
 * Cover generation result
 */
export interface CoverResult {
  /** Output cover path */
  output: string;

  /** Whether cover was generated */
  generated: boolean;

  /** Source cover used */
  source: string;

  /** Title overlaid */
  title: string;

  /** Subtitle overlaid */
  subtitle: string;
}

/**
 * Image optimization result
 */
export interface ImageOptimizationResult {
  /** Number of images optimized */
  imagesOptimized: number;

  /** Image types processed */
  types: {
    jpeg: number;
    jpg: number;
    png: number;
    gif: number;
    webp: number;
  };

  /** Duration (ms) */
  duration: number;
}

/**
 * Pandoc execution result
 */
export interface PandocResult {
  /** Exit code */
  exitCode: number;

  /** Success status */
  success: boolean;

  /** Output EPUB path */
  output: string;

  /** Standard output */
  stdout: string;

  /** Standard error */
  stderr: string;

  /** Duration (ms) */
  duration: number;
}

/**
 * Complete build report
 *
 * Comprehensive information about entire build process.
 */
export interface BuildReport {
  /** Volume name */
  volume: string;

  /** Start time */
  startTime: Date;

  /** End time */
  endTime: Date;

  /** Total duration (ms) */
  duration: number;

  /** Build phases completed */
  phases: {
    checksum: boolean;
    storyProcessing: boolean;
    appendices: boolean;
    cover: boolean;
    imageOptimization: boolean;
    pandoc: boolean;
  };

  /** Story processing results */
  stories: StoryProcessingResult[];

  /** Appendix results */
  appendices: AppendixResult[];

  /** Cover result */
  cover?: CoverResult;

  /** Image optimization result */
  imageOptimization?: ImageOptimizationResult;

  /** Pandoc result */
  pandoc: PandocResult;

  /** Final result */
  result: PublishResult;

  /** Any errors encountered */
  errors: string[];

  /** Warnings */
  warnings: string[];
}
