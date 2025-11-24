/**
 * Command implementations for HimerosPress CLI
 *
 * Provides all CLI commands for managing stories and building EPUBs.
 *
 * @module
 */

// Export commands
export { addCommand } from "./add.ts";
export { initCommand } from "./init.ts";
export { validateCommand } from "./validate.ts";
export { markDuplicateCommand } from "./mark-duplicate.ts";
export { updateDuplicatesCommand } from "./update-duplicates.ts";
export { downloadCommand } from "./download.ts";
export { updateCommand } from "./update.ts";
export { formatCommand } from "./format.ts";
export { buildCommand } from "./build.ts";
export { publishCommand } from "./publish.ts";
export { editCommand } from "./edit.ts";
export { changeCommand } from "./change.ts";
export { cleanMetadataCommand } from "./clean-metadata.ts";

// Re-export types
export type { Command, CommandOption, ParsedOptions } from "../types/command.ts";
export { ExitCode } from "../types/command.ts";
