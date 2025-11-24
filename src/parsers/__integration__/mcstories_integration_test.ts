/**
 * Integration tests for MCStories parser
 *
 * These tests make real network requests to mcstories.com
 * Run with: deno test --allow-net src/parsers/__integration__/mcstories_integration_test.ts
 *
 * @module
 */

import { assertEquals, assertExists } from "@std/assert";
import { MCStoriesParser } from "../mcstories.ts";

// Note: These tests use real URLs and may fail if:
// - The site is down
// - The story is removed
// - The HTML structure changes
// - There are network issues

Deno.test({
  name: "mcstories integration - fetchMetadata() from real site",
  permissions: { net: ["mcstories.com"] },
  async fn() {
    // Using a real multi-chapter story from mcstories.com
    // This test may need to be updated if the URL becomes unavailable
    const testUrl = "https://mcstories.com/ClarasMindControllingTweets/index.html";

    try {
      const metadata = await MCStoriesParser.fetchMetadata(testUrl);

      // Verify basic metadata structure
      assertExists(metadata.title);
      assertExists(metadata.author);
      assertExists(metadata.addedAt);
      assertExists(metadata.url);
      assertEquals(metadata.url, testUrl);

      // Verify date format
      assertEquals(/^\d{4}-\d{2}-\d{2}$/.test(metadata.addedAt), true);

      // Log for manual verification
      console.log("MCStories metadata:", {
        title: metadata.title,
        author: metadata.author,
        date: metadata.publicationDate,
        tags: metadata.tags,
      });
    } catch (error) {
      // If this test fails, it might be because:
      // 1. The test URL is no longer valid
      // 2. The site structure changed
      // 3. The site is temporarily down
      console.error("Integration test failed - this may require manual investigation");
      console.error("Error:", error);
      throw error;
    }
  },
});

Deno.test({
  name: "mcstories integration - downloadStory() from real site",
  permissions: { net: ["mcstories.com"] },
  async fn() {
    const testUrl = "https://mcstories.com/ClarasMindControllingTweets/index.html";

    try {
      const content = await MCStoriesParser.downloadStory(testUrl);

      // Verify we got markdown content
      assertExists(content);
      assertEquals(content.length > 100, true);

      // Verify basic markdown structure (should have paragraphs)
      assertEquals(content.includes("\n\n"), true);

      // Log snippet for manual verification
      const snippet = content.slice(0, 200);
      console.log("MCStories content snippet:", snippet);
    } catch (error) {
      console.error("Integration test failed - this may require manual investigation");
      console.error("Error:", error);
      throw error;
    }
  },
});
