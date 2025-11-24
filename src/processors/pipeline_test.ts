/**
 * Tests for processing pipeline
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import type { StoryMetadata } from "../types/mod.ts";
import {
  getProcessingSummary,
  processStory,
  processWithPatterns,
} from "./pipeline.ts";

Deno.test("pipeline - processStory() applies all processors in order", async () => {
  const text = "foo\nbar";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    patterns: ["s/foo/baz/g"],
    joins: [["baz", "bar"]],
  };

  const result = await processStory(text, metadata);

  // Pattern changes foo → baz
  // Join merges baz\nbar → "baz bar"
  assertEquals(result.text, "baz bar");
  assertEquals(result.modified, true);
});

Deno.test("pipeline - processStory() applies regex first", async () => {
  const text = "test value";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    patterns: ["s/test/modified/g"],
  };

  // Skip global and domain patterns to test only story patterns
  const result = await processStory(text, metadata, false, {
    skipGlobal: true,
    skipDomain: true,
  });

  assertEquals(result.text, "modified value");
  assertEquals(result.stats.patterns.length, 1);
  assertEquals(result.stats.patterns[0].modified, true);
});

Deno.test("pipeline - processStory() applies joins after regex", async () => {
  const text = "first\nsecond";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    patterns: ["s/first/FIRST/g"],
    joins: [["FIRST", "second"]],
  };

  const result = await processStory(text, metadata);

  // Regex first: "FIRST\nsecond"
  // Then join: "FIRST second"
  assertEquals(result.text, "FIRST second");
});

Deno.test("pipeline - processStory() applies breaks after joins", async () => {
  const text = "A B C D";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    joins: [["A", "B"]],
    breaks: [["C", "D"]],
  };

  const result = await processStory(text, metadata);

  assertEquals(result.text.includes("A B"), true); // Joined
  assertEquals(result.text.includes("C\n\nD"), true); // Break added
});

Deno.test("pipeline - processStory() applies sections after breaks", async () => {
  const text = "Part1 Part2";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    sections: [["Part1", "Part2"]],
  };

  const result = await processStory(text, metadata);

  assertEquals(result.text.includes("************"), true);
  assertEquals(result.stats.sections.count, 1);
});

Deno.test("pipeline - processStory() applies images last", async () => {
  const text = "Chapter1 Chapter2";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    images: [{
      first: "Chapter1",
      next: "Chapter2",
      images: ["img.jpg"],
    }],
  };

  const result = await processStory(text, metadata);

  assertEquals(result.text.includes("![img](img.jpg)"), true);
  assertEquals(result.stats.images.totalImages, 1);
});

Deno.test("pipeline - processStory() handles no modifications", async () => {
  const text = "unchanged text";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
  };

  const result = await processStory(text, metadata);

  assertEquals(result.text, "unchanged text");
  assertEquals(result.modified, false);
});

Deno.test("pipeline - processStory() tracks processing duration", async () => {
  const text = "test";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
  };

  const result = await processStory(text, metadata);

  assertEquals(typeof result.duration, "number");
  assertEquals(result.duration >= 0, true);
});

Deno.test("pipeline - processStory() maintains correct order", async () => {
  const text = "test";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    patterns: ["s/test/STEP1/g"],
    joins: [["STEP1", "X"]], // Won't match
    breaks: [["STEP1", "Y"]], // Won't match
    sections: [["STEP1", "Z"]], // Won't match
    images: [{ first: "STEP1", next: "W", images: [] }],
  };

  // Skip global and domain patterns to test only story patterns
  const result = await processStory(text, metadata, false, {
    skipGlobal: true,
    skipDomain: true,
  });

  // Only regex should apply
  assertEquals(result.text, "STEP1");
  assertEquals(result.stats.patterns[0].modified, true);
  assertEquals(result.stats.joins.modified, false);
});

Deno.test("pipeline - processWithPatterns() applies only regex", () => {
  const text = "foo bar baz";
  const patterns = ["s/foo/qux/g", "s/bar/quux/g"];

  const result = processWithPatterns(text, patterns);

  assertEquals(result, "qux quux baz");
});

Deno.test("pipeline - processWithPatterns() handles empty patterns", () => {
  const text = "unchanged";
  const result = processWithPatterns(text, []);

  assertEquals(result, "unchanged");
});

Deno.test("pipeline - getProcessingSummary() summarizes modifications", async () => {
  const text = "test\nvalue\nA B";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    patterns: ["s/test/modified/g"],
    joins: [["modified", "value"]],
    sections: [["A", "B"]],
  };

  const result = await processStory(text, metadata);
  const summary = getProcessingSummary(result);

  assertEquals(summary.includes("1 patterns"), true);
  assertEquals(summary.includes("1 joins"), true);
  assertEquals(summary.includes("1 sections"), true);
});

Deno.test("pipeline - getProcessingSummary() handles no modifications", async () => {
  const text = "test";
  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
  };

  const result = await processStory(text, metadata);
  const summary = getProcessingSummary(result);

  assertEquals(summary, "No modifications");
});

Deno.test("pipeline - complex multi-stage processing", async () => {
  const text = "Chapter One\nSome content here\nChapter Two\nMore content\nChapter Three";

  const metadata: StoryMetadata = {
    url: "https://example.com/story",
    addedAt: "2024-01-01",
    patterns: [
      "s/Chapter One/CHAPTER 1/g",
      "s/Chapter Two/CHAPTER 2/g",
      "s/Chapter Three/CHAPTER 3/g",
    ],
    sections: [
      ["CHAPTER 1", "CHAPTER 2"],
      ["CHAPTER 2", "CHAPTER 3"],
    ],
    images: [{
      first: "CHAPTER 1",
      next: "CHAPTER 2",
      images: ["cover.jpg"],
    }],
  };

  const result = await processStory(text, metadata);

  // Check all transformations applied
  assertEquals(result.text.includes("CHAPTER 1"), true);
  assertEquals(result.text.includes("CHAPTER 2"), true);
  assertEquals(result.text.includes("CHAPTER 3"), true);
  assertEquals(result.text.includes("************"), true);
  assertEquals(result.text.includes("![cover](cover.jpg)"), true);
  assertEquals(result.modified, true);
});
