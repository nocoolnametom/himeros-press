/**
 * Tests for regex processor
 *
 * @module
 */

import { assertEquals, assertThrows } from "@std/assert";
import {
  applyPattern,
  applyPatterns,
  applyPatternString,
  escapeRegex,
  parsePattern,
  validatePattern,
} from "./regex.ts";

Deno.test("regex - parsePattern() parses basic pattern", () => {
  const parsed = parsePattern("s/foo/bar/g");

  assertEquals(parsed.search, "foo");
  assertEquals(parsed.replace, "bar");
  assertEquals(parsed.flags, "g");
});

Deno.test("regex - parsePattern() handles no flags", () => {
  const parsed = parsePattern("s/foo/bar/");

  assertEquals(parsed.search, "foo");
  assertEquals(parsed.replace, "bar");
  assertEquals(parsed.flags, "");
});

Deno.test("regex - parsePattern() handles multiple flags", () => {
  const parsed = parsePattern("s/test/result/gim");

  assertEquals(parsed.search, "test");
  assertEquals(parsed.replace, "result");
  assertEquals(parsed.flags, "gim");
});

Deno.test("regex - parsePattern() handles escaped delimiters", () => {
  const parsed = parsePattern("s/foo\\/bar/baz/g");

  assertEquals(parsed.search, "foo\\/bar");
  assertEquals(parsed.replace, "baz");
});

Deno.test("regex - parsePattern() handles regex special chars", () => {
  const parsed = parsePattern("s/\\d+/NUMBER/g");

  assertEquals(parsed.search, "\\d+");
  assertEquals(parsed.replace, "NUMBER");
});

Deno.test("regex - parsePattern() throws on invalid format", () => {
  assertThrows(
    () => parsePattern("foo/bar/baz"),
    Error,
    "must start with 's/'",
  );
});

Deno.test("regex - parsePattern() throws on invalid flags", () => {
  assertThrows(
    () => parsePattern("s/foo/bar/xyz"),
    Error,
    "Invalid flags",
  );
});

Deno.test("regex - applyPattern() performs simple replacement", () => {
  const pattern = parsePattern("s/foo/bar/");
  const result = applyPattern("foo baz foo", pattern);

  assertEquals(result.text, "bar baz foo"); // Non-global: only first match
  assertEquals(result.matches, 1);
});

Deno.test("regex - applyPattern() performs global replacement", () => {
  const pattern = parsePattern("s/foo/bar/g");
  const result = applyPattern("foo baz foo qux foo", pattern);

  assertEquals(result.text, "bar baz bar qux bar");
  assertEquals(result.matches, 3);
});

Deno.test("regex - applyPattern() handles case-insensitive flag", () => {
  const pattern = parsePattern("s/FOO/bar/gi");
  const result = applyPattern("foo FOO Foo", pattern);

  assertEquals(result.text, "bar bar bar");
  assertEquals(result.matches, 3);
});

Deno.test("regex - applyPattern() handles multiline flag", () => {
  const pattern = parsePattern("s/^test/REPLACED/gm");
  const result = applyPattern("test line\ntest line", pattern);

  assertEquals(result.text, "REPLACED line\nREPLACED line");
});

Deno.test("regex - applyPattern() handles dotall flag", () => {
  const pattern = parsePattern("s/start.*end/REPLACED/s");
  const result = applyPattern("start\nmiddle\nend", pattern);

  assertEquals(result.text, "REPLACED");
});

Deno.test("regex - applyPattern() counts matches correctly", () => {
  const pattern = parsePattern("s/test/REPLACED/g");
  const result = applyPattern("test test test", pattern);

  assertEquals(result.matches, 3);
});

Deno.test("regex - applyPattern() handles no matches", () => {
  const pattern = parsePattern("s/notfound/REPLACED/g");
  const result = applyPattern("some text here", pattern);

  assertEquals(result.text, "some text here");
  assertEquals(result.matches, 0);
});

Deno.test("regex - applyPatternString() combines parse and apply", () => {
  const result = applyPatternString("foo bar foo", "s/foo/baz/g");

  assertEquals(result.text, "baz bar baz");
  assertEquals(result.matches, 2);
});

Deno.test("regex - applyPatterns() applies multiple patterns in order", () => {
  const result = applyPatterns("foo bar baz", [
    "s/foo/qux/g",
    "s/bar/quux/g",
    "s/baz/corge/g",
  ]);

  assertEquals(result.text, "qux quux corge");
  assertEquals(result.results.length, 3);
});

Deno.test("regex - applyPatterns() results track modifications", () => {
  const result = applyPatterns("foo bar", [
    "s/foo/baz/g", // Matches
    "s/notfound/test/g", // No match
  ]);

  assertEquals(result.results[0].modified, true);
  assertEquals(result.results[0].matches, 1);
  assertEquals(result.results[1].modified, false);
  assertEquals(result.results[1].matches, 0);
});

Deno.test("regex - applyPatterns() handles pattern errors gracefully", () => {
  const result = applyPatterns("foo bar", [
    "s/foo/baz/g", // Valid
    "invalid", // Invalid
    "s/bar/qux/g", // Valid
  ]);

  // First and third patterns should apply
  assertEquals(result.text, "baz qux");
  assertEquals(result.results[1].modified, false);
});

Deno.test("regex - validatePattern() accepts valid patterns", () => {
  const result = validatePattern("s/foo/bar/g");

  assertEquals(result.valid, true);
  assertEquals(result.error, undefined);
});

Deno.test("regex - validatePattern() rejects invalid patterns", () => {
  const result = validatePattern("invalid pattern");

  assertEquals(result.valid, false);
  assertEquals(typeof result.error, "string");
});

Deno.test("regex - escapeRegex() escapes special characters", () => {
  assertEquals(escapeRegex("(hello)"), "\\(hello\\)");
  assertEquals(escapeRegex("[test]"), "\\[test\\]");
  assertEquals(escapeRegex("a.b*c+d?"), "a\\.b\\*c\\+d\\?");
  assertEquals(escapeRegex("foo{2,3}"), "foo\\{2,3\\}");
});

Deno.test("regex - applyPattern() uses backreferences in replacement", () => {
  const pattern = parsePattern("s/(\\w+)@(\\w+)/$2 at $1/g");
  const result = applyPattern("user@example", pattern);

  assertEquals(result.text, "example at user");
});

Deno.test("regex - complex pattern with quoted text", () => {
  const pattern = parsePattern('s/"([^"]+)"/«$1»/g');
  const result = applyPattern('"hello" world "foo"', pattern);

  assertEquals(result.text, "«hello» world «foo»");
});

Deno.test("regex - pattern application order matters", () => {
  const result1 = applyPatterns("foo", [
    "s/foo/bar/g",
    "s/bar/baz/g",
  ]);
  assertEquals(result1.text, "baz"); // foo → bar → baz

  const result2 = applyPatterns("foo", [
    "s/bar/baz/g", // No match initially
    "s/foo/bar/g", // Replaces foo
  ]);
  assertEquals(result2.text, "bar"); // bar pattern runs first, no match, then foo → bar
});
