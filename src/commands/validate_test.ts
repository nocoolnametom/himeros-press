/**
 * Tests for validate command
 */

import { assertEquals } from "@std/assert";
import { join } from "@std/path";
import { validateCommand } from "./validate.ts";
import { initCommand } from "./init.ts";
import { ExitCode } from "../types/command.ts";
import { saveYaml } from "../utils/yaml.ts";
import { ensureDir } from "../utils/paths.ts";
import type { StoryMetadata } from "../types/config.ts";

// Test helpers
async function cleanupTestDir(dir: string) {
  try {
    await Deno.remove(dir, { recursive: true });
  } catch {
    // Ignore if doesn't exist
  }
}

Deno.test({
  name: "validate - succeeds with valid project",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      // Create valid project
      await initCommand.action(["vol01"], {
        title: "Test Collection",
      });

      // Add a valid story
      const authorDir = join(testDir, "vol01", "Test_Author");
      await ensureDir(authorDir);

      await Deno.writeTextFile(
        join(authorDir, "test-story.md"),
        "# Test Story\n\nStory content.",
      );

      const metadata: StoryMetadata = {
        url: "https://example.com/story",
        addedAt: "2024-01-01",
        title: "Test Story",
        author: "Test Author",
      };
      await saveYaml(join(authorDir, "test-story.yaml"), metadata);

      // Validate
      const result = await validateCommand.action([], {});

      assertEquals(result, ExitCode.Success);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "validate - fails with missing base config",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      const result = await validateCommand.action([], {});

      assertEquals(result, ExitCode.Error);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "validate - detects missing metadata file",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      await initCommand.action(["vol01"], {});

      // Add story without metadata
      const authorDir = join(testDir, "vol01", "Test_Author");
      await ensureDir(authorDir);
      await Deno.writeTextFile(
        join(authorDir, "test-story.md"),
        "# Test Story\n\nContent.",
      );

      const result = await validateCommand.action([], {});

      // Should have warnings but still succeed (warnings don't fail)
      assertEquals(result, ExitCode.Success);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "validate - detects invalid date format",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      await initCommand.action(["vol01"], {});

      const authorDir = join(testDir, "vol01", "Test_Author");
      await ensureDir(authorDir);

      await Deno.writeTextFile(
        join(authorDir, "test-story.md"),
        "# Test Story\n\nContent.",
      );

      const metadata: StoryMetadata = {
        url: "https://example.com/story",
        addedAt: "2024/01/01", // Invalid format
        title: "Test Story",
      };
      await saveYaml(join(authorDir, "test-story.yaml"), metadata);

      const result = await validateCommand.action([], {});

      assertEquals(result, ExitCode.Error);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "validate - detects series numbering issues",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      await initCommand.action(["vol01"], {});

      const authorDir = join(testDir, "vol01", "Test_Author");
      await ensureDir(authorDir);

      // Add story 1
      await Deno.writeTextFile(
        join(authorDir, "story-001.md"),
        "# Story 1\n\nContent.",
      );
      await saveYaml(join(authorDir, "story-001.yaml"), {
        url: "https://example.com/story1",
        addedAt: "2024-01-01",
        series: "Test Series",
        seriesNumber: 1,
      });

      // Add story 3 (skip 2 - gap)
      await Deno.writeTextFile(
        join(authorDir, "story-003.md"),
        "# Story 3\n\nContent.",
      );
      await saveYaml(join(authorDir, "story-003.yaml"), {
        url: "https://example.com/story3",
        addedAt: "2024-01-03",
        series: "Test Series",
        seriesNumber: 3,
      });

      const result = await validateCommand.action([], {});

      // Should succeed (gaps are warnings)
      assertEquals(result, ExitCode.Success);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "validate - strict mode treats warnings as errors",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      await initCommand.action(["vol01"], {});

      // Add story without metadata (warning)
      const authorDir = join(testDir, "vol01", "Test_Author");
      await ensureDir(authorDir);
      await Deno.writeTextFile(
        join(authorDir, "test-story.md"),
        "# Test Story\n\nContent.",
      );

      const result = await validateCommand.action([], { strict: true });

      // Should fail in strict mode
      assertEquals(result, ExitCode.Error);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "validate - validates specific volume",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      // Create two volumes
      await initCommand.action(["vol01"], {});
      await initCommand.action(["vol02"], {});

      // Validate only vol01
      const result = await validateCommand.action(["vol01"], {});

      assertEquals(result, ExitCode.Success);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});
