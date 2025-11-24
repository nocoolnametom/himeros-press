/**
 * HimerosPress - EPUB collection builder
 *
 * Main entry point for the application.
 *
 * @module
 */

import { main } from "./cli/mod.ts";

// Run the CLI
if (import.meta.main) {
  const exitCode = await main(Deno.args);
  Deno.exit(exitCode);
}

// Export main for testing
export { main };
