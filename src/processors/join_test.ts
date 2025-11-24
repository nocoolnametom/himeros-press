/**
 * Tests for join processor
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import { applyJoin, applyJoins } from "./join.ts";

Deno.test("join - applyJoin() joins paragraphs with space", () => {
  const text = "Hello\nworld";
  const result = applyJoin(text, "Hello", "world");

  assertEquals(result.text, "Hello world");
  assertEquals(result.count, 1);
});

Deno.test("join - applyJoin() handles multiple newlines", () => {
  const text = "First\n\n\nSecond";
  const result = applyJoin(text, "First", "Second");

  assertEquals(result.text, "First Second");
  assertEquals(result.count, 1);
});

Deno.test("join - applyJoin() joins with intermediate content", () => {
  const text = "Start\nsome\nmiddle\ntext\nEnd";
  const result = applyJoin(text, "Start", "End");

  assertEquals(result.text, "Start some middle text End");
});

Deno.test("join - applyJoin() handles no matches", () => {
  const text = "Some text here";
  const result = applyJoin(text, "notfound", "alsonotfound");

  assertEquals(result.text, "Some text here");
  assertEquals(result.count, 0);
});

Deno.test("join - applyJoin() handles multiple occurrences", () => {
  const text = "A\nB\nC\nA\nB\nC";
  const result = applyJoin(text, "A", "B");

  // Should match both A → B pairs
  assertEquals(result.count, 2);
});

Deno.test("join - applyJoin() escapes special regex characters", () => {
  const text = "(start)\nContent\n(end)";
  const result = applyJoin(text, "(start)", "(end)");

  assertEquals(result.text, "(start) Content (end)");
  assertEquals(result.count, 1);
});

Deno.test("join - applyJoin() preserves text outside markers", () => {
  const text = "Before\nFirst\nContent\nSecond\nAfter";
  const result = applyJoin(text, "First", "Second");

  assertEquals(result.text, "Before\nFirst Content Second\nAfter");
});

Deno.test("join - applyJoins() applies multiple joins", () => {
  const text = "A\nB\nC\nD";
  const result = applyJoins(text, [
    ["A", "B"],
    ["C", "D"],
  ]);

  assertEquals(result.text, "A B\nC D");
  assertEquals(result.result.count, 2);
});

Deno.test("join - applyJoins() applies joins in order", () => {
  const text = "First\npart\nSecond\npart\nThird";
  const result = applyJoins(text, [
    ["First", "Second"],
    ["Second", "Third"],
  ]);

  // First join: "First part Second" (now one line)
  // Second join: should match "Second" to "Third"
  assertEquals(result.result.count, 2);
});

Deno.test("join - applyJoins() tracks modification status", () => {
  const text = "Some text";
  const result1 = applyJoins(text, []);

  assertEquals(result1.result.modified, false);
  assertEquals(result1.result.count, 0);

  const result2 = applyJoins("A\nB", [["A", "B"]]);
  assertEquals(result2.result.modified, true);
});

Deno.test("join - applyJoin() handles markers at text boundaries", () => {
  const text = "Start\ncontent\nEnd";
  const result = applyJoin(text, "Start", "End");

  assertEquals(result.text, "Start content End");
});

Deno.test("join - applyJoin() joins quoted text correctly", () => {
  const text = '"Hello\nworld"';
  const result = applyJoin(text, '"Hello', 'world"');

  assertEquals(result.text, '"Hello world"');
});
