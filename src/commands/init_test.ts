/**
 * Tests for init command
 */

import { assertEquals } from "@std/assert";
import { join } from "@std/path";
import { exists } from "@std/fs";
import { initCommand } from "./init.ts";
import { ExitCode } from "../types/command.ts";
import { loadYaml } from "../utils/yaml.ts";
import type { BaseConfig, VolumeConfig } from "../types/config.ts";

// Test helpers
async function cleanupTestDir(dir: string) {
  try {
    await Deno.remove(dir, { recursive: true });
  } catch {
    // Ignore if doesn't exist
  }
}

Deno.test({
  name: "init - creates new project with volume",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      // Change to test directory
      Deno.chdir(testDir);

      const result = await initCommand.action(["vol01"], {
        title: "Test Collection",
        subtitle: "Volume One",
        project: "Test Project",
      });

      assertEquals(result, ExitCode.Success);

      // Check base config created
      const baseConfigPath = join(testDir, "himeros.conf");
      assertEquals(await exists(baseConfigPath), true);

      const baseConfig = await loadYaml<BaseConfig>(baseConfigPath);
      assertEquals(baseConfig.project?.name, "Test Project");
      assertEquals(baseConfig.volumes.includes("vol01"), true);

      // Check volume config created
      const volumeConfigPath = join(testDir, "vol01", "himeros.conf");
      assertEquals(await exists(volumeConfigPath), true);

      const volumeConfig = await loadYaml<VolumeConfig>(volumeConfigPath);
      assertEquals(volumeConfig.name, "vol01");
      assertEquals(volumeConfig.title, "Test Collection");
      assertEquals(volumeConfig.subtitle, "Volume One");

      // Check example directory created
      const exampleDir = join(testDir, "vol01", "Example_Author");
      assertEquals(await exists(exampleDir), true);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "init - adds volume to existing project",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      // Create initial project
      await initCommand.action(["vol01"], {
        project: "Test Project",
      });

      // Add second volume
      const result = await initCommand.action(["vol02"], {
        title: "Second Volume",
      });

      assertEquals(result, ExitCode.Success);

      // Check base config updated
      const baseConfigPath = join(testDir, "himeros.conf");
      const baseConfig = await loadYaml<BaseConfig>(baseConfigPath);
      assertEquals(baseConfig.volumes.includes("vol01"), true);
      assertEquals(baseConfig.volumes.includes("vol02"), true);

      // Check both volume configs exist
      assertEquals(
        await exists(join(testDir, "vol01", "himeros.conf")),
        true,
      );
      assertEquals(
        await exists(join(testDir, "vol02", "himeros.conf")),
        true,
      );
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "init - prevents overwriting without force",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      // Create volume
      await initCommand.action(["vol01"], {
        title: "Original Title",
      });

      // Try to create again without force
      const result = await initCommand.action(["vol01"], {
        title: "New Title",
      });

      assertEquals(result, ExitCode.Error);

      // Check original config unchanged
      const volumeConfigPath = join(testDir, "vol01", "himeros.conf");
      const volumeConfig = await loadYaml<VolumeConfig>(volumeConfigPath);
      assertEquals(volumeConfig.title, "Original Title");
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "init - overwrites with force flag",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      // Create volume
      await initCommand.action(["vol01"], {
        title: "Original Title",
      });

      // Overwrite with force
      const result = await initCommand.action(["vol01"], {
        title: "New Title",
        force: true,
      });

      assertEquals(result, ExitCode.Success);

      // Check config updated
      const volumeConfigPath = join(testDir, "vol01", "himeros.conf");
      const volumeConfig = await loadYaml<VolumeConfig>(volumeConfigPath);
      assertEquals(volumeConfig.title, "New Title");
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "init - creates single-author volume",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      const result = await initCommand.action(["vol01"], {
        "author-style": "single",
        author: "John Doe",
      });

      assertEquals(result, ExitCode.Success);

      const volumeConfigPath = join(testDir, "vol01", "himeros.conf");
      const volumeConfig = await loadYaml<VolumeConfig>(volumeConfigPath);
      assertEquals(volumeConfig.authorStyle, "single");
      assertEquals(volumeConfig.author, "John Doe");

      // Should not create example author directory for single-author
      const exampleDir = join(testDir, "vol01", "Example_Author");
      assertEquals(await exists(exampleDir), false);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});

Deno.test({
  name: "init - uses default volume name",
  permissions: { read: true, write: true },
  async fn() {
    const testDir = await Deno.makeTempDir();
    const originalCwd = Deno.cwd();

    try {
      Deno.chdir(testDir);

      // Call without volume name
      const result = await initCommand.action([], {});

      assertEquals(result, ExitCode.Success);

      // Should create vol01 by default
      const volumeConfigPath = join(testDir, "vol01", "himeros.conf");
      assertEquals(await exists(volumeConfigPath), true);
    } finally {
      Deno.chdir(originalCwd);
      await cleanupTestDir(testDir);
    }
  },
});
