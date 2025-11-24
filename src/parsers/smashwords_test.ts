/**
 * Tests for Smashwords parser
 *
 * @module
 */

import { assertEquals, assertRejects } from "@std/assert";
import { SmashwordsParser } from "./smashwords.ts";
import { join } from "@std/path";

// Load test fixture
const fixtureDir = join(import.meta.dirname!, "__fixtures__");
const sampleApiResponse = await Deno.readTextFile(
  join(fixtureDir, "smashwords-api-response.json"),
);

// Mock fetch for unit tests
function mockFetch(json: string, status = 200) {
  globalThis.fetch = async (_url: string | URL | Request) => {
    return new Response(json, {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
}

Deno.test("smashwords - canHandle() recognizes Smashwords URLs", () => {
  assertEquals(SmashwordsParser.canHandle("https://smashwords.com/books/view/123456"), true);
  assertEquals(SmashwordsParser.canHandle("https://www.smashwords.com/books/view/789"), true);
  assertEquals(SmashwordsParser.canHandle("http://smashwords.com/books/view/42"), true);
});

Deno.test("smashwords - canHandle() rejects non-Smashwords URLs", () => {
  assertEquals(SmashwordsParser.canHandle("https://literotica.com/s/story"), false);
  assertEquals(SmashwordsParser.canHandle("https://example.com"), false);
  assertEquals(SmashwordsParser.canHandle("https://smashwords.com/profile/author"), false);
});

Deno.test("smashwords - fetchMetadata() extracts title", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  assertEquals(metadata.title, "Test Book Title");
});

Deno.test("smashwords - fetchMetadata() extracts author", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  assertEquals(metadata.author, "Test Author");
});

Deno.test("smashwords - fetchMetadata() extracts and converts publication date", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  // 1672531200000 ms = 2023-01-01 00:00:00 UTC
  assertEquals(metadata.publicationDate, "2023-01-01");
});

Deno.test("smashwords - fetchMetadata() translates smart quotes in short description", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  // Should convert "smart quotes" to "straight quotes"
  assertEquals(
    metadata.shortSummary,
    'This is a short description with "smart quotes" and other-fancy characters...',
  );
});

Deno.test("smashwords - fetchMetadata() translates smart quotes in long description", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  // Should convert 'smart quotes' and dashes
  assertEquals(
    metadata.longSummary,
    "This is a longer description that includes more detail about the book's content. It also has 'smart quotes' and dashes - like these.",
  );
});

Deno.test("smashwords - fetchMetadata() extracts tags", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  assertEquals(metadata.tags, ["fiction", "romance", "test"]);
});

Deno.test("smashwords - fetchMetadata() extracts series information", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  assertEquals(metadata.series, "Test Series");
  assertEquals(metadata.seriesNumber, 5);
});

Deno.test("smashwords - fetchMetadata() extracts cover image", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  assertEquals(
    metadata.coverImage,
    "https://dwtr67e3ikfml.cloudfront.net/bookCovers/testcoverimage123",
  );
  assertEquals(metadata.coverImageWidth, 800);
  assertEquals(metadata.coverImageHeight, 1200);
  assertEquals(metadata.coverImageMimeType, "image/jpeg");
});

Deno.test("smashwords - fetchMetadata() extracts additional metadata", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );

  assertEquals(metadata.wordCount, 5000);
  assertEquals(metadata.isbn, "9781234567890");
  assertEquals(metadata.language, "eng");
});

Deno.test("smashwords - fetchMetadata() sets addedAt to current date", async () => {
  mockFetch(sampleApiResponse);

  const metadata = await SmashwordsParser.fetchMetadata(
    "https://smashwords.com/books/view/123456",
  );
  const today = new Date().toISOString().split("T")[0];

  assertEquals(metadata.addedAt, today);
});

Deno.test("smashwords - fetchMetadata() preserves URL", async () => {
  mockFetch(sampleApiResponse);

  const url = "https://smashwords.com/books/view/123456";
  const metadata = await SmashwordsParser.fetchMetadata(url);

  assertEquals(metadata.url, url);
});

Deno.test("smashwords - fetchMetadata() throws on invalid URL", async () => {
  await assertRejects(
    async () => {
      await SmashwordsParser.fetchMetadata("https://smashwords.com/invalid");
    },
    Error,
    "Invalid Smashwords URL",
  );
});

Deno.test("smashwords - fetchMetadata() throws on HTTP error", async () => {
  mockFetch("", 404);

  await assertRejects(
    async () => {
      await SmashwordsParser.fetchMetadata("https://smashwords.com/books/view/123456");
    },
    Error,
    "HTTP 404",
  );
});

Deno.test("smashwords - downloadStory() throws not supported error", async () => {
  await assertRejects(
    async () => {
      await SmashwordsParser.downloadStory("https://smashwords.com/books/view/123456");
    },
    Error,
    "Smashwords content download not supported",
  );
});
