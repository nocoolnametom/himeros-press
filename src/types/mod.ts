/**
 * Type definitions for HimerosPress
 *
 * Central export point for all TypeScript types used throughout the application.
 *
 * @module
 */

// Configuration types
export type {
  BaseConfig,
  VolumeConfig,
  VolumeMetadata,
  VolumeResources,
  StoryMetadata,
  SectionBlock,
  JoinBlock,
  ImageBlock,
  ImageReference,
  CliOptions,
  ValidationResult,
} from "./config.ts";

// Parser and plugin types
export type {
  StoryParser,
  ParserRegistry,
  PluginInfo,
  PluginLoadResult,
} from "./parser.ts";

// Build types
export type {
  BuildOptions,
  ChecksumResult,
  PublishResult,
  StoryProcessingResult,
  AppendixResult,
  CoverResult,
  ImageOptimizationResult,
  PandocResult,
  BuildReport,
} from "./build.ts";
