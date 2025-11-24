/**
 * Tests for parser registry
 *
 * @module
 */

import { assertEquals, assertThrows } from "@std/assert";
import { createRegistry } from "./registry.ts";
import type { StoryParser } from "../types/parser.ts";
import type { StoryMetadata } from "../types/config.ts";

// Mock parsers for testing
const mockParser1: StoryParser = {
  name: "test-parser-1",
  domains: ["test1.com"],
  canHandle(url: string): boolean {
    return url.includes("test1.com");
  },
  async fetchMetadata(_url: string): Promise<StoryMetadata> {
    return {
      url: "https://test1.com/story",
      addedAt: "2023-01-01",
      title: "Test Story 1",
    };
  },
  async downloadStory(_url: string): Promise<string> {
    return "# Test Story 1\n\nContent";
  },
};

const mockParser2: StoryParser = {
  name: "test-parser-2",
  domains: ["test2.com", "www.test2.com"],
  canHandle(url: string): boolean {
    return url.includes("test2.com");
  },
  async fetchMetadata(_url: string): Promise<StoryMetadata> {
    return {
      url: "https://test2.com/story",
      addedAt: "2023-01-01",
      title: "Test Story 2",
    };
  },
  async downloadStory(_url: string): Promise<string> {
    return "# Test Story 2\n\nContent";
  },
};

Deno.test("registry - createRegistry() creates empty registry", () => {
  const registry = createRegistry();

  assertEquals(registry.listParsers().length, 0);
  assertEquals(registry.listDomains().length, 0);
});

Deno.test("registry - register() adds parser", () => {
  const registry = createRegistry();

  registry.register(mockParser1);

  assertEquals(registry.listParsers().length, 1);
  assertEquals(registry.listParsers()[0].name, "test-parser-1");
});

Deno.test("registry - register() throws on duplicate name", () => {
  const registry = createRegistry();

  registry.register(mockParser1);

  assertThrows(
    () => {
      registry.register(mockParser1);
    },
    Error,
    'Parser "test-parser-1" is already registered',
  );
});

Deno.test("registry - findParser() finds parser by URL", () => {
  const registry = createRegistry();
  registry.register(mockParser1);
  registry.register(mockParser2);

  const parser1 = registry.findParser("https://test1.com/story/123");
  const parser2 = registry.findParser("https://www.test2.com/book/456");

  assertEquals(parser1?.name, "test-parser-1");
  assertEquals(parser2?.name, "test-parser-2");
});

Deno.test("registry - findParser() returns null for unknown URL", () => {
  const registry = createRegistry();
  registry.register(mockParser1);

  const parser = registry.findParser("https://unknown.com/story");

  assertEquals(parser, null);
});

Deno.test("registry - getParser() finds parser by name", () => {
  const registry = createRegistry();
  registry.register(mockParser1);
  registry.register(mockParser2);

  const parser1 = registry.getParser("test-parser-1");
  const parser2 = registry.getParser("test-parser-2");

  assertEquals(parser1?.name, "test-parser-1");
  assertEquals(parser2?.name, "test-parser-2");
});

Deno.test("registry - getParser() returns null for unknown name", () => {
  const registry = createRegistry();
  registry.register(mockParser1);

  const parser = registry.getParser("unknown-parser");

  assertEquals(parser, null);
});

Deno.test("registry - listParsers() returns all parsers", () => {
  const registry = createRegistry();
  registry.register(mockParser1);
  registry.register(mockParser2);

  const parsers = registry.listParsers();

  assertEquals(parsers.length, 2);
  assertEquals(parsers.map((p) => p.name).sort(), ["test-parser-1", "test-parser-2"]);
});

Deno.test("registry - listDomains() returns all domains", () => {
  const registry = createRegistry();
  registry.register(mockParser1);
  registry.register(mockParser2);

  const domains = registry.listDomains();

  assertEquals(domains.length, 3);
  assertEquals(domains.includes("test1.com"), true);
  assertEquals(domains.includes("test2.com"), true);
  assertEquals(domains.includes("www.test2.com"), true);
});

Deno.test("registry - findParser() handles parser that throws in canHandle", () => {
  const brokenParser: StoryParser = {
    name: "broken-parser",
    domains: ["broken.com"],
    canHandle(_url: string): boolean {
      throw new Error("I'm broken!");
    },
    async fetchMetadata(_url: string): Promise<StoryMetadata> {
      return {
        url: "https://broken.com/story",
        addedAt: "2023-01-01",
      };
    },
    async downloadStory(_url: string): Promise<string> {
      return "";
    },
  };

  const registry = createRegistry();
  registry.register(brokenParser);
  registry.register(mockParser1);

  // Should skip broken parser and find working one
  const parser = registry.findParser("https://test1.com/story");
  assertEquals(parser?.name, "test-parser-1");

  // Should return null when no working parser found
  const noParser = registry.findParser("https://broken.com/story");
  assertEquals(noParser, null);
});
