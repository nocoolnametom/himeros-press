/**
 * Path utilities for HimerosPress
 *
 * Provides functions for path manipulation, resolution, and validation.
 *
 * @module
 */

import {
  dirname,
  fromFileUrl,
  isAbsolute,
  join,
  normalize,
  relative,
  resolve,
} from "@std/path";
import { exists } from "@std/fs";

/**
 * Find the project root directory
 *
 * Searches upward from the given directory to find a directory containing
 * a himeros.conf file, which indicates the project root.
 *
 * @param startDir - Directory to start search from (default: current directory)
 * @returns Project root path, or null if not found
 *
 * @example
 * ```typescript
 * const root = await findProjectRoot();
 * if (!root) {
 *   console.error("Not in a himeros-press project");
 *   Deno.exit(1);
 * }
 * ```
 */
export async function findProjectRoot(
  startDir: string = Deno.cwd(),
): Promise<string | null> {
  let currentDir = resolve(startDir);

  while (true) {
    const configPath = join(currentDir, "himeros.conf");
    if (await exists(configPath)) {
      return currentDir;
    }

    // Move up one directory
    const parentDir = dirname(currentDir);
    if (parentDir === currentDir) {
      // Reached filesystem root
      break;
    }
    currentDir = parentDir;
  }

  return null;
}

/**
 * Ensure a path is absolute
 *
 * If path is relative, resolves it relative to base directory.
 *
 * @param path - Path to make absolute
 * @param base - Base directory (default: current directory)
 * @returns Absolute path
 *
 * @example
 * ```typescript
 * const absPath = ensureAbsolute("./vol1");
 * // Returns: "/home/user/my-book/vol1"
 * ```
 */
export function ensureAbsolute(path: string, base: string = Deno.cwd()): string {
  if (isAbsolute(path)) {
    return normalize(path);
  }
  return normalize(join(base, path));
}

/**
 * Make a path relative to a base directory
 *
 * @param path - Path to make relative
 * @param base - Base directory (default: current directory)
 * @returns Relative path
 *
 * @example
 * ```typescript
 * const relPath = makeRelative("/home/user/my-book/vol1", "/home/user/my-book");
 * // Returns: "vol1"
 * ```
 */
export function makeRelative(path: string, base: string = Deno.cwd()): string {
  return relative(base, path);
}

/**
 * Sanitize a filename by removing invalid characters
 *
 * Replaces spaces, slashes, and other problematic characters with underscores.
 * Ensures the filename is safe for all filesystems.
 *
 * @param filename - Filename to sanitize
 * @returns Sanitized filename
 *
 * @example
 * ```typescript
 * const safe = sanitizeFilename("My Story: Part 1/2");
 * // Returns: "my_story_part_1_2"
 * ```
 */
export function sanitizeFilename(filename: string): string {
  return filename
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_") // Replace invalid chars with underscore
    .replace(/_+/g, "_") // Collapse multiple underscores
    .replace(/^_|_$/g, ""); // Trim leading/trailing underscores
}

/**
 * Sanitize a directory name (author or series)
 *
 * Similar to sanitizeFilename but preserves more characters for readability.
 *
 * @param dirname - Directory name to sanitize
 * @returns Sanitized directory name
 *
 * @example
 * ```typescript
 * const safe = sanitizeDirname("Author Name!");
 * // Returns: "Author_Name"
 * ```
 */
export function sanitizeDirname(dirname: string): string {
  return dirname
    .replace(/[/\\:*?"<>|!@#$%^&()[\]{}+=;',]/g, "_") // Replace invalid/problematic chars
    .replace(/\s+/g, "_") // Replace whitespace with underscore
    .replace(/_+/g, "_") // Collapse multiple underscores
    .replace(/^_|_$/g, ""); // Trim leading/trailing underscores
}

/**
 * Get story path components
 *
 * Parses a story path and extracts volume, author/series, and story name.
 *
 * @param storyPath - Path to story file
 * @returns Path components or null if invalid
 *
 * @example
 * ```typescript
 * const parts = parseStoryPath("./vol1/Author/story.md");
 * // Returns: { volume: "vol1", author: "Author", story: "story" }
 * ```
 */
export function parseStoryPath(storyPath: string): {
  volume: string;
  author: string;
  story: string;
  extension: string;
} | null {
  const normalized = normalize(storyPath);
  const parts = normalized.split("/");

  // Expect: vol1/Author/story.md or vol1/Author/story.yaml
  if (parts.length < 3) {
    return null;
  }

  const volume = parts[parts.length - 3];
  const author = parts[parts.length - 2];
  const filename = parts[parts.length - 1];

  const lastDot = filename.lastIndexOf(".");
  if (lastDot === -1) {
    return null;
  }

  const story = filename.substring(0, lastDot);
  const extension = filename.substring(lastDot);

  return { volume, author, story, extension };
}

/**
 * Build story paths
 *
 * Constructs paths for story markdown and metadata files.
 *
 * @param projectRoot - Project root directory
 * @param volume - Volume name
 * @param author - Author or series name
 * @param story - Story name
 * @returns Paths for markdown and metadata files
 *
 * @example
 * ```typescript
 * const paths = buildStoryPaths("/home/user/my-book", "vol1", "Author", "story");
 * // Returns: {
 * //   markdown: "/home/user/my-book/vol1/Author/story.md",
 * //   metadata: "/home/user/my-book/vol1/Author/story.yaml"
 * // }
 * ```
 */
export function buildStoryPaths(
  projectRoot: string,
  volume: string,
  author: string,
  story: string,
): {
  markdown: string;
  metadata: string;
  directory: string;
} {
  const directory = join(projectRoot, volume, author);
  return {
    directory,
    markdown: join(directory, `${story}.md`),
    metadata: join(directory, `${story}.yaml`),
  };
}

/**
 * Get volume config path
 *
 * @param projectRoot - Project root directory
 * @param volume - Volume name
 * @returns Path to volume config file
 *
 * @example
 * ```typescript
 * const configPath = getVolumeConfigPath("/home/user/my-book", "vol1");
 * // Returns: "/home/user/my-book/vol1/himeros.conf"
 * ```
 */
export function getVolumeConfigPath(projectRoot: string, volume: string): string {
  return join(projectRoot, volume, "himeros.conf");
}

/**
 * Get base config path
 *
 * @param projectRoot - Project root directory
 * @returns Path to base config file
 *
 * @example
 * ```typescript
 * const configPath = getBaseConfigPath("/home/user/my-book");
 * // Returns: "/home/user/my-book/himeros.conf"
 * ```
 */
export function getBaseConfigPath(projectRoot: string): string {
  return join(projectRoot, "himeros.conf");
}

/**
 * Convert file URL to path
 *
 * Handles both file:// URLs and regular paths.
 *
 * @param pathOrUrl - File path or file:// URL
 * @returns Filesystem path
 *
 * @example
 * ```typescript
 * const path = urlToPath("file:///home/user/file.txt");
 * // Returns: "/home/user/file.txt"
 *
 * const path2 = urlToPath("/home/user/file.txt");
 * // Returns: "/home/user/file.txt"
 * ```
 */
export function urlToPath(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("file://")) {
    return fromFileUrl(pathOrUrl);
  }
  return pathOrUrl;
}

/**
 * Validate that a path is within a base directory
 *
 * Prevents directory traversal attacks.
 *
 * @param path - Path to validate
 * @param base - Base directory
 * @returns true if path is within base directory
 *
 * @example
 * ```typescript
 * const safe = isPathWithin("/home/user/project/file.txt", "/home/user/project");
 * // Returns: true
 *
 * const unsafe = isPathWithin("/etc/passwd", "/home/user/project");
 * // Returns: false
 * ```
 */
export function isPathWithin(path: string, base: string): boolean {
  const absPath = ensureAbsolute(path, base);
  const absBase = ensureAbsolute(base);
  const rel = relative(absBase, absPath);

  // If relative path starts with "..", it's outside base
  return !rel.startsWith("..") && !isAbsolute(rel);
}

/**
 * Ensure a directory exists
 *
 * Creates directory and all parent directories if they don't exist.
 *
 * @param dirPath - Directory path
 * @throws Error if creation fails
 *
 * @example
 * ```typescript
 * await ensureDir("/home/user/my-book/vol1/Author");
 * ```
 */
export async function ensureDir(dirPath: string): Promise<void> {
  await Deno.mkdir(dirPath, { recursive: true });
}

/**
 * Check if a path exists and is a file
 *
 * @param path - Path to check
 * @returns true if path exists and is a file
 *
 * @example
 * ```typescript
 * if (await isFile("./story.md")) {
 *   // Process file
 * }
 * ```
 */
export async function isFile(path: string): Promise<boolean> {
  try {
    const stat = await Deno.stat(path);
    return stat.isFile;
  } catch {
    return false;
  }
}

/**
 * Check if a path exists and is a directory
 *
 * @param path - Path to check
 * @returns true if path exists and is a directory
 *
 * @example
 * ```typescript
 * if (await isDirectory("./vol1")) {
 *   // Process directory
 * }
 * ```
 */
export async function isDirectory(path: string): Promise<boolean> {
  try {
    const stat = await Deno.stat(path);
    return stat.isDirectory;
  } catch {
    return false;
  }
}
