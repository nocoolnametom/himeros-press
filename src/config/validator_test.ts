/**
 * Tests for configuration validators
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import {
  validateBaseConfig,
  validateStoryMetadata,
  validateVolumeConfig,
} from "./validator.ts";

Deno.test("validator - validateBaseConfig() accepts valid config", () => {
  const config = {
    volumes: ["vol1", "vol2"],
    plugins: ["plugin1"],
    regex: ["s/foo/bar/g"],
  };

  const result = validateBaseConfig(config);

  assertEquals(result.valid, true);
  assertEquals(result.errors, []);
});

Deno.test("validator - validateBaseConfig() requires volumes array", () => {
  const config = {};

  const result = validateBaseConfig(config);

  assertEquals(result.valid, false);
  assertEquals(result.errors.length > 0, true);
  assertEquals(
    result.errors.some((e) => e.includes("volumes")),
    true,
  );
});

Deno.test("validator - validateBaseConfig() rejects empty volumes", () => {
  const config = { volumes: [] };

  const result = validateBaseConfig(config);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("cannot be empty")),
    true,
  );
});

Deno.test("validator - validateBaseConfig() validates plugins array", () => {
  const config = {
    volumes: ["vol1"],
    plugins: ["valid", 123, "another"],
  };

  const result = validateBaseConfig(config);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("Plugin at index 1")),
    true,
  );
});

Deno.test("validator - validateBaseConfig() validates regex array", () => {
  const config = {
    volumes: ["vol1"],
    regex: ["valid", null, "another"],
  };

  const result = validateBaseConfig(config);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("Regex pattern at index 1")),
    true,
  );
});

Deno.test("validator - validateBaseConfig() validates project metadata", () => {
  const config = {
    volumes: ["vol1"],
    project: {
      name: "My Project",
    },
  };

  const result = validateBaseConfig(config);

  assertEquals(result.valid, true);
});

Deno.test("validator - validateVolumeConfig() accepts valid config", () => {
  const config = {
    name: "vol1",
    title: "Volume 1",
    subtitle: "Stories",
    volume: 1,
    authorStyle: "various",
    author: null,
    metadata: {
      lang: "en-US",
      title: "Volume 1",
      creator: "Various Authors",
      identifier: "urn:uuid:12345",
      date: "2024-01-01",
    },
  };

  const result = validateVolumeConfig(config);

  assertEquals(result.valid, true);
  assertEquals(result.errors, []);
});

Deno.test("validator - validateVolumeConfig() requires metadata lang field", () => {
  const config = {
    name: "vol1",
    title: "Volume 1",
    volume: 1,
    authorStyle: "various",
    metadata: {
      // Missing lang (required)
      publisher: "Test Publisher",
    },
  };

  const result = validateVolumeConfig(config);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("metadata field") && e.includes("lang")),
    true,
  );
});

Deno.test("validator - validateVolumeConfig() validates volume number", () => {
  const config = {
    name: "vol1",
    title: "Volume 1",
    volume: -1,
    authorStyle: "various",
    metadata: {
      lang: "en-US",
      title: "Volume 1",
      creator: "Various",
      identifier: "urn:uuid:12345",
    },
  };

  const result = validateVolumeConfig(config);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("positive integer")),
    true,
  );
});

Deno.test("validator - validateVolumeConfig() validates authorStyle", () => {
  const config = {
    name: "vol1",
    title: "Volume 1",
    volume: 1,
    authorStyle: "invalid",
    metadata: {
      lang: "en-US",
      title: "Volume 1",
      creator: "Various",
      identifier: "urn:uuid:12345",
    },
  };

  const result = validateVolumeConfig(config);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("various' or 'single")),
    true,
  );
});

Deno.test("validator - validateVolumeConfig() requires author for single authorStyle", () => {
  const config = {
    name: "vol1",
    title: "Volume 1",
    volume: 1,
    authorStyle: "single",
    author: null,
    metadata: {
      lang: "en-US",
      title: "Volume 1",
      creator: "Author",
      identifier: "urn:uuid:12345",
    },
  };

  const result = validateVolumeConfig(config);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("author' is required")),
    true,
  );
});

Deno.test("validator - validateVolumeConfig() validates date format", () => {
  const config = {
    name: "vol1",
    title: "Volume 1",
    volume: 1,
    authorStyle: "various",
    metadata: {
      lang: "en-US",
      title: "Volume 1",
      creator: "Various",
      identifier: "urn:uuid:12345",
      date: "invalid-date",
    },
  };

  const result = validateVolumeConfig(config);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("ISO format")),
    true,
  );
});

Deno.test("validator - validateVolumeConfig() accepts partial dates", () => {
  const configs = [
    { date: "2024" },
    { date: "2024-01" },
    { date: "2024-01-15" },
  ];

  for (const dateConfig of configs) {
    const config = {
      name: "vol1",
      title: "Volume 1",
      volume: 1,
      authorStyle: "various",
      metadata: {
        lang: "en-US",
        title: "Volume 1",
        creator: "Various",
        identifier: "urn:uuid:12345",
        ...dateConfig,
      },
    };

    const result = validateVolumeConfig(config);
    assertEquals(result.valid, true, `Failed for date: ${dateConfig.date}`);
  }
});

Deno.test("validator - validateStoryMetadata() accepts valid metadata", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    updatedAt: "2024-01-15",
    publicationDate: "2023-12-01",
    title: "My Story",
    author: "Author Name",
    tags: ["tag1", "tag2"],
    patterns: ["s/foo/bar/g"],
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, true);
  assertEquals(result.errors, []);
});

Deno.test("validator - validateStoryMetadata() requires url and addedAt", () => {
  const metadata = {};

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("url")),
    true,
  );
  assertEquals(
    result.errors.some((e) => e.includes("addedAt")),
    true,
  );
});

Deno.test("validator - validateStoryMetadata() validates URL format", () => {
  const metadata = {
    url: "not-a-valid-url",
    addedAt: "2024-01-01",
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("valid URL")),
    true,
  );
});

Deno.test("validator - validateStoryMetadata() validates date formats", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "invalid-date",
    updatedAt: "not-a-date",
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(result.errors.length, 2); // Both dates should be invalid
});

Deno.test("validator - validateStoryMetadata() validates sections array", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    sections: [
      ["first", "next"],
      ["invalid"], // Wrong length
      ["another", "pair"],
    ],
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("Section at index 1")),
    true,
  );
});

Deno.test("validator - validateStoryMetadata() validates breaks array", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    breaks: [
      ["first", "next"],
      [123, 456], // Not strings
    ],
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("Break at index 1")),
    true,
  );
});

Deno.test("validator - validateStoryMetadata() validates joins array", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    joins: [
      ["first", "second"],
      ["valid", "pair"],
    ],
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, true);
});

Deno.test("validator - validateStoryMetadata() validates images array", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    images: [
      {
        first: "text before",
        next: "text after",
        images: ["image1.jpg", "image2.jpg"],
      },
      {
        first: "another",
        next: "block",
        images: [123], // Invalid image filename
      },
    ],
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("Image at index 1.0")),
    true,
  );
});

Deno.test("validator - validateStoryMetadata() validates image block structure", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    images: [
      {
        // Missing 'next' field
        first: "text",
        images: ["image.jpg"],
      },
    ],
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("missing 'next' field")),
    true,
  );
});

Deno.test("validator - validateStoryMetadata() validates patterns array", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    patterns: ["s/foo/bar/g", 123, "s/baz/qux/"],
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("Pattern at index 1")),
    true,
  );
});

Deno.test("validator - validateStoryMetadata() validates tags array", () => {
  const metadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    tags: ["valid", null, "tag"],
  };

  const result = validateStoryMetadata(metadata);

  assertEquals(result.valid, false);
  assertEquals(
    result.errors.some((e) => e.includes("Tag at index 1")),
    true,
  );
});
