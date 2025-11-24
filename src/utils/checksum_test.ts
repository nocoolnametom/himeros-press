/**
 * Tests for checksum utilities
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import { join } from "@std/path";
import {
  checkVolumeNeedsRebuild,
  combineHashes,
  compareChecksums,
  fnv1a,
  formatFileSize,
  generateVolumeChecksum,
  hashDirectory,
  hashFile,
} from "./checksum.ts";

// Test directory setup
const TEST_DIR = await Deno.makeTempDir({ prefix: "himeros_test_checksum_" });

async function cleanup() {
  try {
    await Deno.remove(TEST_DIR, { recursive: true });
  } catch {
    // Ignore cleanup errors
  }
}

// Clean up after all tests
globalThis.addEventListener("unload", cleanup);

Deno.test("checksum - fnv1a() produces consistent hashes", () => {
  const hash1 = fnv1a("hello world");
  const hash2 = fnv1a("hello world");

  assertEquals(hash1, hash2);
});

Deno.test("checksum - fnv1a() produces different hashes for different inputs", () => {
  const hash1 = fnv1a("hello");
  const hash2 = fnv1a("world");

  assertEquals(hash1 === hash2, false);
});

Deno.test("checksum - fnv1a() returns 16-character hex string", () => {
  const hash = fnv1a("test");

  assertEquals(typeof hash, "string");
  assertEquals(hash.length, 16);
  assertEquals(/^[0-9a-f]{16}$/.test(hash), true);
});

Deno.test("checksum - fnv1a() handles empty string", () => {
  const hash = fnv1a("");

  assertEquals(typeof hash, "string");
  assertEquals(hash.length, 16);
});

Deno.test("checksum - fnv1a() handles unicode", () => {
  const hash = fnv1a("Hello 世界 🌍");

  assertEquals(typeof hash, "string");
  assertEquals(hash.length, 16);
});

Deno.test("checksum - hashFile() hashes file contents", async () => {
  const testFile = join(TEST_DIR, "test.txt");
  await Deno.writeTextFile(testFile, "test content");

  const hash = await hashFile(testFile);

  assertEquals(typeof hash, "string");
  assertEquals(hash.length, 16);
  assertEquals(hash, fnv1a("test content"));
});

Deno.test("checksum - hashFile() produces consistent hashes", async () => {
  const testFile = join(TEST_DIR, "consistent.txt");
  await Deno.writeTextFile(testFile, "same content");

  const hash1 = await hashFile(testFile);
  const hash2 = await hashFile(testFile);

  assertEquals(hash1, hash2);
});

Deno.test("checksum - hashFile() detects content changes", async () => {
  const testFile = join(TEST_DIR, "changes.txt");
  await Deno.writeTextFile(testFile, "original");
  const hash1 = await hashFile(testFile);

  await Deno.writeTextFile(testFile, "modified");
  const hash2 = await hashFile(testFile);

  assertEquals(hash1 === hash2, false);
});

Deno.test("checksum - combineHashes() combines multiple hashes", () => {
  const hash1 = fnv1a("test1");
  const hash2 = fnv1a("test2");
  const hash3 = fnv1a("test3");

  const combined = combineHashes([hash1, hash2, hash3]);

  assertEquals(typeof combined, "string");
  assertEquals(combined.length, 16);
});

Deno.test("checksum - combineHashes() is order-sensitive", () => {
  const hash1 = fnv1a("a");
  const hash2 = fnv1a("b");

  const combined1 = combineHashes([hash1, hash2]);
  const combined2 = combineHashes([hash2, hash1]);

  assertEquals(combined1 === combined2, false);
});

Deno.test("checksum - combineHashes() handles empty array", () => {
  const combined = combineHashes([]);

  assertEquals(typeof combined, "string");
  assertEquals(combined.length, 16);
});

Deno.test("checksum - hashDirectory() finds matching files", async () => {
  const testDir = join(TEST_DIR, "dir1");
  await Deno.mkdir(testDir, { recursive: true });

  await Deno.writeTextFile(join(testDir, "file1.md"), "content1");
  await Deno.writeTextFile(join(testDir, "file2.md"), "content2");
  await Deno.writeTextFile(join(testDir, "file3.txt"), "content3");

  const hashes = await hashDirectory(testDir, ["**/*.md"]);

  assertEquals(hashes.length, 2);
  assertEquals(hashes[0].path.endsWith(".md"), true);
  assertEquals(hashes[1].path.endsWith(".md"), true);
});

Deno.test("checksum - hashDirectory() handles nested directories", async () => {
  const testDir = join(TEST_DIR, "nested");
  const subDir = join(testDir, "sub");
  await Deno.mkdir(subDir, { recursive: true });

  await Deno.writeTextFile(join(testDir, "root.md"), "root");
  await Deno.writeTextFile(join(subDir, "nested.md"), "nested");

  const hashes = await hashDirectory(testDir, ["**/*.md"]);

  assertEquals(hashes.length, 2);
});

Deno.test("checksum - hashDirectory() sorts results by path", async () => {
  const testDir = join(TEST_DIR, "sorted");
  await Deno.mkdir(testDir, { recursive: true });

  await Deno.writeTextFile(join(testDir, "c.md"), "c");
  await Deno.writeTextFile(join(testDir, "a.md"), "a");
  await Deno.writeTextFile(join(testDir, "b.md"), "b");

  const hashes = await hashDirectory(testDir, ["**/*.md"]);

  assertEquals(hashes[0].path.endsWith("a.md"), true);
  assertEquals(hashes[1].path.endsWith("b.md"), true);
  assertEquals(hashes[2].path.endsWith("c.md"), true);
});

Deno.test("checksum - hashDirectory() includes file sizes", async () => {
  const testDir = join(TEST_DIR, "sizes");
  await Deno.mkdir(testDir, { recursive: true });

  await Deno.writeTextFile(join(testDir, "file.md"), "test content");

  const hashes = await hashDirectory(testDir, ["**/*.md"]);

  assertEquals(hashes[0].size, "test content".length);
});

Deno.test("checksum - generateVolumeChecksum() hashes all file types", async () => {
  const volDir = join(TEST_DIR, "volume1");
  await Deno.mkdir(volDir, { recursive: true });

  await Deno.writeTextFile(join(volDir, "story.md"), "story");
  await Deno.writeTextFile(join(volDir, "story.yaml"), "metadata");
  await Deno.writeTextFile(join(volDir, "image.jpg"), "image");

  const result = await generateVolumeChecksum(volDir);

  assertEquals(result.files.markdown.length, 1);
  assertEquals(result.files.metadata.length, 1);
  assertEquals(result.files.images.length, 1);
  assertEquals(result.totalFiles, 3);
});

Deno.test("checksum - generateVolumeChecksum() produces consistent checksum", async () => {
  const volDir = join(TEST_DIR, "volume2");
  await Deno.mkdir(volDir, { recursive: true });

  await Deno.writeTextFile(join(volDir, "story.md"), "content");

  const result1 = await generateVolumeChecksum(volDir);
  const result2 = await generateVolumeChecksum(volDir);

  assertEquals(result1.checksum, result2.checksum);
});

Deno.test("checksum - generateVolumeChecksum() detects content changes", async () => {
  const volDir = join(TEST_DIR, "volume3");
  await Deno.mkdir(volDir, { recursive: true });

  await Deno.writeTextFile(join(volDir, "story.md"), "original");
  const result1 = await generateVolumeChecksum(volDir);

  await Deno.writeTextFile(join(volDir, "story.md"), "modified");
  const result2 = await generateVolumeChecksum(volDir);

  assertEquals(result1.checksum === result2.checksum, false);
});

Deno.test("checksum - generateVolumeChecksum() detects new files", async () => {
  const volDir = join(TEST_DIR, "volume4");
  await Deno.mkdir(volDir, { recursive: true });

  await Deno.writeTextFile(join(volDir, "story1.md"), "content");
  const result1 = await generateVolumeChecksum(volDir);

  await Deno.writeTextFile(join(volDir, "story2.md"), "more content");
  const result2 = await generateVolumeChecksum(volDir);

  assertEquals(result1.checksum === result2.checksum, false);
  assertEquals(result2.totalFiles, 2);
});

Deno.test("checksum - generateVolumeChecksum() calculates total size", async () => {
  const volDir = join(TEST_DIR, "volume5");
  await Deno.mkdir(volDir, { recursive: true });

  const content1 = "test content 1";
  const content2 = "test content 2";
  await Deno.writeTextFile(join(volDir, "file1.md"), content1);
  await Deno.writeTextFile(join(volDir, "file2.md"), content2);

  const result = await generateVolumeChecksum(volDir);

  assertEquals(result.totalSize, content1.length + content2.length);
});

Deno.test("checksum - generateVolumeChecksum() tracks duration", async () => {
  const volDir = join(TEST_DIR, "volume6");
  await Deno.mkdir(volDir, { recursive: true });

  await Deno.writeTextFile(join(volDir, "story.md"), "content");

  const result = await generateVolumeChecksum(volDir);

  assertEquals(typeof result.duration, "number");
  assertEquals(result.duration >= 0, true);
});

Deno.test("checksum - compareChecksums() detects matches", () => {
  const hash = fnv1a("test");

  assertEquals(compareChecksums(hash, hash), true);
});

Deno.test("checksum - compareChecksums() detects differences", () => {
  const hash1 = fnv1a("test1");
  const hash2 = fnv1a("test2");

  assertEquals(compareChecksums(hash1, hash2), false);
});

Deno.test("checksum - checkVolumeNeedsRebuild() detects no stored checksum", async () => {
  const volDir = join(TEST_DIR, "rebuild1");
  await Deno.mkdir(volDir, { recursive: true });
  await Deno.writeTextFile(join(volDir, "story.md"), "content");

  const result = await checkVolumeNeedsRebuild(volDir, undefined);

  assertEquals(result.needsRebuild, true);
  assertEquals(result.reason, "No stored checksum (first build)");
});

Deno.test("checksum - checkVolumeNeedsRebuild() detects unchanged volume", async () => {
  const volDir = join(TEST_DIR, "rebuild2");
  await Deno.mkdir(volDir, { recursive: true });
  await Deno.writeTextFile(join(volDir, "story.md"), "content");

  const { checksum } = await generateVolumeChecksum(volDir);
  const result = await checkVolumeNeedsRebuild(volDir, checksum);

  assertEquals(result.needsRebuild, false);
  assertEquals(result.reason, undefined);
});

Deno.test("checksum - checkVolumeNeedsRebuild() detects changed volume", async () => {
  const volDir = join(TEST_DIR, "rebuild3");
  await Deno.mkdir(volDir, { recursive: true });
  await Deno.writeTextFile(join(volDir, "story.md"), "original");

  const { checksum: oldChecksum } = await generateVolumeChecksum(volDir);

  await Deno.writeTextFile(join(volDir, "story.md"), "modified");

  const result = await checkVolumeNeedsRebuild(volDir, oldChecksum);

  assertEquals(result.needsRebuild, true);
  assertEquals(result.reason, "Content changed");
});

Deno.test("checksum - formatFileSize() formats bytes", () => {
  assertEquals(formatFileSize(500), "500 B");
  assertEquals(formatFileSize(1024), "1.00 KB");
  assertEquals(formatFileSize(1024 * 1024), "1.00 MB");
  assertEquals(formatFileSize(1024 * 1024 * 1024), "1.00 GB");
});

Deno.test("checksum - formatFileSize() formats with decimals", () => {
  assertEquals(formatFileSize(1536), "1.50 KB");
  assertEquals(formatFileSize(2.5 * 1024 * 1024), "2.50 MB");
});

Deno.test("checksum - volume checksum is reproducible", async () => {
  const volDir = join(TEST_DIR, "reproducible");
  const authorDir = join(volDir, "Author");
  await Deno.mkdir(authorDir, { recursive: true });

  await Deno.writeTextFile(join(authorDir, "story1.md"), "Story 1 content");
  await Deno.writeTextFile(join(authorDir, "story1.yaml"), "url: test");
  await Deno.writeTextFile(join(authorDir, "story2.md"), "Story 2 content");

  const result1 = await generateVolumeChecksum(volDir);
  const result2 = await generateVolumeChecksum(volDir);
  const result3 = await generateVolumeChecksum(volDir);

  assertEquals(result1.checksum, result2.checksum);
  assertEquals(result2.checksum, result3.checksum);
});
