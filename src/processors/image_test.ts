/**
 * Tests for image processor
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import {
  applyImageBlock,
  applyImages,
  formatImageReference,
} from "./image.ts";

Deno.test("image - formatImageReference() creates markdown reference", () => {
  const ref = formatImageReference("image.jpg");

  assertEquals(ref, "![image](image.jpg)");
});

Deno.test("image - formatImageReference() uses custom alt text", () => {
  const ref = formatImageReference("photo.png", "My Photo");

  assertEquals(ref, "![My Photo](photo.png)");
});

Deno.test("image - applyImageBlock() inserts single image", () => {
  const text = "Chapter 1 content Chapter 2";
  const result = applyImageBlock(text, "Chapter 1", "Chapter 2", ["img1.jpg"]);

  assertEquals(result.text.includes("![img1](img1.jpg)"), true);
  assertEquals(result.count, 1);
});

Deno.test("image - applyImageBlock() inserts multiple images", () => {
  const text = "Start End";
  const result = applyImageBlock(text, "Start", "End", [
    "img1.jpg",
    "img2.png",
  ]);

  assertEquals(result.text.includes("![img1](img1.jpg)"), true);
  assertEquals(result.text.includes("![img2](img2.png)"), true);
});

Deno.test("image - applyImageBlock() handles no images", () => {
  const text = "Some text";
  const result = applyImageBlock(text, "Some", "text", []);

  assertEquals(result.text, "Some text");
  assertEquals(result.count, 0);
});

Deno.test("image - applyImageBlock() handles no matches", () => {
  const text = "Some text here";
  const result = applyImageBlock(text, "notfound", "alsonotfound", ["img.jpg"]);

  assertEquals(result.text, "Some text here");
  assertEquals(result.count, 0);
});

Deno.test("image - applyImageBlock() formats with newlines", () => {
  const text = "First content Second";
  const result = applyImageBlock(text, "First", "Second", ["img.jpg"]);

  // Should have proper spacing around image
  assertEquals(result.text.includes("content\n\n![img](img.jpg)\n\nSecond"), true);
});

Deno.test("image - applyImageBlock() escapes special regex characters", () => {
  const text = "<start> content <end>";
  const result = applyImageBlock(text, "<start>", "<end>", ["img.jpg"]);

  assertEquals(result.text.includes("![img](img.jpg)"), true);
  assertEquals(result.count, 1);
});

Deno.test("image - applyImages() applies multiple image blocks", () => {
  const text = "Part 1 content Part 2 content Part 3";
  const result = applyImages(text, [
    { first: "Part 1", next: "Part 2", images: ["img1.jpg"] },
    { first: "Part 2", next: "Part 3", images: ["img2.jpg", "img3.jpg"] },
  ]);

  assertEquals(result.result.count, 2);
  assertEquals(result.result.totalImages, 3); // 1 + 2 images
  assertEquals(result.result.modified, true);
});

Deno.test("image - applyImages() tracks modification status", () => {
  const text = "Some text";
  const result1 = applyImages(text, []);

  assertEquals(result1.result.modified, false);
  assertEquals(result1.result.count, 0);
  assertEquals(result1.result.totalImages, 0);

  const result2 = applyImages("A B", [
    { first: "A", next: "B", images: ["img.jpg"] },
  ]);
  assertEquals(result2.result.modified, true);
  assertEquals(result2.result.totalImages, 1);
});

Deno.test("image - applyImageBlock() handles multiple occurrences", () => {
  const text = "A content B A content B";
  const result = applyImageBlock(text, "A", "B", ["img.jpg"]);

  // Should insert image twice
  assertEquals(result.count, 2);
  const matches = (result.text.match(/!\[img\]\(img\.jpg\)/g) || []).length;
  assertEquals(matches, 2);
});

Deno.test("image - applyImages() separates multiple images with newlines", () => {
  const text = "Start End";
  const result = applyImages(text, [
    { first: "Start", next: "End", images: ["img1.jpg", "img2.jpg", "img3.jpg"] },
  ]);

  // Images should be separated by double newlines
  assertEquals(
    result.text.includes("![img1](img1.jpg)\n\n![img2](img2.jpg)\n\n![img3](img3.jpg)"),
    true,
  );
});

Deno.test("image - applyImageBlock() preserves text outside markers", () => {
  const text = "Before\nFirst content Second\nAfter";
  const result = applyImageBlock(text, "First", "Second", ["img.jpg"]);

  assertEquals(result.text.includes("Before"), true);
  assertEquals(result.text.includes("After"), true);
});
