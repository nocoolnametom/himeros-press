/**
 * Tests for configuration loader
 *
 * @module
 */

import { assertEquals, assertRejects } from "@std/assert";
import { join } from "@std/path";
import type { BaseConfig, StoryMetadata, VolumeConfig } from "../types/mod.ts";
import {
  isProjectInitialized,
  loadAllVolumeConfigs,
  loadBaseConfig,
  loadStoryMetadata,
  loadStoryMetadataOrDefault,
  loadVolumeConfig,
  saveBaseConfig,
  saveStoryMetadata,
  saveVolumeConfig,
  updateStoryMetadata,
  updateVolumeConfig,
} from "./loader.ts";

// Test directory setup
const TEST_DIR = await Deno.makeTempDir({ prefix: "himeros_test_config_" });

async function cleanup() {
  try {
    await Deno.remove(TEST_DIR, { recursive: true });
  } catch {
    // Ignore cleanup errors
  }
}

// Clean up after all tests
globalThis.addEventListener("unload", cleanup);

// Helper to create valid base config
function createBaseConfig(): BaseConfig {
  return {
    volumes: ["vol1", "vol2"],
    plugins: ["plugin1"],
    regex: ["s/global/pattern/g"],
  };
}

// Helper to create valid volume config
function createVolumeConfig(name: string): VolumeConfig {
  return {
    name,
    title: `${name} Title`,
    subtitle: "Stories",
    volume: 1,
    authorStyle: "various",
    author: null,
    metadata: {
      lang: "en-US",
      title: `${name} Title`,
      creator: "Various Authors",
      identifier: `urn:uuid:${name}`,
      date: "2024-01-01",
      publisher: "HimerosPress",
    },
  };
}

// Helper to create valid story metadata
function createStoryMetadata(url: string): StoryMetadata {
  return {
    url,
    addedAt: "2024-01-01",
    title: "Test Story",
    author: "Test Author",
  };
}

Deno.test("loader - loadBaseConfig() loads valid config", async () => {
  const projectDir = join(TEST_DIR, "project1");
  await Deno.mkdir(projectDir, { recursive: true });

  const config = createBaseConfig();
  await Deno.writeTextFile(
    join(projectDir, "himeros.conf"),
    `volumes: [vol1, vol2]\nplugins: [plugin1]\nregex: ["s/global/pattern/g"]\n`,
  );

  const loaded = await loadBaseConfig(projectDir);

  assertEquals(loaded.volumes, config.volumes);
  assertEquals(loaded.plugins, config.plugins);
});

Deno.test("loader - loadBaseConfig() throws on missing file", async () => {
  const projectDir = join(TEST_DIR, "missing");

  await assertRejects(
    async () => await loadBaseConfig(projectDir),
    Error,
    "not found",
  );
});

Deno.test("loader - loadBaseConfig() throws on invalid config", async () => {
  const projectDir = join(TEST_DIR, "invalid1");
  await Deno.mkdir(projectDir, { recursive: true });

  await Deno.writeTextFile(
    join(projectDir, "himeros.conf"),
    `volumes: []\n`, // Empty volumes array is invalid
  );

  await assertRejects(
    async () => await loadBaseConfig(projectDir),
    Error,
    "Invalid base config",
  );
});

Deno.test("loader - saveBaseConfig() creates valid config file", async () => {
  const projectDir = join(TEST_DIR, "save-base");
  await Deno.mkdir(projectDir, { recursive: true });

  const config = createBaseConfig();
  await saveBaseConfig(projectDir, config);

  const loaded = await loadBaseConfig(projectDir, false);
  assertEquals(loaded.volumes, config.volumes);
});

Deno.test("loader - loadVolumeConfig() loads valid config", async () => {
  const projectDir = join(TEST_DIR, "project2");
  const vol1Dir = join(projectDir, "vol1");
  await Deno.mkdir(vol1Dir, { recursive: true });

  const config = createVolumeConfig("vol1");
  await Deno.writeTextFile(
    join(vol1Dir, "himeros.conf"),
    `name: vol1
title: vol1 Title
subtitle: Stories
volume: 1
authorStyle: various
author: null
metadata:
  lang: en-US
  title: vol1 Title
  creator: Various Authors
  identifier: urn:uuid:vol1
  date: "2024-01-01"
  publisher: HimerosPress
`,
  );

  const loaded = await loadVolumeConfig(projectDir, "vol1");

  assertEquals(loaded.name, config.name);
  assertEquals(loaded.title, config.title);
  assertEquals(loaded.metadata.lang, config.metadata.lang);
});

Deno.test("loader - loadVolumeConfig() merges defaults from base config", async () => {
  const projectDir = join(TEST_DIR, "project3");
  const vol1Dir = join(projectDir, "vol1");
  await Deno.mkdir(vol1Dir, { recursive: true });

  const baseConfig: BaseConfig = {
    volumes: ["vol1"],
    defaults: {
      metadata: {
        lang: "en-US",
        publisher: "Default Publisher",
      },
    },
  };

  const volConfig = createVolumeConfig("vol1");
  delete (volConfig.metadata as { publisher?: string }).publisher; // Remove publisher

  await Deno.writeTextFile(
    join(vol1Dir, "himeros.conf"),
    `name: vol1
title: vol1 Title
subtitle: Stories
volume: 1
authorStyle: various
author: null
metadata:
  lang: fr-FR
  title: vol1 Title
  creator: Various Authors
  identifier: urn:uuid:vol1
`,
  );

  const loaded = await loadVolumeConfig(projectDir, "vol1", baseConfig);

  // Should have merged publisher from defaults (not in volume config)
  assertEquals((loaded.metadata as { publisher?: string }).publisher, "Default Publisher");
  // But volume-specific lang should override default
  assertEquals(loaded.metadata.lang, "fr-FR");
});

Deno.test("loader - saveVolumeConfig() creates valid config file", async () => {
  const projectDir = join(TEST_DIR, "save-vol");
  const vol1Dir = join(projectDir, "vol1");
  await Deno.mkdir(vol1Dir, { recursive: true });

  const config = createVolumeConfig("vol1");
  await saveVolumeConfig(projectDir, "vol1", config);

  const loaded = await loadVolumeConfig(projectDir, "vol1", undefined, false);
  assertEquals(loaded.name, config.name);
  assertEquals(loaded.title, config.title);
});

Deno.test("loader - updateVolumeConfig() merges updates", async () => {
  const projectDir = join(TEST_DIR, "update-vol");
  const vol1Dir = join(projectDir, "vol1");
  await Deno.mkdir(vol1Dir, { recursive: true });

  const config = createVolumeConfig("vol1");
  await saveVolumeConfig(projectDir, "vol1", config);

  const updated = await updateVolumeConfig(projectDir, "vol1", {
    checksum: "abc123",
  });

  assertEquals(updated.checksum, "abc123");
  assertEquals(updated.name, config.name); // Original field preserved
});

Deno.test("loader - loadAllVolumeConfigs() loads multiple volumes", async () => {
  const projectDir = join(TEST_DIR, "multi-vol");
  await Deno.mkdir(projectDir, { recursive: true });

  const baseConfig = createBaseConfig();
  await saveBaseConfig(projectDir, baseConfig);

  for (const volName of baseConfig.volumes) {
    const volDir = join(projectDir, volName);
    await Deno.mkdir(volDir, { recursive: true });
    await saveVolumeConfig(projectDir, volName, createVolumeConfig(volName));
  }

  const volumes = await loadAllVolumeConfigs(projectDir, baseConfig);

  assertEquals(volumes.size, 2);
  assertEquals(volumes.has("vol1"), true);
  assertEquals(volumes.has("vol2"), true);
});

Deno.test("loader - loadStoryMetadata() loads valid metadata", async () => {
  const storyPath = join(TEST_DIR, "story1.yaml");

  const metadata = createStoryMetadata("https://example.com/story");
  await Deno.writeTextFile(
    storyPath,
    `url: https://example.com/story
addedAt: "2024-01-01"
title: Test Story
author: Test Author
`,
  );

  const loaded = await loadStoryMetadata(storyPath);

  assertEquals(loaded.url, metadata.url);
  assertEquals(loaded.title, metadata.title);
});

Deno.test("loader - loadStoryMetadata() converts .md to .yaml path", async () => {
  const storyPath = join(TEST_DIR, "story2.md");
  const metadataPath = join(TEST_DIR, "story2.yaml");

  const metadata = createStoryMetadata("https://example.com/story2");
  await Deno.writeTextFile(
    metadataPath,
    `url: https://example.com/story2
addedAt: "2024-01-01"
title: Test Story
author: Test Author
`,
  );

  const loaded = await loadStoryMetadata(storyPath);

  assertEquals(loaded.url, metadata.url);
});

Deno.test("loader - loadStoryMetadataOrDefault() returns default on missing", async () => {
  const storyPath = join(TEST_DIR, "missing-story.yaml");
  const defaultUrl = "https://example.com/default";

  const loaded = await loadStoryMetadataOrDefault(storyPath, defaultUrl);

  assertEquals(loaded.url, defaultUrl);
  assertEquals(typeof loaded.addedAt, "string");
});

Deno.test("loader - loadStoryMetadataOrDefault() loads existing metadata", async () => {
  const storyPath = join(TEST_DIR, "existing-story.yaml");

  await Deno.writeTextFile(
    storyPath,
    `url: https://example.com/existing
addedAt: "2024-01-01"
`,
  );

  const loaded = await loadStoryMetadataOrDefault(
    storyPath,
    "https://example.com/default",
  );

  assertEquals(loaded.url, "https://example.com/existing");
});

Deno.test("loader - saveStoryMetadata() creates valid metadata file", async () => {
  const storyPath = join(TEST_DIR, "save-story.md");

  const metadata = createStoryMetadata("https://example.com/save");
  await saveStoryMetadata(storyPath, metadata);

  const loaded = await loadStoryMetadata(storyPath);
  assertEquals(loaded.url, metadata.url);
  assertEquals(loaded.title, metadata.title);
});

Deno.test("loader - updateStoryMetadata() merges updates", async () => {
  const storyPath = join(TEST_DIR, "update-story.yaml");

  const metadata = createStoryMetadata("https://example.com/update");
  await saveStoryMetadata(storyPath, metadata);

  const updated = await updateStoryMetadata(storyPath, {
    updatedAt: "2024-01-15",
    patterns: ["s/foo/bar/g"],
  });

  assertEquals(updated.url, metadata.url); // Original field preserved
  assertEquals(updated.updatedAt, "2024-01-15");
  assertEquals(updated.patterns, ["s/foo/bar/g"]);
});

Deno.test("loader - isProjectInitialized() detects initialized project", async () => {
  const projectDir = join(TEST_DIR, "init-check");
  await Deno.mkdir(projectDir, { recursive: true });

  assertEquals(await isProjectInitialized(projectDir), false);

  await saveBaseConfig(projectDir, createBaseConfig());

  assertEquals(await isProjectInitialized(projectDir), true);
});
