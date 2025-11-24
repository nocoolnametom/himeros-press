/**
 * Tests for command registry
 */

import { assertEquals } from "@std/assert";
import { createRegistry } from "./registry.ts";
import type { Command } from "../types/command.ts";

Deno.test("registry - register and get command", () => {
  const registry = createRegistry();

  const testCommand: Command = {
    name: "test",
    description: "Test command",
    usage: "test [options]",
    options: [],
    action: async () => 0,
  };

  registry.register(testCommand);

  const retrieved = registry.get("test");
  assertEquals(retrieved, testCommand);
});

Deno.test("registry - get non-existent command returns undefined", () => {
  const registry = createRegistry();

  const retrieved = registry.get("nonexistent");
  assertEquals(retrieved, undefined);
});

Deno.test("registry - register command with aliases", () => {
  const registry = createRegistry();

  const testCommand: Command = {
    name: "test",
    description: "Test command",
    usage: "test [options]",
    options: [],
    action: async () => 0,
    aliases: ["t", "tst"],
  };

  registry.register(testCommand);

  // Main name
  assertEquals(registry.get("test"), testCommand);

  // Aliases
  assertEquals(registry.get("t"), testCommand);
  assertEquals(registry.get("tst"), testCommand);
});

Deno.test("registry - list returns unique commands", () => {
  const registry = createRegistry();

  const cmd1: Command = {
    name: "add",
    description: "Add story",
    usage: "add <url>",
    options: [],
    action: async () => 0,
    aliases: ["a"],
  };

  const cmd2: Command = {
    name: "build",
    description: "Build EPUB",
    usage: "build [volume]",
    options: [],
    action: async () => 0,
    aliases: ["b", "publish"],
  };

  registry.register(cmd1);
  registry.register(cmd2);

  const list = registry.list();

  // Should return 2 commands (not including aliases)
  assertEquals(list.length, 2);

  // Should contain both commands
  assertEquals(list.includes(cmd1), true);
  assertEquals(list.includes(cmd2), true);
});

Deno.test("registry - multiple commands can be registered", () => {
  const registry = createRegistry();

  const commands: Command[] = [
    {
      name: "add",
      description: "Add story",
      usage: "add <url>",
      options: [],
      action: async () => 0,
    },
    {
      name: "build",
      description: "Build EPUB",
      usage: "build [volume]",
      options: [],
      action: async () => 0,
    },
    {
      name: "validate",
      description: "Validate configs",
      usage: "validate [volume]",
      options: [],
      action: async () => 0,
    },
  ];

  for (const cmd of commands) {
    registry.register(cmd);
  }

  assertEquals(registry.list().length, 3);
  assertEquals(registry.get("add"), commands[0]);
  assertEquals(registry.get("build"), commands[1]);
  assertEquals(registry.get("validate"), commands[2]);
});
