/**
 * Checksum utilities for HimerosPress
 *
 * Provides fast checksumming using FNV-1a hash algorithm.
 * Used for detecting changes in volume content to enable build caching.
 *
 * @module
 */

import { relative } from "@std/path";
import { walk } from "@std/fs";
import * as logger from "./logger.ts";

/**
 * FNV-1a hash parameters (64-bit)
 */
const FNV_PRIME = 0x100000001b3n;
const FNV_OFFSET = 0xcbf29ce484222325n;

/**
 * Compute FNV-1a hash of a string
 *
 * Fast, non-cryptographic hash suitable for checksums.
 *
 * @param data - String to hash
 * @returns Hash as hex string
 *
 * @example
 * ```typescript
 * const hash = fnv1a("hello world");
 * ```
 */
export function fnv1a(data: string): string {
  let hash = FNV_OFFSET;
  const bytes = new TextEncoder().encode(data);

  for (let i = 0; i < bytes.length; i++) {
    hash ^= BigInt(bytes[i]);
    hash = (hash * FNV_PRIME) & 0xffffffffffffffffn; // Keep 64-bit
  }

  return hash.toString(16).padStart(16, "0");
}

/**
 * Compute FNV-1a hash of file contents
 *
 * @param path - Path to file
 * @returns Hash as hex string
 * @throws Error if file cannot be read
 *
 * @example
 * ```typescript
 * const hash = await hashFile("./story.md");
 * ```
 */
export async function hashFile(path: string): Promise<string> {
  try {
    const content = await Deno.readTextFile(path);
    return fnv1a(content);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to hash file ${path}: ${message}`);
  }
}

/**
 * Compute combined hash of multiple strings
 *
 * Hashes are combined by concatenating and re-hashing.
 *
 * @param hashes - Array of hash strings
 * @returns Combined hash
 *
 * @example
 * ```typescript
 * const combined = combineHashes([hash1, hash2, hash3]);
 * ```
 */
export function combineHashes(hashes: string[]): string {
  return fnv1a(hashes.join(""));
}

/**
 * File hash result
 */
export interface FileHash {
  /** Relative path from volume root */
  path: string;
  /** File hash */
  hash: string;
  /** File size in bytes */
  size: number;
}

/**
 * Hash all files in a directory matching patterns
 *
 * @param dir - Directory to scan
 * @param patterns - File patterns to include (glob)
 * @param baseDir - Base directory for relative paths (default: dir)
 * @returns Array of file hashes
 *
 * @example
 * ```typescript
 * const hashes = await hashDirectory("./vol1", ["**\/*.md", "**\/*.yaml"]);
 * ```
 */
export async function hashDirectory(
  dir: string,
  patterns: string[],
  baseDir?: string,
): Promise<FileHash[]> {
  const base = baseDir || dir;
  const results: FileHash[] = [];

  // Convert glob patterns to regex
  const regexPatterns = patterns.map((pattern) => {
    // Step 1: Replace **/ (with slash) with GLOBSTAR placeholder
    let result = pattern.replace(/\*\*\//g, "⚡GLOBSTAR⚡");

    // Step 2: Replace remaining ** (without slash) with GLOBSTAR_NO_SLASH placeholder
    result = result.replace(/\*\*/g, "⚡GLOBSTAR_NO_SLASH⚡");

    // Step 3: Replace single * with STAR placeholder
    result = result.replace(/\*/g, "⚡STAR⚡");

    // Step 4: Escape special regex chars
    result = result.replace(/[.+?^${}()|[\]\\]/g, "\\$&");

    // Step 5: Replace GLOBSTAR with pattern (already includes slash)
    result = result.replace(/⚡GLOBSTAR⚡/g, "(?:.*/)?");

    // Step 6: Replace GLOBSTAR_NO_SLASH with pattern
    result = result.replace(/⚡GLOBSTAR_NO_SLASH⚡/g, ".*");

    // Step 7: Replace STAR with pattern
    result = result.replace(/⚡STAR⚡/g, "[^/]*");

    return new RegExp(`^${result}$`);
  });

  try {
    for await (const entry of walk(dir, { includeFiles: true, includeDirs: false })) {
      const relativePath = relative(base, entry.path);

      // Check if file matches any pattern
      const matches = regexPatterns.some((regex) => regex.test(relativePath));

      if (matches) {
        const hash = await hashFile(entry.path);
        const stat = await Deno.stat(entry.path);

        results.push({
          path: relativePath,
          hash,
          size: stat.size,
        });
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to hash directory ${dir}: ${message}`);
  }

  // Sort by path for consistent ordering
  results.sort((a, b) => a.path.localeCompare(b.path));

  return results;
}

/**
 * Volume checksum result
 */
export interface VolumeChecksum {
  /** Combined checksum of all files */
  checksum: string;

  /** Individual file hashes */
  files: {
    /** Markdown files */
    markdown: FileHash[];
    /** Metadata files */
    metadata: FileHash[];
    /** Image files */
    images: FileHash[];
  };

  /** Total number of files */
  totalFiles: number;

  /** Total size in bytes */
  totalSize: number;

  /** Time taken to generate (ms) */
  duration: number;
}

/**
 * Generate checksum for a volume
 *
 * Hashes all markdown, metadata, and image files in the volume.
 * Combines individual hashes into a single checksum.
 *
 * @param volumePath - Path to volume directory
 * @param verbose - Log progress
 * @returns Volume checksum result
 *
 * @example
 * ```typescript
 * const result = await generateVolumeChecksum("./vol1", true);
 * console.log("Checksum:", result.checksum);
 * ```
 */
export async function generateVolumeChecksum(
  volumePath: string,
  verbose = false,
): Promise<VolumeChecksum> {
  const startTime = performance.now();

  if (verbose) {
    logger.info(`Generating checksum for ${volumePath}`);
  }

  // Hash different file types
  const markdown = await hashDirectory(volumePath, ["**/*.md"], volumePath);
  if (verbose) {
    logger.debug(`Hashed ${markdown.length} markdown files`);
  }

  const metadata = await hashDirectory(volumePath, ["**/*.yaml"], volumePath);
  if (verbose) {
    logger.debug(`Hashed ${metadata.length} metadata files`);
  }

  const images = await hashDirectory(
    volumePath,
    ["**/*.jpg", "**/*.jpeg", "**/*.png", "**/*.gif", "**/*.webp"],
    volumePath,
  );
  if (verbose) {
    logger.debug(`Hashed ${images.length} image files`);
  }

  // Combine all hashes
  const allHashes = [
    ...markdown.map((f) => f.hash),
    ...metadata.map((f) => f.hash),
    ...images.map((f) => f.hash),
  ];

  const checksum = combineHashes(allHashes);

  const totalFiles = markdown.length + metadata.length + images.length;
  const totalSize = [
    ...markdown,
    ...metadata,
    ...images,
  ].reduce((sum, f) => sum + f.size, 0);

  const duration = performance.now() - startTime;

  if (verbose) {
    logger.success(
      `Generated checksum: ${checksum} (${totalFiles} files, ${(duration).toFixed(2)}ms)`,
    );
  }

  return {
    checksum,
    files: {
      markdown,
      metadata,
      images,
    },
    totalFiles,
    totalSize,
    duration,
  };
}

/**
 * Compare two checksums
 *
 * @param checksum1 - First checksum
 * @param checksum2 - Second checksum
 * @returns true if checksums match
 *
 * @example
 * ```typescript
 * const changed = !compareChecksums(oldChecksum, newChecksum);
 * ```
 */
export function compareChecksums(
  checksum1: string,
  checksum2: string,
): boolean {
  return checksum1 === checksum2;
}

/**
 * Check if volume needs rebuild
 *
 * Compares current checksum with stored checksum from config.
 *
 * @param volumePath - Path to volume directory
 * @param storedChecksum - Checksum from volume config
 * @param verbose - Log comparison result
 * @returns Object with needsRebuild flag and checksums
 *
 * @example
 * ```typescript
 * const result = await checkVolumeNeedsRebuild("./vol1", volConfig.checksum);
 * if (result.needsRebuild) {
 *   console.log("Volume has changed, rebuilding...");
 * }
 * ```
 */
export async function checkVolumeNeedsRebuild(
  volumePath: string,
  storedChecksum: string | undefined,
  verbose = false,
): Promise<{
  needsRebuild: boolean;
  currentChecksum: string;
  storedChecksum: string | undefined;
  reason?: string;
}> {
  if (!storedChecksum) {
    return {
      needsRebuild: true,
      currentChecksum: "",
      storedChecksum: undefined,
      reason: "No stored checksum (first build)",
    };
  }

  const result = await generateVolumeChecksum(volumePath, verbose);
  const needsRebuild = !compareChecksums(result.checksum, storedChecksum);

  if (verbose) {
    if (needsRebuild) {
      logger.info("Volume has changed, rebuild needed");
      logger.debug(`Old: ${storedChecksum}`);
      logger.debug(`New: ${result.checksum}`);
    } else {
      logger.info("Volume unchanged, using cached build");
    }
  }

  return {
    needsRebuild,
    currentChecksum: result.checksum,
    storedChecksum,
    reason: needsRebuild ? "Content changed" : undefined,
  };
}

/**
 * Format file size for display
 *
 * @param bytes - Size in bytes
 * @returns Formatted string
 *
 * @example
 * ```typescript
 * formatFileSize(1024) // "1.00 KB"
 * ```
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
