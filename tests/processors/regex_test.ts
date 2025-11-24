/**
 * Tests for regex pattern processor
 */

import { assertEquals, assertThrows } from "@std/assert";
import {
  applyPattern,
  applyPatternString,
  applyPatterns,
  parsePattern,
} from "../../src/processors/regex.ts";

/**
 * Test parsePattern function
 */
Deno.test("parsePattern - parses valid sed-style pattern", () => {
  const result = parsePattern("s/foo/bar/g");
  assertEquals(result.search, "foo");
  assertEquals(result.replace, "bar");
  assertEquals(result.flags, "g");
});

Deno.test("parsePattern - handles escaped delimiters", () => {
  const result = parsePattern("s/foo\\/bar/baz/g");
  assertEquals(result.search, "foo\\/bar");
  assertEquals(result.replace, "baz");
});

Deno.test("parsePattern - throws on invalid format", () => {
  assertThrows(
    () => parsePattern("not-a-pattern"),
    Error,
    "must start with 's/'",
  );
});

/**
 * Test applyPattern function
 */
Deno.test("applyPattern - applies simple replacement", () => {
  const pattern = parsePattern("s/foo/bar/g");
  const result = applyPattern("foo baz foo", pattern);
  assertEquals(result.text, "bar baz bar");
  assertEquals(result.matches, 2);
});

Deno.test("applyPattern - handles newlines in replacement (regression test)", () => {
  // This test ensures the bug where \n in replacement strings
  // was being treated as literal backslash-n is fixed
  const pattern = parsePattern("s/\\n{2,}/\\n\\n/g");
  const input = "line1\n\n\nline2\n\nline3\n\n\n\nline4";
  const result = applyPattern(input, pattern);

  // Result should have actual newlines, not literal \n
  assertEquals(result.text.includes("\n"), true, "Result should contain actual newlines");
  assertEquals(result.text.includes("\\n"), false, "Result should not contain literal \\n");

  // Should have normalized all runs of 2+ newlines to exactly 2 newlines
  assertEquals(result.text, "line1\n\nline2\n\nline3\n\nline4");
  assertEquals(result.matches, 3);
});

Deno.test("applyPattern - preserves actual newlines through replacement", () => {
  const pattern = parsePattern("s/:::+/---/g");
  const input = "line1\n:::\nline2\n::::\nline3";
  const result = applyPattern(input, pattern);

  // Newlines in the original text should be preserved
  assertEquals(result.text.includes("\n"), true, "Should preserve actual newlines");
  assertEquals(result.text.includes("\\n"), false, "Should not have literal \\n");
  assertEquals(result.text, "line1\n---\nline2\n---\nline3");
});

Deno.test("applyPattern - replaces newlines with other text", () => {
  const pattern = parsePattern("s/\\n/ /g");
  const input = "line1\nline2\nline3";
  const result = applyPattern(input, pattern);

  // Newlines should be replaced with spaces
  assertEquals(result.text, "line1 line2 line3");
  assertEquals(result.matches, 2);
});

/**
 * Test applyPatternString function
 */
Deno.test("applyPatternString - applies pattern from string", () => {
  const result = applyPatternString("foo bar foo", "s/foo/baz/g");
  assertEquals(result.text, "baz bar baz");
  assertEquals(result.matches, 2);
});

/**
 * Test applyPatterns function
 */
Deno.test("applyPatterns - applies multiple patterns in order", () => {
  const result = applyPatterns("foo bar baz", [
    "s/foo/qux/g",
    "s/bar/quux/g",
  ]);

  assertEquals(result.text, "qux quux baz");
  assertEquals(result.results.length, 2);
  assertEquals(result.results[0].matches, 1);
  assertEquals(result.results[1].matches, 1);
});

Deno.test("applyPatterns - preserves newlines through multiple patterns", () => {
  const input = "line1\n\n\nline2\n:::\nline3\n\nline4";
  const result = applyPatterns(input, [
    "s/\\n+:::\\n+/\\n\\n/g",
    "s/\\n{2,}/\\n\\n/g",
  ]);

  // Result should have actual newlines, not literal \n
  assertEquals(result.text.includes("\n"), true, "Should have actual newlines");
  assertEquals(result.text.includes("\\n"), false, "Should not have literal \\n");
  assertEquals(result.text, "line1\n\nline2\n\nline3\n\nline4");
});

Deno.test("applyPatterns - handles patterns with no matches", () => {
  const result = applyPatterns("foo bar", [
    "s/baz/qux/g",
  ]);

  assertEquals(result.text, "foo bar");
  assertEquals(result.results[0].matches, 0);
  assertEquals(result.results[0].modified, false);
});
