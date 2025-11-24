/**
 * Tests for section processor
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import { applySection, applySections, DEFAULT_SECTION_MARKER } from "./section.ts";

Deno.test("section - applySection() adds section marker", () => {
  const text = "Chapter 1 content Chapter 2";
  const result = applySection(text, "Chapter 1", "Chapter 2");

  assertEquals(result.text.includes(DEFAULT_SECTION_MARKER), true);
  assertEquals(result.count, 1);
});

Deno.test("section - applySection() uses custom marker", () => {
  const text = "Part 1 Part 2";
  const marker = "---";
  const result = applySection(text, "Part 1", "Part 2", marker);

  assertEquals(result.text.includes(marker), true);
  assertEquals(result.text.includes(DEFAULT_SECTION_MARKER), false);
});

Deno.test("section - applySection() formats with newlines", () => {
  const text = "First content Second";
  const result = applySection(text, "First", "Second");

  // Should have content, marker, then next marker
  assertEquals(result.text.includes("content\n\n************\n\nSecond"), true);
});

Deno.test("section - applySection() handles no matches", () => {
  const text = "Some text here";
  const result = applySection(text, "notfound", "alsonotfound");

  assertEquals(result.text, "Some text here");
  assertEquals(result.count, 0);
});

Deno.test("section - applySection() handles multiple occurrences", () => {
  const text = "A content B A content B";
  const result = applySection(text, "A", "B");

  assertEquals(result.count, 2);
});

Deno.test("section - applySection() escapes special regex characters", () => {
  const text = "{start} content {end}";
  const result = applySection(text, "{start}", "{end}");

  assertEquals(result.text.includes(DEFAULT_SECTION_MARKER), true);
  assertEquals(result.count, 1);
});

Deno.test("section - applySections() applies multiple sections", () => {
  const text = "Part 1 content Part 2 content Part 3";
  const result = applySections(text, [
    ["Part 1", "Part 2"],
    ["Part 2", "Part 3"],
  ]);

  assertEquals(result.result.count, 2);
  assertEquals(result.result.modified, true);
});

Deno.test("section - applySections() tracks modification status", () => {
  const text = "Some text";
  const result1 = applySections(text, []);

  assertEquals(result1.result.modified, false);
  assertEquals(result1.result.count, 0);

  const result2 = applySections("A B", [["A", "B"]]);
  assertEquals(result2.result.modified, true);
});

Deno.test("section - applySection() preserves text outside markers", () => {
  const text = "Before\nChapter 1 content Chapter 2\nAfter";
  const result = applySection(text, "Chapter 1", "Chapter 2");

  assertEquals(result.text.includes("Before"), true);
  assertEquals(result.text.includes("After"), true);
});

Deno.test("section - applySection() handles adjacent markers", () => {
  const text = "FirstSecond";
  const result = applySection(text, "First", "Second");

  assertEquals(result.text.includes(DEFAULT_SECTION_MARKER), true);
});

Deno.test("section - applySections() uses custom marker for all sections", () => {
  const text = "A B C D";
  const customMarker = "===";
  const result = applySections(
    text,
    [["A", "B"], ["C", "D"]],
    customMarker,
  );

  // Count occurrences of custom marker
  const matches = (result.text.match(/===/g) || []).length;
  assertEquals(matches, 2);
  assertEquals(result.text.includes(DEFAULT_SECTION_MARKER), false);
});
