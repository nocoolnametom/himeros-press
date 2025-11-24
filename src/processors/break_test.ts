/**
 * Tests for break processor
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import { applyBreak, applyBreaks } from "./break.ts";

Deno.test("break - applyBreak() adds paragraph break", () => {
  const text = "Hello world";
  const result = applyBreak(text, "Hello", "world");

  assertEquals(result.text, "Hello\n\nworld");
  assertEquals(result.count, 1);
});

Deno.test("break - applyBreak() ensures exactly two newlines", () => {
  const text = "First\nSecond";
  const result = applyBreak(text, "First", "Second");

  assertEquals(result.text, "First\n\nSecond");
});

Deno.test("break - applyBreak() normalizes multiple newlines", () => {
  const text = "First\n\n\n\nSecond";
  const result = applyBreak(text, "First", "Second");

  assertEquals(result.text, "First\n\nSecond");
});

Deno.test("break - applyBreak() handles content between markers", () => {
  const text = "Start some content End";
  const result = applyBreak(text, "Start", "End");

  assertEquals(result.text, "Start\n\nsome content\n\nEnd");
});

Deno.test("break - applyBreak() handles no matches", () => {
  const text = "Some text here";
  const result = applyBreak(text, "notfound", "alsonotfound");

  assertEquals(result.text, "Some text here");
  assertEquals(result.count, 0);
});

Deno.test("break - applyBreak() handles multiple occurrences", () => {
  const text = "A B A B";
  const result = applyBreak(text, "A", "B");

  assertEquals(result.count, 2);
});

Deno.test("break - applyBreak() escapes special regex characters", () => {
  const text = "[start] content [end]";
  const result = applyBreak(text, "[start]", "[end]");

  assertEquals(result.text, "[start]\n\ncontent\n\n[end]");
  assertEquals(result.count, 1);
});

Deno.test("break - applyBreaks() applies multiple breaks", () => {
  const text = "A content B C content D";
  const result = applyBreaks(text, [
    ["A", "B"],
    ["C", "D"],
  ]);

  assertEquals(result.result.count, 2);
  assertEquals(result.result.modified, true);
});

Deno.test("break - applyBreaks() tracks modification status", () => {
  const text = "Some text";
  const result1 = applyBreaks(text, []);

  assertEquals(result1.result.modified, false);
  assertEquals(result1.result.count, 0);

  const result2 = applyBreaks("A B", [["A", "B"]]);
  assertEquals(result2.result.modified, true);
});

Deno.test("break - applyBreak() preserves text outside markers", () => {
  const text = "Before\nFirst content Second\nAfter";
  const result = applyBreak(text, "First", "Second");

  assertEquals(result.text.includes("Before"), true);
  assertEquals(result.text.includes("After"), true);
});

Deno.test("break - applyBreak() handles adjacent markers", () => {
  const text = "FirstSecond";
  const result = applyBreak(text, "First", "Second");

  assertEquals(result.text, "First\n\nSecond");
});
