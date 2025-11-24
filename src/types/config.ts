/**
 * Configuration types for HimerosPress
 *
 * Defines all configuration structures for base config, volume config,
 * and story metadata.
 *
 * @module
 */

/**
 * Base configuration file (himeros.conf at project root)
 *
 * Defines project-wide settings, plugin paths, and volume list.
 */
export interface BaseConfig {
  /** Project metadata */
  project?: {
    /** Project name */
    name?: string;
  };

  /** Plugin configuration */
  plugins?: string[];

  /** Global regex pattern file paths */
  regex?: string[];

  /** List of volume directory names */
  volumes: string[];

  /** Default settings for new volumes */
  defaults?: {
    metadata?: VolumeMetadata;
    resources?: VolumeResources;
  };
}

/**
 * Volume configuration (vol1/himeros.conf)
 *
 * Defines volume-specific settings, metadata, and checksums.
 */
export interface VolumeConfig {
  /** Volume directory name */
  name: string;

  /** Book title */
  title: string;

  /** Book subtitle */
  subtitle: string;

  /** Volume number */
  volume: number;

  /** Author organization style */
  authorStyle: "various" | "single";

  /** Author name (for single-author volumes) */
  author: string | null;

  /** EPUB metadata */
  metadata: VolumeMetadata;

  /** Build checksum for caching */
  checksum?: string;

  /** Volume-specific plugins */
  plugins?: {
    /** Parser plugins to use */
    parsers?: string[];
    /** Custom regex files */
    regex?: string[];
  };

  /** Custom resources for this volume */
  resources?: VolumeResources;

  /** Appendix generation options */
  appendices?: AppendicesConfig;
}

/**
 * EPUB metadata fields
 */
export interface VolumeMetadata {
  /** Language code (e.g., "en-US") */
  lang: string;

  /** Publisher name */
  publisher: string;

  /** Additional metadata fields */
  [key: string]: string;
}

/**
 * Volume resource paths
 */
export interface VolumeResources {
  /** Cover image path */
  cover?: string;

  /** CSS file paths */
  css?: string[];
}

/**
 * Appendix configuration
 *
 * Controls which appendices are generated for the EPUB.
 * All appendices are enabled by default.
 */
export interface AppendicesConfig {
  /** Generate "Stories by Date" appendix (sorted by modification date) */
  dateSort?: boolean;

  /** Generate "Stories by Date Written" appendix (sorted by publication date) */
  createSort?: boolean;

  /** Generate "Illustrations" appendix (stories with images) */
  figures?: boolean;

  /** Generate "Duplicated Stories" appendix (stories with shared content) */
  duplicates?: boolean;
}

/**
 * Story metadata (Author/story.yaml)
 *
 * Contains all story-specific data including URL, dates, and processing rules.
 */
export interface StoryMetadata {
  /** Unique identifier for this story (UUID v4) */
  uuid?: string;

  /** Source URL (used for downloads and updates) */
  url: string;

  /** Date story was added to collection (YYYY-MM-DD) */
  addedAt: string;

  /** Date story was last updated from remote (YYYY-MM-DD) */
  updatedAt?: string;

  /** Original publication date (YYYY-MM-DD) */
  publicationDate?: string;

  /** Story title (extracted from content or provided) */
  title?: string;

  /** Author name (extracted from content or provided) */
  author?: string;

  /** Short summary */
  shortSummary?: string;

  /** Long summary/description */
  longSummary?: string;

  /** Custom summary (overrides longSummary) */
  customSummary?: string;

  /** Story category/genre */
  category?: string;

  /** Story tags */
  tags?: string[];

  /** Series name (for multi-chapter works or grouped stories) */
  series?: string;

  /** Series number (position within the series) */
  seriesNumber?: number;

  /** Cover image URL */
  coverImage?: string;

  /** Cover image dimensions */
  coverImageWidth?: number;
  coverImageHeight?: number;

  /** Cover image MIME type */
  coverImageMimeType?: string;

  /** Word count */
  wordCount?: number;

  /** ISBN (ISBN-13 preferred) */
  isbn?: string;

  /** Language code (e.g., "en", "eng") */
  language?: string;

  /** Regex patterns to apply (sed-style: s/find/replace/flags) */
  patterns?: string[];

  /** Spoken verb list for dialogue punctuation fixes */
  spokenVerbs?: string[];

  /** Section breaks (add ************) */
  sections?: SectionBlock[];

  /** Paragraph breaks (add \n\n) */
  breaks?: SectionBlock[];

  /** Join improperly broken lines */
  joins?: JoinBlock[];

  /** Image insertion blocks */
  images?: ImageBlock[];

  /** Title image filename */
  titleImage?: string;

  /** Duplication tracking (for stories with shared content) */
  duplications?: DuplicationEntry[];
}

/**
 * Section or break block definition
 *
 * Defines where to insert section breaks (************) or paragraph breaks (\n\n).
 * If first is null, prepends to next. Otherwise inserts between first and next.
 */
export type SectionBlock = [string, string];

/**
 * Join block definition
 *
 * Defines two text segments to join with a single space, removing intervening
 * newlines and whitespace.
 */
export type JoinBlock = [string, string];

/**
 * Image block definition
 *
 * Defines where to insert images in the story.
 */
export interface ImageBlock {
  /** Text before images (null to prepend to next) */
  first?: string;

  /** Text after images (optional) */
  next?: string;

  /** List of images to insert */
  images: ImageReference[];
}

/**
 * Image reference
 *
 * Can be a simple filename string or an object with src and alt text.
 */
export type ImageReference = string | {
  /** Image source path */
  src: string;
  /** Alt text description */
  alt: string;
};

/**
 * Duplication entry
 *
 * Tracks a duplicated section shared with other stories.
 * Uses UUIDs for stable identification regardless of file moves/renames.
 */
export interface DuplicationEntry {
  /** Unique match ID for this duplication group (e.g., "550e8400_123e4567_match_001") */
  id: string;

  /** Opening line in THIS story where duplication begins */
  openingLine: string;

  /** Other stories that share this duplicated content */
  duplicatedWith: DuplicatedStoryReference[];
}

/**
 * Reference to another story in a duplication group
 */
export interface DuplicatedStoryReference {
  /** UUID of the other story */
  uuid: string;

  /** Opening line in the other story where duplication begins */
  openingLine: string;
}

/**
 * Parsed command-line options
 */
export interface CliOptions {
  /** Verbosity level */
  verbose: boolean;
  quiet: boolean;
  silent: boolean;

  /** Force operations */
  force?: boolean;

  /** Command-specific options */
  [key: string]: unknown;
}

/**
 * Validation result
 */
export interface ValidationResult {
  /** Whether validation passed */
  valid: boolean;

  /** Error messages if validation failed */
  errors: string[];

  /** Warning messages */
  warnings?: string[];
}
