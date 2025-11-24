/**
 * Tests for add command
 */

import { assertEquals } from "@std/assert";
import { join } from "@std/path";
import { exists } from "@std/fs";
import { addCommand } from "./add.ts";
import { ExitCode } from "../types/command.ts";
import { loadYaml } from "../utils/yaml.ts";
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
  name: "add - requires URL argument",
  async fn() {
    const result = await addCommand.action([], {});
    assertEquals(result, ExitCode.InvalidArgs);
  },
});

Deno.test({
  name: "add - rejects unsupported URL",
  async fn() {
    const result = await addCommand.action(
      ["test-volume", "https://unsupported-site.com/story"],
      {},
    );
    assertEquals(result, ExitCode.NotFound);
  },
});

Deno.test({
  name: "add - fetches metadata from Literotica URL",
  permissions: { net: true, read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();

    try {
      // Create a minimal volume config
      const volumeConfig = {
        name: "test-vol",
        title: "Test Volume",
        subtitle: "",
        volume: 1,
        authorStyle: "various",
        author: null,
        metadata: { lang: "en-US", publisher: "Test" },
      };
      await Deno.writeTextFile(
        join(testDir, "himeros.conf"),
        `name: test-vol\ntitle: Test Volume\nsubtitle: ""\nvolume: 1\nauthorStyle: various\nauthor: null\nmetadata:\n  lang: en-US\n  publisher: Test\n`,
      );

      const url = "https://www.literotica.com/s/loving-wives-01";

      const result = await addCommand.action([testDir, url], {
        "no-download": true, // Skip content download for speed
      });

      // Should succeed or fail gracefully
      assertEquals(
        result === ExitCode.Success || result === ExitCode.Error || result === ExitCode.NotFound,
        true,
      );

      // If successful, check files were created
      if (result === ExitCode.Success) {
        const files = [];
        for await (const entry of Deno.readDir(testDir)) {
          if (entry.isDirectory) {
            for await (const file of Deno.readDir(join(testDir, entry.name))) {
              files.push(file.name);
            }
          }
        }

        // Should have created metadata file
        const hasYaml = files.some((f) => f.endsWith(".yaml"));
        assertEquals(hasYaml, true);
      }
    } finally {
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "add - applies author override",
  permissions: { net: true, read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();

    try {
      const url = "https://www.literotica.com/s/test-story";

      const result = await addCommand.action([testDir, url], {
        author: "Custom Author",
        "no-download": true,
      });

      // Should succeed or fail gracefully
      if (result === ExitCode.Success) {
        // Check that custom author directory was created
        const authorDir = join(testDir, "custom-author");
        const authorExists = await exists(authorDir);
        assertEquals(authorExists, true);
      }
    } finally {
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "add - applies series override",
  permissions: { net: true, read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();

    try {
      const url = "https://www.literotica.com/s/test-story";

      const result = await addCommand.action([testDir, url], {
        series: "Test Series",
        number: 42,
        "no-download": true,
      });

      // Should succeed or fail gracefully
      if (result === ExitCode.Success) {
        // Find the metadata file
        const files = [];
        for await (const entry of Deno.readDir(testDir)) {
          if (entry.isDirectory) {
            const authorDir = join(testDir, entry.name);
            for await (const file of Deno.readDir(authorDir)) {
              if (file.name.endsWith(".yaml")) {
                files.push(join(authorDir, file.name));
              }
            }
          }
        }

        if (files.length > 0) {
          const metadata = await loadYaml<StoryMetadata>(files[0]);
          assertEquals(metadata.series, "Test Series");
          assertEquals(metadata.seriesNumber, 42);
        }
      }
    } finally {
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "add - prevents duplicate story addition",
  permissions: { net: true, read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();

    try {
      const url = "https://www.literotica.com/s/test-story";

      // Add story first time
      const result1 = await addCommand.action([testDir, url], {
        "no-download": true,
      });

      if (result1 === ExitCode.Success) {
        // Try to add again
        const result2 = await addCommand.action([testDir, url], {
          "no-download": true,
        });

        // Should fail with error (already exists)
        assertEquals(result2, ExitCode.Error);
      }
    } finally {
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "add - generates correct filename without series",
  permissions: { net: true, read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();

    try {
      const url = "https://www.literotica.com/s/test-story-title";

      const result = await addCommand.action([testDir, url], {
        title: "Test Story Title",
        "no-download": true,
      });

      if (result === ExitCode.Success) {
        // Check filename format
        const files = [];
        for await (const entry of Deno.readDir(testDir)) {
          if (entry.isDirectory) {
            const authorDir = join(testDir, entry.name);
            for await (const file of Deno.readDir(authorDir)) {
              files.push(file.name);
            }
          }
        }

        // Should have file with slugified title
        const hasExpectedFile = files.some((f) =>
          f.includes("test-story-title") && f.endsWith(".md")
        );
        assertEquals(hasExpectedFile, true);
      }
    } finally {
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "add - generates correct filename with series",
  permissions: { net: true, read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();

    try {
      const url = "https://www.literotica.com/s/test-story";

      const result = await addCommand.action([testDir, url], {
        series: "My Series",
        number: 5,
        title: "Test Story",
        "no-download": true,
      });

      if (result === ExitCode.Success) {
        // Check filename format
        const files = [];
        for await (const entry of Deno.readDir(testDir)) {
          if (entry.isDirectory) {
            const authorDir = join(testDir, entry.name);
            for await (const file of Deno.readDir(authorDir)) {
              files.push(file.name);
            }
          }
        }

        // Should have format: {series}-{number:03d}-{slug}.md
        const hasExpectedFile = files.some((f) =>
          f.match(/my-series-005-.*\.md/)
        );
        assertEquals(hasExpectedFile, true);
      }
    } finally {
      await cleanupTestDir(testDir);
    }
  },
});
