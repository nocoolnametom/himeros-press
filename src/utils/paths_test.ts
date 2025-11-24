/**
 * Tests for path utilities
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import { join } from "@std/path";
import {
  buildStoryPaths,
  ensureAbsolute,
  ensureDir,
  findProjectRoot,
  getBaseConfigPath,
  getVolumeConfigPath,
  isDirectory,
  isFile,
  isPathWithin,
  makeRelative,
  parseStoryPath,
  sanitizeDirname,
  sanitizeFilename,
  urlToPath,
} from "./paths.ts";

// Test directory setup
const TEST_DIR = await Deno.makeTempDir({ prefix: "himeros_test_paths_" });

async function cleanup() {
  try {
    await Deno.remove(TEST_DIR, { recursive: true });
  } catch {
    // Ignore cleanup errors
  }
}

// Clean up after all tests
globalThis.addEventListener("unload", cleanup);

Deno.test("paths - sanitizeFilename() removes invalid characters", () => {
  assertEquals(sanitizeFilename("My Story: Part 1/2"), "my_story_part_1_2");
  assertEquals(sanitizeFilename("File (with) [brackets]"), "file_with_brackets");
  assertEquals(sanitizeFilename("Multiple   Spaces"), "multiple_spaces");
});

Deno.test("paths - sanitizeFilename() handles special characters", () => {
  assertEquals(sanitizeFilename("story!@#$%^&*()"), "story");
  assertEquals(sanitizeFilename("_leading_and_trailing_"), "leading_and_trailing");
});

Deno.test("paths - sanitizeDirname() preserves readable format", () => {
  assertEquals(sanitizeDirname("Author Name!"), "Author_Name");
  assertEquals(sanitizeDirname("Series: The Story"), "Series_The_Story");
});

Deno.test("paths - sanitizeDirname() removes filesystem-invalid chars", () => {
  assertEquals(sanitizeDirname('Author/Name\\With:Invalid*Chars?'), "Author_Name_With_Invalid_Chars");
  assertEquals(sanitizeDirname("Multiple   Spaces"), "Multiple_Spaces");
});

Deno.test("paths - parseStoryPath() extracts components", () => {
  const result = parseStoryPath("vol1/Author/story.md");

  assertEquals(result?.volume, "vol1");
  assertEquals(result?.author, "Author");
  assertEquals(result?.story, "story");
  assertEquals(result?.extension, ".md");
});

Deno.test("paths - parseStoryPath() handles absolute paths", () => {
  const result = parseStoryPath("/home/user/project/vol1/Author/story.yaml");

  assertEquals(result?.volume, "vol1");
  assertEquals(result?.author, "Author");
  assertEquals(result?.story, "story");
  assertEquals(result?.extension, ".yaml");
});

Deno.test("paths - parseStoryPath() returns null on invalid path", () => {
  assertEquals(parseStoryPath("story.md"), null);
  assertEquals(parseStoryPath("vol1/story.md"), null);
  assertEquals(parseStoryPath(""), null);
});

Deno.test("paths - buildStoryPaths() constructs correct paths", () => {
  const paths = buildStoryPaths("/home/user/project", "vol1", "Author", "story");

  assertEquals(paths.directory, "/home/user/project/vol1/Author");
  assertEquals(paths.markdown, "/home/user/project/vol1/Author/story.md");
  assertEquals(paths.metadata, "/home/user/project/vol1/Author/story.yaml");
});

Deno.test("paths - getVolumeConfigPath() returns correct path", () => {
  const path = getVolumeConfigPath("/home/user/project", "vol1");

  assertEquals(path, "/home/user/project/vol1/himeros.conf");
});

Deno.test("paths - getBaseConfigPath() returns correct path", () => {
  const path = getBaseConfigPath("/home/user/project");

  assertEquals(path, "/home/user/project/himeros.conf");
});

Deno.test("paths - ensureAbsolute() makes relative paths absolute", () => {
  const result = ensureAbsolute("./vol1", "/home/user/project");

  assertEquals(result, "/home/user/project/vol1");
});

Deno.test("paths - ensureAbsolute() preserves absolute paths", () => {
  const result = ensureAbsolute("/home/user/vol1");

  assertEquals(result, "/home/user/vol1");
});

Deno.test("paths - makeRelative() creates relative path", () => {
  const result = makeRelative("/home/user/project/vol1", "/home/user/project");

  assertEquals(result, "vol1");
});

Deno.test("paths - makeRelative() handles nested paths", () => {
  const result = makeRelative(
    "/home/user/project/vol1/Author/story.md",
    "/home/user/project",
  );

  assertEquals(result, "vol1/Author/story.md");
});

Deno.test("paths - urlToPath() converts file URL", () => {
  const result = urlToPath("file:///home/user/file.txt");

  assertEquals(result, "/home/user/file.txt");
});

Deno.test("paths - urlToPath() preserves regular path", () => {
  const result = urlToPath("/home/user/file.txt");

  assertEquals(result, "/home/user/file.txt");
});

Deno.test("paths - isPathWithin() validates safe paths", () => {
  assertEquals(
    isPathWithin("/home/user/project/file.txt", "/home/user/project"),
    true,
  );
  assertEquals(
    isPathWithin("./vol1/story.md", "/home/user/project"),
    true,
  );
});

Deno.test("paths - isPathWithin() rejects directory traversal", () => {
  assertEquals(
    isPathWithin("/etc/passwd", "/home/user/project"),
    false,
  );
  assertEquals(
    isPathWithin("../../../etc/passwd", "/home/user/project"),
    false,
  );
});

Deno.test("paths - ensureDir() creates directory", async () => {
  const testDir = join(TEST_DIR, "new", "nested", "dir");

  await ensureDir(testDir);

  const stat = await Deno.stat(testDir);
  assertEquals(stat.isDirectory, true);
});

Deno.test("paths - ensureDir() is idempotent", async () => {
  const testDir = join(TEST_DIR, "existing");

  await ensureDir(testDir);
  await ensureDir(testDir); // Should not throw

  const stat = await Deno.stat(testDir);
  assertEquals(stat.isDirectory, true);
});

Deno.test("paths - isFile() detects files", async () => {
  const testFile = join(TEST_DIR, "test.txt");
  await Deno.writeTextFile(testFile, "test");

  assertEquals(await isFile(testFile), true);
});

Deno.test("paths - isFile() returns false for directories", async () => {
  const testDir = join(TEST_DIR, "dir");
  await Deno.mkdir(testDir);

  assertEquals(await isFile(testDir), false);
});

Deno.test("paths - isFile() returns false for non-existent paths", async () => {
  assertEquals(await isFile(join(TEST_DIR, "nonexistent")), false);
});

Deno.test("paths - isDirectory() detects directories", async () => {
  const testDir = join(TEST_DIR, "testdir");
  await Deno.mkdir(testDir);

  assertEquals(await isDirectory(testDir), true);
});

Deno.test("paths - isDirectory() returns false for files", async () => {
  const testFile = join(TEST_DIR, "file.txt");
  await Deno.writeTextFile(testFile, "test");

  assertEquals(await isDirectory(testFile), false);
});

Deno.test("paths - isDirectory() returns false for non-existent paths", async () => {
  assertEquals(await isDirectory(join(TEST_DIR, "nonexistent")), false);
});

Deno.test("paths - findProjectRoot() finds config file", async () => {
  const projectDir = join(TEST_DIR, "project");
  const subDir = join(projectDir, "vol1", "Author");

  await Deno.mkdir(subDir, { recursive: true });
  await Deno.writeTextFile(join(projectDir, "himeros.conf"), "volumes: [vol1]\n");

  const root = await findProjectRoot(subDir);

  assertEquals(root, projectDir);
});

Deno.test("paths - findProjectRoot() returns null when not found", async () => {
  const testDir = join(TEST_DIR, "no-project");
  await Deno.mkdir(testDir);

  const root = await findProjectRoot(testDir);

  assertEquals(root, null);
});
