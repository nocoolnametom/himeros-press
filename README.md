# HimerosPress

A Deno/TypeScript tool for managing adult fiction story collections and compiling them into EPUB format books.

## Features

- Download stories from multiple sources (Literotica, MC Stories, Smashwords, CHYOA)
- Interactive editing with pattern-based text processing
- Multi-layer regex pattern application (global, source-type, author, story)
- Automatic metadata management
- EPUB generation with Pandoc
- Build caching for fast incremental builds
- Git-friendly workflow

## Installation

### Prerequisites

HimerosPress requires the following command-line tools to be installed:

- `pandoc` - Document converter for EPUB generation
- `imagemagick` (magick, identify, mogrify) - Image processing
- `jq` or `yq` - JSON/YAML processing

Install these on your system:

**Ubuntu/Debian:**
```bash
sudo apt install pandoc imagemagick jq
```

**macOS (Homebrew):**
```bash
brew install pandoc imagemagick jq
```

**Windows:**
- Install [Pandoc](https://pandoc.org/installing.html)
- Install [ImageMagick](https://imagemagick.org/script/download.php)
- Install [jq](https://jqlang.github.io/jq/download/)

### Install HimerosPress

```bash
deno install --allow-read --allow-write --allow-env --allow-run \
  --name himeros-press \
  https://raw.githubusercontent.com/nocoolnametom/himeros-press/main/src/main.ts
```

Or clone and install locally:

```bash
git clone https://github.com/nocoolnametom/himeros-press.git
cd himeros-press
deno task install
```

## Quick Start

### 1. Create a new book project

```bash
mkdir my-book
cd my-book
git init .
himeros-press init --name vol1 --title "My Favorites" --subtitle "Volume 1" --volume 1 --various-authors
```

### 2. Add stories

```bash
# Add from URL (downloads automatically)
himeros-press add vol1 https://www.literotica.com/series/se/119016 --verbose

# Add from local file
himeros-press add vol1 ~/Downloads/story.md --author "Author Name" --verbose
```

### 3. Edit stories

```bash
himeros-press edit ./vol1/Author/story.md
```

Interactive menu options:
- **(s)ections** - Add section breaks (`************`)
- **(b)reaks** - Add paragraph breaks (double newline)
- **(j)oin** - Join improperly broken lines
- **(r)egex** - Add custom regex patterns
- **(q)uit** - Save and exit

### 4. Update and format

```bash
# Check for story updates
himeros-press update vol1

# Apply editing rules
himeros-press format vol1
```

### 5. Publish EPUB

```bash
# Build all volumes
himeros-press publish all

# Build specific volume
himeros-press publish vol1

# Force rebuild
himeros-press publish vol1 --force
```

## Commands

### `init`

Initialize a new volume.

```bash
himeros-press init --name <volume-name> --title <title> --subtitle <subtitle> [options]
```

**Options:**
- `--name <name>` - Volume directory name (required)
- `--title <title>` - Book title (required)
- `--subtitle <subtitle>` - Book subtitle (required)
- `--volume <number>` - Volume number (required)
- `--various-authors` - Multi-author collection
- `--author <name>` - Single author collection

### `add`

Add a story to a volume.

```bash
himeros-press add <volume> <url-or-file> [options]
```

**Options:**
- `--author <name>` - Author name (required for multi-author volumes with local files)
- `--series <name>` - Series name (for organizing single-author volumes)
- `--verbose` - Show detailed output
- `--quiet` - Suppress output

### `edit`

Interactively edit a story's processing rules.

```bash
himeros-press edit <story-file>
```

### `update`

Check for and download story updates.

```bash
himeros-press update [volume]
```

### `format`

Apply editing rules to stories.

```bash
himeros-press format [volume]
```

### `publish`

Build EPUB files.

```bash
himeros-press publish <volume|all> [options]
```

**Options:**
- `--force` - Force rebuild even if checksums match

### `change`

Move or rename stories.

```bash
himeros-press change <story-file> [options]
```

**Options:**
- `--author <name>` - Change author
- `--volume <name>` - Move to different volume
- `--series <name>` - Change series
- `--verbose` - Show detailed output
- `--quiet` - Suppress output

## Project Structure

```
my-book/
├── himeros.conf              # Global configuration
├── vol1/
│   ├── himeros.conf         # Volume configuration
│   ├── Author1/
│   │   ├── story.md        # Story content
│   │   ├── story.json      # Story metadata & patterns
│   │   └── story.jpg       # Optional cover image
│   └── Author2/
│       └── ...
├── vol2/
│   └── ...
└── vol1.epub                # Generated EPUB
```

## Configuration

### Global Configuration (`himeros.conf`)

```yaml
volumes:
  - vol1
  - vol2
resources:
  cover: resources/cover.jpg
  css:
    - resources/clear.css
    - resources/core.css
```

### Volume Configuration (`vol1/himeros.conf`)

```yaml
name: vol1
title: "My Favorites"
subtitle: "Volume 1"
volume: 1
variousAuthors: true
author: null
metadata:
  lang: en-US
  publisher: "Various Websites"
```

## Development

### Setup

```bash
git clone https://github.com/nocoolnametom/himeros-press.git
cd himeros-press
```

#### Option 1: Using Nix (Recommended for NixOS)

If you're on NixOS or have Nix with flakes enabled, you can get a complete development environment instantly:

```bash
nix develop
```

This provides all required tools: Deno, Pandoc, ImageMagick, jq, yq.

#### Option 2: Manual Setup

Install dependencies for your platform (see Prerequisites section above), then:

```bash
# Verify all dependencies present
deno task dev check
```

### Run Tests

```bash
deno task test
deno task test:watch    # Watch mode
deno task coverage      # Generate coverage report
```

### Code Quality

```bash
deno task check         # Type check
deno task lint          # Lint code
deno task fmt           # Format code
```

### Build

```bash
deno task compile       # Compile to binary
```

## Architecture

See [OLD_PROJECT_FUNCTION_REFERENCE.md](../OLD_PROJECT_FUNCTION_REFERENCE.md) for complete functionality reference.

## Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Write tests for new functionality
4. Ensure all tests pass: `deno task test`
5. Run linter: `deno task lint`
6. Format code: `deno task fmt`
7. Submit a pull request

## License

MIT License - see LICENSE file for details

## Acknowledgments

This is a rewrite of an existing Bash/Deno project, modernized with:
- Pure TypeScript implementation
- Comprehensive test coverage
- Better documentation
- Separation of source code from content
