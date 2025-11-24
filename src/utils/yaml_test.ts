/**
 * Tests for YAML utilities
 *
 * @module
 */

import { assertEquals, assertRejects } from "@std/assert";
import { join } from "@std/path";
import {
  deepMerge,
  getProperty,
  jsonToYaml,
  loadYaml,
  loadYamlOrDefault,
  saveYaml,
  updateYaml,
  validateRequiredFields,
  yamlToJson,
} from "./yaml.ts";

// Test directory setup
const TEST_DIR = await Deno.makeTempDir({ prefix: "himeros_test_yaml_" });

async function cleanup() {
  try {
    await Deno.remove(TEST_DIR, { recursive: true });
  } catch {
    // Ignore cleanup errors
  }
}

// Clean up after all tests
globalThis.addEventListener("unload", cleanup);

Deno.test("yaml - loadYaml() loads valid YAML file", async () => {
  const testFile = join(TEST_DIR, "test.yaml");
  await Deno.writeTextFile(testFile, "name: test\nvalue: 123\n");

  const data = await loadYaml<{ name: string; value: number }>(testFile);

  assertEquals(data.name, "test");
  assertEquals(data.value, 123);
});

Deno.test("yaml - loadYaml() throws on non-existent file", async () => {
  const testFile = join(TEST_DIR, "nonexistent.yaml");

  await assertRejects(
    async () => await loadYaml(testFile),
    Error,
    "not found",
  );
});

Deno.test("yaml - loadYaml() throws on empty file", async () => {
  const testFile = join(TEST_DIR, "empty.yaml");
  await Deno.writeTextFile(testFile, "");

  await assertRejects(
    async () => await loadYaml(testFile),
    Error,
    "empty or invalid",
  );
});

Deno.test("yaml - loadYaml() throws on invalid YAML", async () => {
  const testFile = join(TEST_DIR, "invalid.yaml");
  await Deno.writeTextFile(testFile, "invalid: yaml: structure: [");

  await assertRejects(
    async () => await loadYaml(testFile),
    Error,
    "Failed to parse",
  );
});

Deno.test("yaml - loadYamlOrDefault() returns default on missing file", async () => {
  const testFile = join(TEST_DIR, "missing.yaml");
  const defaultValue = { name: "default" };

  const data = await loadYamlOrDefault(testFile, defaultValue);

  assertEquals(data, defaultValue);
});

Deno.test("yaml - loadYamlOrDefault() returns data on existing file", async () => {
  const testFile = join(TEST_DIR, "existing.yaml");
  await Deno.writeTextFile(testFile, "name: actual\n");

  const data = await loadYamlOrDefault(testFile, { name: "default" });

  assertEquals(data.name, "actual");
});

Deno.test("yaml - saveYaml() creates valid YAML file", async () => {
  const testFile = join(TEST_DIR, "save.yaml");
  const data = { name: "test", value: 123, nested: { key: "value" } };

  await saveYaml(testFile, data);

  const content = await Deno.readTextFile(testFile);
  assertEquals(content.includes("name: test"), true);
  assertEquals(content.includes("value: 123"), true);
  assertEquals(content.includes("nested:"), true);
});

Deno.test("yaml - saveYaml() respects indent option", async () => {
  const testFile = join(TEST_DIR, "indent.yaml");
  const data = { nested: { key: "value" } };

  await saveYaml(testFile, data, { indent: 4 });

  const content = await Deno.readTextFile(testFile);
  // Check for 4-space indent
  assertEquals(content.includes("    key: value"), true);
});

Deno.test("yaml - updateYaml() merges data correctly", async () => {
  const testFile = join(TEST_DIR, "update.yaml");
  await Deno.writeTextFile(testFile, "name: original\nvalue: 123\n");

  const updated = await updateYaml(testFile, { value: 456, newKey: "new" }) as Record<string, unknown>;

  assertEquals(updated.name, "original");
  assertEquals(updated.value, 456);
  assertEquals(updated.newKey, "new");
});

Deno.test("yaml - deepMerge() merges objects recursively", () => {
  const target = { a: 1, b: { c: 2, d: 3 }, e: 5 };
  const source = { b: { d: 4, f: 6 }, g: 7 };

  const result = deepMerge(target, source as unknown as typeof target) as Record<string, unknown>;

  assertEquals(result.a, 1);
  assertEquals((result.b as Record<string, unknown>).c, 2);
  assertEquals((result.b as Record<string, unknown>).d, 4);
  assertEquals((result.b as Record<string, unknown>).f, 6);
  assertEquals(result.e, 5);
  assertEquals(result.g, 7);
});

Deno.test("yaml - deepMerge() replaces arrays", () => {
  const target = { arr: [1, 2, 3] };
  const source = { arr: [4, 5] };

  const result = deepMerge(target, source);

  assertEquals(result.arr, [4, 5]);
});

Deno.test("yaml - deepMerge() handles null and undefined", () => {
  const target = { a: 1, b: null };
  const source = { b: 2, c: undefined };

  const result = deepMerge(target, source as unknown as typeof target) as Record<string, unknown>;

  assertEquals(result.a, 1);
  assertEquals(result.b, 2);
  assertEquals(result.c, undefined);
});

Deno.test("yaml - getProperty() retrieves nested property", () => {
  const obj = { a: { b: { c: "value" } } };

  const result = getProperty(obj, "a.b.c");

  assertEquals(result, "value");
});

Deno.test("yaml - getProperty() returns default on missing property", () => {
  const obj = { a: { b: "value" } };

  const result = getProperty(obj, "a.c.d", "default");

  assertEquals(result, "default");
});

Deno.test("yaml - getProperty() returns default on null object", () => {
  const result = getProperty(null, "a.b.c", "default");

  assertEquals(result, "default");
});

Deno.test("yaml - validateRequiredFields() validates present fields", () => {
  const data = { name: "test", value: 123 };

  const result = validateRequiredFields(data, ["name", "value"]);

  assertEquals(result.valid, true);
  assertEquals(result.missing, []);
});

Deno.test("yaml - validateRequiredFields() detects missing fields", () => {
  const data = { name: "test" };

  const result = validateRequiredFields(data, ["name", "value", "other"]);

  assertEquals(result.valid, false);
  assertEquals(result.missing, ["value", "other"]);
});

Deno.test("yaml - validateRequiredFields() detects empty strings", () => {
  const data = { name: "", value: 123 };

  const result = validateRequiredFields(data, ["name", "value"]);

  assertEquals(result.valid, false);
  assertEquals(result.missing, ["name"]);
});

Deno.test("yaml - validateRequiredFields() detects null values", () => {
  const data = { name: "test", value: null };

  const result = validateRequiredFields(data, ["name", "value"]);

  assertEquals(result.valid, false);
  assertEquals(result.missing, ["value"]);
});

Deno.test("yaml - validateRequiredFields() validates nested properties", () => {
  const data = { metadata: { lang: "en", title: "Test" } };

  const result = validateRequiredFields(data, ["metadata.lang", "metadata.title"]);

  assertEquals(result.valid, true);
  assertEquals(result.missing, []);
});

Deno.test("yaml - validateRequiredFields() detects missing nested properties", () => {
  const data = { metadata: { lang: "en" } };

  const result = validateRequiredFields(data, [
    "metadata.lang",
    "metadata.title",
    "metadata.author",
  ]);

  assertEquals(result.valid, false);
  assertEquals(result.missing, ["metadata.title", "metadata.author"]);
});

Deno.test("yaml - yamlToJson() converts YAML to JSON", () => {
  const yaml = "name: test\nvalue: 123\n";

  const json = yamlToJson(yaml);
  const parsed = JSON.parse(json);

  assertEquals(parsed.name, "test");
  assertEquals(parsed.value, 123);
});

Deno.test("yaml - jsonToYaml() converts JSON to YAML", () => {
  const json = JSON.stringify({ name: "test", value: 123 });

  const yaml = jsonToYaml(json);

  assertEquals(yaml.includes("name: test"), true);
  assertEquals(yaml.includes("value: 123"), true);
});

Deno.test("yaml - round-trip YAML to JSON to YAML", () => {
  const original = "name: test\nvalue: 123\nnested:\n  key: value\n";

  const json = yamlToJson(original);
  const yaml = jsonToYaml(json);

  assertEquals(yaml.includes("name: test"), true);
  assertEquals(yaml.includes("value: 123"), true);
  assertEquals(yaml.includes("nested:"), true);
});
