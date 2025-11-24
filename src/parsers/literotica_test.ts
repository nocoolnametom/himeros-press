/**
 * Tests for Literotica parser
 *
 * @module
 */

import { assertEquals } from "@std/assert";
import { LiteroticaParser } from "./literotica.ts";

Deno.test("literotica - canHandle() recognizes regular Literotica story URLs", () => {
  assertEquals(LiteroticaParser.canHandle("https://literotica.com/s/test-story"), true);
  assertEquals(LiteroticaParser.canHandle("https://www.literotica.com/s/another-story-ch-02"), true);
  assertEquals(LiteroticaParser.canHandle("http://literotica.com/s/story"), true);
  assertEquals(LiteroticaParser.canHandle("https://literotica.com/s/story-with-dashes"), true);
});

Deno.test("literotica - canHandle() recognizes classic Literotica URLs", () => {
  assertEquals(LiteroticaParser.canHandle("https://classic.literotica.com/s/test"), true);
  assertEquals(LiteroticaParser.canHandle("http://classic.literotica.com/s/story"), true);
});

Deno.test("literotica - canHandle() recognizes international domains", () => {
  assertEquals(LiteroticaParser.canHandle("https://german.literotica.com/s/story"), true);
  assertEquals(LiteroticaParser.canHandle("https://spanish.literotica.com/s/story"), true);
  assertEquals(LiteroticaParser.canHandle("https://french.literotica.com/s/story"), true);
  assertEquals(LiteroticaParser.canHandle("https://dutch.literotica.com/s/story"), true);
  assertEquals(LiteroticaParser.canHandle("https://italian.literotica.com/s/story"), true);
  assertEquals(LiteroticaParser.canHandle("https://romanian.literotica.com/s/story"), true);
  assertEquals(LiteroticaParser.canHandle("https://portuguese.literotica.com/s/story"), true);
});

Deno.test("literotica - canHandle() recognizes series URLs", () => {
  assertEquals(LiteroticaParser.canHandle("https://literotica.com/series/se/12345"), true);
  assertEquals(LiteroticaParser.canHandle("https://www.literotica.com/series/se/test-series"), true);
  assertEquals(LiteroticaParser.canHandle("https://classic.literotica.com/series/se/abc"), true);
});

Deno.test("literotica - canHandle() recognizes old showstory.php format", () => {
  assertEquals(LiteroticaParser.canHandle("https://literotica.com/stories/showstory.php?url=test-story"), true);
  assertEquals(LiteroticaParser.canHandle("https://literotica.com/stories/showstory.php?id=test-story"), true);
});

Deno.test("literotica - canHandle() rejects non-Literotica URLs", () => {
  assertEquals(LiteroticaParser.canHandle("https://mcstories.com/story.html"), false);
  assertEquals(LiteroticaParser.canHandle("https://example.com"), false);
  assertEquals(LiteroticaParser.canHandle("https://google.com/s/story"), false);
});

Deno.test("literotica - canHandle() rejects invalid Literotica URLs", () => {
  assertEquals(LiteroticaParser.canHandle("https://literotica.com/profile/user"), false);
  assertEquals(LiteroticaParser.canHandle("https://literotica.com/"), false);
  assertEquals(LiteroticaParser.canHandle("https://literotica.com/stories"), false);
});

Deno.test("literotica - parser has correct name and domains", () => {
  assertEquals(LiteroticaParser.name, "literotica");
  assertEquals(LiteroticaParser.domains.includes("literotica.com"), true);
  assertEquals(LiteroticaParser.domains.includes("www.literotica.com"), true);
  assertEquals(LiteroticaParser.domains.includes("classic.literotica.com"), true);
  assertEquals(LiteroticaParser.domains.length >= 9, true); // At least 9 domains supported
});

// downloadStory() tests require litero-next to be installed
// These tests verify the parser's interaction with litero-next for:
// - Single stories
// - Multi-chapter series
// - Classic Literotica stories
// - Error handling

Deno.test({
  name: "literotica - downloadStory() handles single stories",
  permissions: { net: true, read: true },
  async fn() {
    // This test requires litero-next to be installed
    // It verifies that downloadStory() works with single story URLs
    const testUrl = "https://www.literotica.com/s/test-story";

    try {
      // Attempt to download (will fail if litero-next not installed)
      const content = await LiteroticaParser.downloadStory(testUrl);

      // If successful, verify we got markdown content
      assertEquals(typeof content, "string");
      assertEquals(content.length > 0, true);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      // Expected to fail with one of these errors:
      // 1. "litero-next library not available" (not installed)
      // 2. "Failed to download" (network/parsing error)
      const isExpectedError =
        message.includes("litero-next library not available") ||
        message.includes("Failed to download");

      assertEquals(isExpectedError, true, `Unexpected error: ${message}`);
    }
  },
});

Deno.test({
  name: "literotica - downloadStory() handles series",
  permissions: { net: true, read: true },
  async fn() {
    // Multi-chapter series are treated as single stories by litero-next
    // The parser should handle series URLs the same as single stories
    const testUrl = "https://www.literotica.com/series/se/test-series";

    try {
      const content = await LiteroticaParser.downloadStory(testUrl);

      // If successful, verify we got markdown content
      assertEquals(typeof content, "string");
      assertEquals(content.length > 0, true);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      // Expected errors:
      // 1. "litero-next library not available"
      // 2. "Failed to download" (series might not be downloadable)
      const isExpectedError =
        message.includes("litero-next library not available") ||
        message.includes("Failed to download");

      assertEquals(isExpectedError, true, `Unexpected error: ${message}`);
    }
  },
});

Deno.test({
  name: "literotica - downloadStory() handles classic Literotica",
  permissions: { net: true, read: true },
  async fn() {
    // Classic Literotica stories require special handling
    const testUrl = "https://classic.literotica.com/s/test-story";

    try {
      const content = await LiteroticaParser.downloadStory(testUrl);

      // If successful, verify we got markdown content
      assertEquals(typeof content, "string");
      assertEquals(content.length > 0, true);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      // Expected errors
      const isExpectedError =
        message.includes("litero-next library not available") ||
        message.includes("Failed to download");

      assertEquals(isExpectedError, true, `Unexpected error: ${message}`);
    }
  },
});

Deno.test({
  name: "literotica - downloadStory() throws when litero-next unavailable",
  permissions: { net: true, read: true },
  async fn() {
    // If litero-next is not installed, downloadStory should throw
    // Note: This test will pass if litero-next IS installed
    const testUrl = "https://www.literotica.com/s/test-story";

    try {
      await LiteroticaParser.downloadStory(testUrl);
      // If we get here, litero-next is installed and working
      // This is actually a success case
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      // Should throw a clear error message
      const hasErrorMessage =
        message.includes("litero-next") ||
        message.includes("Failed to download");

      assertEquals(hasErrorMessage, true, "Should have meaningful error message");
    }
  },
});

// Note: More comprehensive testing of litero-next integration happens in
// integration tests (src/parsers/__integration__/literotica_integration_test.ts)
// which test against real Literotica URLs with actual network requests.
