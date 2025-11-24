# Phase 5: Command Implementations

## Overview

Implement the CLI commands that tie together all the components from Phases 1-4.

## Architecture

### Command Interface

Each command implements a standard interface:

```typescript
interface Command {
  name: string;
  description: string;
  options: CommandOption[];
  action: (args: string[], options: CliOptions) => Promise<number>;
}
```

### CLI Structure

```
himeros-press <command> [args] [options]

Commands:
  add <url>          Add a story from URL
  download <url>     Download story content only
  update <story>     Re-download story from its URL
  build [volume]     Build EPUB from volume
  validate [volume]  Validate volume configuration

Global Options:
  -v, --verbose      Increase verbosity
  -q, --quiet        Suppress non-error output
  -s, --silent       Suppress all output
  --help            Show help
  --version         Show version
```

## Commands Implementation Order

### 1. `add` Command (Priority 1)

**Purpose**: Add a new story from URL with metadata and content

**Usage**:
```bash
himeros-press add <url> [options]

Options:
  --series <name>      Series name
  --number <n>         Series number (default: auto)
  --volume <vol>       Target volume (default: first)
  --author <name>      Override author name
  --title <title>      Override story title
  --no-download        Fetch metadata only, skip content
```

**Flow**:
1. Parse URL and find parser
2. Fetch metadata using parser.fetchMetadata()
3. Apply CLI overrides (series, author, title)
4. Determine file path (handle series numbering)
5. Download content using parser.downloadStory()
6. Save markdown to author directory
7. Save metadata YAML
8. Log summary

**Series Handling**:
- If `--series` provided: use it
- Else if metadata has series: use that (Smashwords auto-detect)
- Else: no series
- If `--number` provided: insert at that position
- Else: auto-assign highest + 1

**File Naming**:
- With series: `{series}-{number:03d}-{slug}.md`
- Without series: `{slug}.md`
- slug = sanitized title (lowercase, hyphens, no special chars)

### 2. `validate` Command (Priority 2)

**Purpose**: Validate configuration files

**Usage**:
```bash
himeros-press validate [volume]

Options:
  --strict           Enable strict validation
  --fix              Auto-fix common issues
```

**Validates**:
- Base config (himeros.conf)
- Volume configs (vol*/himeros.conf)
- Story metadata (*/story.yaml)
- File structure matches config
- URLs are valid
- Dates in correct format
- Series numbering is sequential

### 3. `build` Command (Priority 3)

**Purpose**: Build EPUB from volume

**Usage**:
```bash
himeros-press build [volume] [options]

Options:
  --force            Rebuild even if cached
  --no-cache         Don't use or update cache
  --output <file>    Custom output path
```

**Flow**:
1. Load volume config
2. Check cache (skip if forced)
3. Process all stories:
   - Load markdown
   - Apply regex patterns
   - Apply joins/breaks/sections
   - Insert images
4. Combine into single document
5. Generate EPUB with pandoc
6. Update cache checksum
7. Save to output directory

### 4. `update` Command (Priority 4)

**Purpose**: Re-download story from original URL

**Usage**:
```bash
himeros-press update <story-path> [options]

Options:
  --metadata-only    Update metadata only
  --content-only     Update content only
  --force            Update even if no changes
```

**Flow**:
1. Load existing story.yaml
2. Get URL from metadata
3. Find parser for URL
4. Fetch new metadata
5. Compare with existing (show diff)
6. Download new content
7. Update files (preserve manual edits in metadata)
8. Update updatedAt timestamp

### 5. `download` Command (Priority 5)

**Purpose**: Download story content without adding to collection

**Usage**:
```bash
himeros-press download <url> [options]

Options:
  --output <file>    Output file path
  --format <fmt>     Output format (default: markdown)
```

**Flow**:
1. Find parser for URL
2. Download content
3. Save to file (default: story-title.md)
4. Don't create metadata or add to collection

## Implementation Files

### Directory Structure

```
src/
  commands/
    add.ts           # Add command
    validate.ts      # Validate command
    build.ts         # Build command
    update.ts        # Update command
    download.ts      # Download command
    mod.ts           # Command registry
  cli/
    parser.ts        # Argument parsing
    help.ts          # Help text generation
    mod.ts           # CLI entry point
  main.ts            # Application entry point
```

### Types

```typescript
// src/types/command.ts
export interface Command {
  name: string;
  description: string;
  usage: string;
  options: CommandOption[];
  action: CommandAction;
}

export interface CommandOption {
  flag: string;
  short?: string;
  description: string;
  type: "string" | "number" | "boolean";
  default?: unknown;
}

export type CommandAction = (
  args: string[],
  options: Record<string, unknown>
) => Promise<number>;

// Exit codes
export enum ExitCode {
  Success = 0,
  Error = 1,
  InvalidArgs = 2,
  NotFound = 404,
}
```

## Testing Strategy

### Unit Tests

Each command gets comprehensive unit tests:

```typescript
// src/commands/add_test.ts
- Parses URL and finds parser
- Fetches metadata correctly
- Handles series numbering
- Creates correct file paths
- Saves files in right locations
- Handles errors gracefully
```

### Integration Tests

End-to-end command execution:

```typescript
// tests/integration/add_command_test.ts
- Add story from real URL
- Verify files created
- Verify metadata correct
- Test series insertion
```

### Mocking Strategy

- Mock file system operations
- Mock parser responses
- Mock network calls
- Use temp directories for file tests

## Dependencies

Phase 5 uses components from previous phases:

- **Phase 1**: Config loader, validator, paths, YAML utils
- **Phase 2**: Text processors (for build command)
- **Phase 3**: Checksum (for build caching)
- **Phase 4**: Parsers (for add/download/update)

## Success Criteria

✅ All commands implemented and tested
✅ Help text clear and comprehensive
✅ Error messages helpful
✅ Series numbering works correctly
✅ Build process generates valid EPUB
✅ Validation catches common errors
✅ Update preserves manual edits
✅ Commands integrate all previous phases

## Next Steps After Phase 5

- Phase 6: Additional features (list, search, export)
- Phase 7: Configuration UI/TUI
- Phase 8: Documentation and examples
- Phase 9: Packaging and distribution
