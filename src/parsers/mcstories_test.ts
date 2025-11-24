/**
 * Tests for MCStories parser
 *
 * @module
 */

import { assertEquals, assertRejects } from "@std/assert";
import { MCStoriesParser } from "./mcstories.ts";
import { join } from "@std/path";

// Load test fixture
const fixtureDir = join(import.meta.dirname!, "__fixtures__");
const sampleHtml = await Deno.readTextFile(join(fixtureDir, "mcstories-real.html"));

// Mock fetch for unit tests
function mockFetch(html: string, status = 200) {
  globalThis.fetch = async (_url: string | URL | Request) => {
    return new Response(html, {
      status,
      headers: { "Content-Type": "text/html" },
    });
  };
}

Deno.test("mcstories - canHandle() recognizes MCStories URLs", () => {
  assertEquals(MCStoriesParser.canHandle("https://mcstories.com/story.html"), true);
  assertEquals(MCStoriesParser.canHandle("https://www.mcstories.com/story.html"), true);
  assertEquals(MCStoriesParser.canHandle("http://mcstories.com/story.html"), true);
});

Deno.test("mcstories - canHandle() rejects non-MCStories URLs", () => {
  assertEquals(MCStoriesParser.canHandle("https://literotica.com/s/story"), false);
  assertEquals(MCStoriesParser.canHandle("https://example.com"), false);
});

Deno.test("mcstories - fetchMetadata() extracts title", async () => {
  mockFetch(sampleHtml);

  const metadata = await MCStoriesParser.fetchMetadata("https://mcstories.com/test");

  assertEquals(metadata.title, "Test Story Title");
});

Deno.test("mcstories - fetchMetadata() extracts author", async () => {
  mockFetch(sampleHtml);

  const metadata = await MCStoriesParser.fetchMetadata("https://mcstories.com/test");

  assertEquals(metadata.author, "Test Author");
});

Deno.test("mcstories - fetchMetadata() extracts publication date", async () => {
  mockFetch(sampleHtml);

  const metadata = await MCStoriesParser.fetchMetadata("https://mcstories.com/test");

  assertEquals(metadata.publicationDate, "2023-07-15");
});

Deno.test("mcstories - fetchMetadata() extracts synopsis", async () => {
  mockFetch(sampleHtml);

  const metadata = await MCStoriesParser.fetchMetadata("https://mcstories.com/test");

  assertEquals(
    metadata.shortSummary,
    "This is a test story synopsis for unit testing purposes. It contains information about the story's premise and theme.",
  );
});

Deno.test("mcstories - fetchMetadata() extracts tags", async () => {
  mockFetch(sampleHtml);

  const metadata = await MCStoriesParser.fetchMetadata("https://mcstories.com/test");

  assertEquals(metadata.tags, ["mc", "md", "ex"]);
});

Deno.test("mcstories - fetchMetadata() sets addedAt to current date", async () => {
  mockFetch(sampleHtml);

  const metadata = await MCStoriesParser.fetchMetadata("https://mcstories.com/test");
  const today = new Date().toISOString().split("T")[0];

  assertEquals(metadata.addedAt, today);
});

Deno.test("mcstories - fetchMetadata() preserves URL", async () => {
  mockFetch(sampleHtml);

  const url = "https://mcstories.com/test-story";
  const metadata = await MCStoriesParser.fetchMetadata(url);

  assertEquals(metadata.url, url);
});

Deno.test("mcstories - fetchMetadata() throws on HTTP error", async () => {
  mockFetch("", 404);

  await assertRejects(
    async () => {
      await MCStoriesParser.fetchMetadata("https://mcstories.com/notfound");
    },
    Error,
    "HTTP 404",
  );
});

Deno.test("mcstories - downloadStory() extracts content", async () => {
  mockFetch(sampleHtml);

  const content = await MCStoriesParser.downloadStory("https://mcstories.com/test");

  // Check that paragraphs are present
  assertEquals(content.includes("This is the first paragraph"), true);
  assertEquals(content.includes("This is the second paragraph"), true);
  assertEquals(content.includes("This is the third paragraph"), true);
});

Deno.test("mcstories - downloadStory() converts HTML to markdown", async () => {
  mockFetch(sampleHtml);

  const content = await MCStoriesParser.downloadStory("https://mcstories.com/test");

  // Check markdown formatting
  assertEquals(content.includes("*emphasis*"), true); // <em> -> *text* (using asterisks per emDelimiter config)
  assertEquals(content.includes("**strong text**"), true); // <strong> -> **text**
  assertEquals(content.includes("[hyperlink](https://example.com)"), true); // <a> -> [text](url)
});

Deno.test("mcstories - downloadStory() throws on missing content", async () => {
  mockFetch("<html><body><div id='mcstories'></div></body></html>");

  await assertRejects(
    async () => {
      await MCStoriesParser.downloadStory("https://mcstories.com/test");
    },
    Error,
    "Story content not found",
  );
});

Deno.test("mcstories - downloadStory() throws on HTTP error", async () => {
  mockFetch("", 500);

  await assertRejects(
    async () => {
      await MCStoriesParser.downloadStory("https://mcstories.com/test");
    },
    Error,
    "HTTP 500",
  );
});
