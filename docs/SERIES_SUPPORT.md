# Series Support Design

## Overview

HimerosPress supports organizing stories into numbered series, allowing multi-chapter works or related stories to be grouped together under a series name.

## Use Cases

### Multi-Chapter Stories from Single Source
Example: Literotica series like "My Wife Accidentally Cheats" (clarkoverns)
- URL: `https://www.literotica.com/series/se/231941687`
- Treated as a single multi-chapter story in the project
- Can be part of a larger series (e.g., "my_wife" series, entry #6)

### Multi-Author Collections
- Multi-author volumes CAN have series
- Series names are prefixed to distinguish them from other stories
- Each series can be numbered independently

## Storage Structure

### Option 1: Series Prefix
```
books/vol1/
  Author Name/
    my_wife-001-first_story.md
    my_wife-002-second_story.md
    my_wife-006-my_wife_accidentally_cheats.md  # The Literotica series
    another_story.md
```

### Option 2: Nested Directories (TBD)
```
books/vol1/
  Author Name/
    my_wife/
      001-first_story.md
      002-second_story.md
      006-my_wife_accidentally_cheats.md
    another_story.md
```

## Metadata Fields

Stories in a series have two new metadata fields:

```yaml
series: "my_wife"          # Series name (optional)
seriesNumber: 6            # Position in series (optional, but required if series is set)
```

## Numbering Rules

### Adding a New Story to a Series

1. **Default behavior** - No series number specified:
   - Find highest existing number in the series
   - Add new story with number = highest + 1
   - Example: If series has 1, 2, 6, new story becomes 7

2. **Explicit number specified**:
   - Insert story at the specified number
   - Shift all higher-numbered stories up by 1
   - Example: Insert at 3 → old 3 becomes 4, old 4 becomes 5, etc.

3. **First story in series**:
   - Defaults to number 1
   - Can be overridden with explicit number

### Updating Series Numbers

When inserting a story at position N:
1. Rename all stories with number >= N to number + 1
2. Update their metadata `seriesNumber` field
3. Write the new story at position N

### File Naming Convention

- With series: `{series}-{number:03d}-{slug}.md`
  - Example: `my_wife-006-accidentally_cheats.md`
- Without series: `{slug}.md`
  - Example: `beach_interlude.md`

## Command Implementation

### `add` Command

The `add` command should support series via options:

```bash
# Add to series with auto-numbering
himeros-press add --series "my_wife" https://example.com/story

# Add to series with explicit number (inserts and shifts)
himeros-press add --series "my_wife" --number 3 https://example.com/story

# Add without series
himeros-press add https://example.com/story
```

### `reorder` Command (Future)

```bash
# Move story to new position in series
himeros-press reorder "Author Name/my_wife-006" --number 3
```

## Parser Support

### Literotica Series
- Parser extracts series title as `title`
- Parser extracts author(s)
- User specifies series name and number when adding
- Example:
  ```bash
  himeros-press add --series "my_wife" --number 6 \
    https://www.literotica.com/series/se/231941687
  ```

### Smashwords Series
- Parser automatically extracts series name and number from API
- Series information populated in metadata:
  - `series`: Series name (e.g., "Trance-tory Takeover")
  - `seriesNumber`: Position in series (e.g., 48)
- User can override with CLI flags if needed
- Example (auto-detected series):
  ```bash
  himeros-press add https://www.smashwords.com/books/view/1517986
  # Series "Trance-tory Takeover" #48 automatically extracted
  ```
- Example (override series):
  ```bash
  himeros-press add --series "custom_series" --number 1 \
    https://www.smashwords.com/books/view/1517986
  ```

### Single Stories
- URL may contain internal numbering (e.g., `/s/beach-interlude-6`)
- Internal numbering is IGNORED by our project
- Only our series numbering matters
- Example:
  ```bash
  # The "-6" in URL is irrelevant to our project
  himeros-press add https://www.literotica.com/s/beach-interlude-6
  # Stored as: Ashson/beach_interlude.md
  ```

## Implementation Checklist

Phase 5 (Commands) should implement:
- [ ] `--series` flag for `add` command
- [ ] `--number` flag for `add` command (optional)
- [ ] Auto-detect highest series number
- [ ] Insert and shift functionality
- [ ] File naming with series prefix
- [ ] Metadata persistence for series fields
- [ ] Validation that series number is positive integer
- [ ] Error handling for duplicate numbers (unless inserting)

## Notes

- Series support is **optional** - stories can exist without series
- Series numbering is **explicit** - we don't try to infer it from URLs
- Multi-chapter downloads from single source (like Literotica series) are treated as ONE story
- The series/number metadata helps organize related works by the same author
