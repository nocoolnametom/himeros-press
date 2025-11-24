/**
 * Integration tests for Literotica parser
 *
 * These tests make real network requests via the litero-next library
 * Run with: deno test --allow-net --allow-read src/parsers/__integration__/literotica_integration_test.ts
 *
 * Note: Requires litero-next npm package to be installed
 *
 * @module
 */

import { assertEquals, assertExists } from "@std/assert";
import { LiteroticaParser } from "../literotica.ts";

// Note: These tests use real Literotica URLs via litero-next and may fail if:
// - The story is removed
// - The site structure changes
// - The litero-next package is not installed
// - There are network issues

Deno.test({
  name: "literotica integration - fetchMetadata() from single story",
  permissions: { net: true, read: true },
  async fn() {
    // Beach Interlude by Ashson
    // Note: The "-6" in the URL is just Literotica's numbering, we don't care about it
    const testUrl = "https://www.literotica.com/s/beach-interlude-6";

    try {
      const metadata = await LiteroticaParser.fetchMetadata(testUrl);

      // Verify basic metadata structure
      assertExists(metadata.title);
      assertExists(metadata.author);
      assertExists(metadata.addedAt);
      assertExists(metadata.url);

      // Verify date format
      assertEquals(/^\d{4}-\d{2}-\d{2}$/.test(metadata.addedAt), true);

      // Verify specific values
      assertEquals(metadata.author, "Ashson");
      assertEquals(metadata.title, "Beach Interlude");

      // Log for manual verification
      console.log("Literotica single story metadata:", {
        title: metadata.title,
        author: metadata.author,
        category: metadata.category,
        date: metadata.publicationDate,
        tags: metadata.tags,
      });
    } catch (error) {
      // If this test fails, it might be because:
      // 1. litero-next is not installed
      // 2. The story URL is no longer valid
      // 3. The site structure changed
      // 4. The site is temporarily down
      console.error("Integration test failed - this may require manual investigation");
      console.error("If litero-next is missing, run: npm install litero-next");
      console.error("Error:", error);
      throw error;
    }
  },
});

Deno.test({
  name: "literotica integration - downloadStory() from single story",
  permissions: { net: true, read: true },
  async fn() {
    const testUrl = "https://www.literotica.com/s/beach-interlude-6";

    try {
      const content = await LiteroticaParser.downloadStory(testUrl);

      // Verify we got markdown content
      assertExists(content);
      assertEquals(content.length > 100, true);

      // Verify basic markdown structure (should have paragraphs)
      assertEquals(content.includes("\n\n"), true);

      // Log snippet for manual verification
      const snippet = content.slice(0, 200);
      console.log("Literotica content snippet:", snippet);
    } catch (error) {
      console.error("Integration test failed - this may require manual investigation");
      console.error("If litero-next is missing, run: npm install litero-next");
      console.error("Error:", error);
      throw error;
    }
  },
});

Deno.test({
  name: "literotica integration - fetchMetadata() for series",
  permissions: { net: true, read: true },
  async fn() {
    // "My Wife Accidentally Cheats" series by clarkoverns
    // Note: This is a multi-chapter series that we treat as a single story in our project
    // In the old books this was marked as entry 6 in a "my_wife" series for clarkoverns
    const testUrl = "https://www.literotica.com/series/se/231941687";

    try {
      const metadata = await LiteroticaParser.fetchMetadata(testUrl);

      // Verify basic metadata structure
      assertExists(metadata.title);
      assertExists(metadata.author);
      assertExists(metadata.addedAt);
      assertExists(metadata.url);

      // Verify specific values
      assertEquals(metadata.author, "clarkoverns");
      assertEquals(metadata.title, "My Wife Accidentally Cheats");

      // Log for manual verification
      console.log("Literotica series metadata:", {
        title: metadata.title,
        author: metadata.author,
        category: metadata.category,
        date: metadata.publicationDate,
        tags: metadata.tags,
      });

      // Note for future implementation:
      // This series should be stored with numbering support:
      // - Can be part of a "my_wife" series for this author
      // - Should be numbered (this is entry 6)
      // - New additions default to highest number + 1
      // - Inserting at existing number shifts higher-numbered stories up
      console.log("Note: Series numbering support needed for 'add' command implementation");
    } catch (error) {
      console.error("Series integration test failed - this may require manual investigation");
      console.error("If litero-next is missing, run: npm install litero-next");
      console.error("Error:", error);
      throw error;
    }
  },
});
