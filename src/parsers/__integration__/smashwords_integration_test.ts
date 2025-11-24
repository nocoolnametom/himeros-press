/**
 * Integration tests for Smashwords parser
 *
 * These tests make real network requests to smashwords.com API
 * Run with: deno test --allow-net src/parsers/__integration__/smashwords_integration_test.ts
 *
 * @module
 */

import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { SmashwordsParser } from "../smashwords.ts";

// Note: These tests use real Smashwords API endpoints and may fail if:
// - The API is down
// - The book is removed
// - The API response structure changes
// - There are network issues

Deno.test({
  name: "smashwords integration - fetchMetadata() from real API",
  permissions: { net: ["www.smashwords.com", "smashwords.com"] },
  async fn() {
    // "Free AirHead" by Kris P. Kreme
    // Entry #48 in "Trance-tory Takeover" series
    const testUrl = "https://www.smashwords.com/books/view/1517986";

    try {
      const metadata = await SmashwordsParser.fetchMetadata(testUrl);

      // Verify basic metadata structure
      assertExists(metadata.title);
      assertExists(metadata.author);
      assertExists(metadata.addedAt);
      assertExists(metadata.url);
      assertEquals(metadata.url, testUrl);

      // Verify specific values
      assertEquals(metadata.title, "Free AirHead");
      assertEquals(metadata.author, "Kris Kreme");
      assertEquals(metadata.publicationDate, "2024-02-05"); // 5 Feb 2024

      // Verify series information
      assertEquals(metadata.series, "Trance-tory Takeover");
      assertEquals(metadata.seriesNumber, 48);

      // Verify cover image
      assertEquals(
        metadata.coverImage,
        "https://dwtr67e3ikfml.cloudfront.net/bookCovers/35ad2ca61df90de9fef50eb287dc49ae680066e9",
      );
      assertEquals(metadata.coverImageWidth, 1400);
      assertEquals(metadata.coverImageHeight, 2003);
      assertEquals(metadata.coverImageMimeType, "image/jpeg");

      // Verify additional metadata
      assertEquals(metadata.wordCount, 7070);
      assertEquals(metadata.isbn, "9798224409549");
      assertEquals(metadata.language, "eng");

      // Verify date format
      assertEquals(/^\d{4}-\d{2}-\d{2}$/.test(metadata.addedAt), true);

      // Verify smart character translation happened
      if (metadata.shortSummary) {
        assertEquals(metadata.shortSummary.includes("\u201C"), false); // No smart quotes
        assertEquals(metadata.shortSummary.includes("\u201D"), false);
      }

      // Verify tags exist
      assertExists(metadata.tags);
      assertEquals(metadata.tags.length > 0, true);

      // Log for manual verification
      console.log("Smashwords metadata:", {
        title: metadata.title,
        author: metadata.author,
        date: metadata.publicationDate,
        series: metadata.series,
        seriesNumber: metadata.seriesNumber,
        cover: {
          url: metadata.coverImage,
          dimensions: `${metadata.coverImageWidth}x${metadata.coverImageHeight}`,
          type: metadata.coverImageMimeType,
        },
        wordCount: metadata.wordCount,
        isbn: metadata.isbn,
        language: metadata.language,
        tags: metadata.tags,
      });
    } catch (error) {
      // If this test fails, it might be because:
      // 1. The book ID is no longer valid
      // 2. The API structure changed
      // 3. The API is temporarily down
      console.error("Integration test failed - this may require manual investigation");
      console.error("Error:", error);
      throw error;
    }
  },
});

Deno.test({
  name: "smashwords integration - downloadStory() throws not supported",
  permissions: { net: ["www.smashwords.com", "smashwords.com"] },
  async fn() {
    const testUrl = "https://www.smashwords.com/books/view/1";

    // downloadStory should always throw for Smashwords
    await assertRejects(
      async () => {
        await SmashwordsParser.downloadStory(testUrl);
      },
      Error,
      "Smashwords content download not supported",
    );
  },
});
