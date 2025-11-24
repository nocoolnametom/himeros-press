# Duplication System Design

## Overview

The duplication system allows marking and tracking shared content between stories, even across different volumes. This ensures users can navigate between duplicate sections and maintains consistency when stories are updated.

## Commands

### 1. `mark-duplicate` (Interactive)
Marks duplicated sections between stories.

```bash
himeros-press mark-duplicate ./vol2/author/story.md
```

**Workflow**:
1. Prompt for opening line in current story
2. Loop: Prompt for other story path + opening line (Ctrl-C to finish)
3. Generate unique match IDs
4. Create `duplicated_stories/` directories in all affected volumes
5. Copy stories, metadata, images, and covers cross-volume
6. Insert bookmark anchors at specified lines in markdown files
7. Update metadata files with duplication data

### 2. `update-duplicates` (New)
Re-copies duplicated stories after updates.

```bash
himeros-press update-duplicates [volume]
```

**Purpose**: When a story is updated in its original volume, this command ensures the copies in other volumes' `duplicated_stories/` directories are refreshed.

**Workflow**:
1. Scan all stories in volume (or all volumes if none specified)
2. For each story with duplications:
   - Check if story has been modified (compare timestamps/checksums)
   - If modified, re-copy to all volumes where it's duplicated
   - Copy story markdown, metadata, images, and covers
   - Preserve bookmark anchors in markdown
3. Report which stories were updated

**Example**:
```bash
# Update all duplicates in vol01
himeros-press update-duplicates vol01

# Update all duplicates in all volumes
himeros-press update-duplicates
```

## Metadata Schema

### Story Metadata (story.yaml)

Each story with duplications gets a `duplications` array:

```yaml
# Example: vol2/timat/tiamat-03-finding-out.yaml
url: "https://example.com/story"
addedAt: "2024-01-15"
title: "Tiamat 03: Finding Out"
author: "Timat"

# Duplication tracking
duplications:
  - id: "tiamat-03_freddys-04_the-other-side_match_001"

    # Opening line in THIS story (used to find bookmark location)
    openingLine: "Grant stared at the little dog on the ground."

    # All other stories in this duplication group
    duplicatedIn:
      - story: "vol2/freddys-new-day/freddys-new-day-04-globalism.md"
        openingLine: "Dave stared at the little yippy dog on the ground."
        volume: "vol2"

      - story: "vol1/AnsemRai/the-other-side.md"
        openingLine: "Dave stared at the little dog on the ground."
        volume: "vol1"
```

**Field Descriptions**:

- `id`: Unique identifier for this duplication group
  - Format: `{story1}_{story2}_{story3}_match_{NNN}`
  - Used to generate bookmark anchor IDs

- `openingLine`: Exact text line in THIS story where duplication begins
  - Used to find insertion point for bookmark anchor
  - Stored exactly as user entered it

- `duplicatedIn`: Array of other stories sharing this content
  - `story`: Relative path from project root
  - `openingLine`: Exact text line in that story where duplication begins
  - `volume`: Volume name (for cross-volume tracking)

### Why Store Opening Lines?

1. **Bookmark Insertion**: Find exact location to insert anchors
2. **Validation**: Verify duplication markers still exist after edits
3. **Re-marking**: If opening line changes, user knows duplication needs updating
4. **Debugging**: Clear record of what was marked as duplicate

## Bookmark Format

Bookmarks are inserted as level-6 markdown headers at the opening line:

```markdown
###### [duplicated story](#tiamat-03_freddys-04_match_001){#freddys-04_tiamat-03_match_001}
```

**Format**:
- Link text: "duplicated story" (or configurable)
- Link target: `#{story2}_{story1}_match_{NNN}` (points to other story)
- Anchor ID: `{story1}_{story2}_match_{NNN}` (this story's bookmark)

**Bidirectional**: Each story gets a bookmark that links to the other.

## File Structure

```
project/
├── himeros.conf                # Base config
├── vol1/
│   ├── himeros.conf           # Volume 1 config
│   ├── AnsemRai/
│   │   ├── the-other-side.md
│   │   └── the-other-side.yaml  # Has duplications array
│   └── duplicated_stories/      # Cross-volume duplicates
│       ├── tiamat-03-finding-out.md
│       ├── tiamat-03-finding-out.yaml
│       ├── freddys-new-day-04-globalism.md
│       └── freddys-new-day-04-globalism.yaml
├── vol2/
│   ├── himeros.conf
│   ├── timat/
│   │   ├── tiamat-03-finding-out.md
│   │   └── tiamat-03-finding-out.yaml  # Has duplications array
│   ├── freddys-new-day/
│   │   ├── freddys-new-day-04-globalism.md
│   │   └── freddys-new-day-04-globalism.yaml  # Has duplications array
│   └── duplicated_stories/      # Cross-volume duplicates
│       ├── the-other-side.md
│       └── the-other-side.yaml
```

## Implementation Plan

### Phase 1: Metadata Support
- [ ] Extend StoryMetadata type with `duplications` field
- [ ] Create duplication-related types (DuplicationEntry, etc.)
- [ ] Update validation to check duplication metadata

### Phase 2: mark-duplicate Command
- [ ] Implement interactive prompts
- [ ] Generate unique match IDs
- [ ] Insert bookmark anchors in markdown
- [ ] Create/update duplication metadata
- [ ] Handle cross-volume file copying
- [ ] Copy images and covers

### Phase 3: update-duplicates Command
- [ ] Scan for stories with duplication metadata
- [ ] Compare timestamps/checksums to detect changes
- [ ] Re-copy updated stories to other volumes
- [ ] Preserve bookmark anchors during copy
- [ ] Report updates to user

### Phase 4: Build Integration
- [ ] Include duplicated_stories/ in build process
- [ ] Generate duplication appendix
- [ ] Ensure bookmark links work in EPUB
- [ ] Test cross-volume navigation

## Validation

### validate Command Checks
- [ ] Verify duplication metadata is well-formed
- [ ] Check that opening lines still exist in stories
- [ ] Verify referenced stories exist
- [ ] Check that duplicated_stories/ contains expected files
- [ ] Warn if duplicated files are out of sync (different checksums)

### Common Issues
- **Opening line changed**: Story edited, bookmark moved/lost
- **Story deleted**: Referenced duplicate no longer exists
- **Out of sync**: Duplicated copy doesn't match original
- **Missing bookmark**: Anchor removed from markdown

## Testing Strategy

### Unit Tests
- Parse duplication metadata
- Generate match IDs
- Find opening lines in markdown
- Insert bookmark anchors

### Integration Tests
- Mark duplications within same volume
- Mark duplications across volumes
- Update duplicates after story changes
- Build with duplicated stories
- Generate duplication appendix

### Test Data
Create test stories with:
- Simple single duplication
- Multiple duplications in one story
- Cross-volume duplications
- Duplications with images/covers

## Open Questions

### 1. Match ID Generation
How should match IDs be generated?
- Option A: Hash of involved story paths
- Option B: Sequential numbering per story
- Option C: Timestamp-based UUID

**Recommendation**: Sequential per-duplication-group (match_001, match_002, etc.)

### 2. Bidirectional Metadata
Should all stories in a duplication group have the full metadata?
- Pro: Each story is self-contained
- Con: Redundant data, must update all if one changes

**Recommendation**: Yes, full metadata in each story for self-containment.

### 3. Partial Duplications
Can a story have multiple separate duplicate sections?
- If yes, multiple entries in `duplications` array
- Each with its own match ID

**Recommendation**: Yes, support multiple duplications per story.

### 4. Duplication Chains
What if story A duplicates B, and B duplicates C?
- Should A's metadata include C?
- Or just direct relationships?

**Recommendation**: Store only direct relationships. Build can resolve chains.

## Appendix Generation

### Duplication Appendix Content

```markdown
# Duplicate Story Sections

This volume contains stories that share content with other stories.
Use the links below to navigate between duplicate sections.

## Tiamat 03: Finding Out
- Shares content with:
  - [Freddy's New Day 04: Globalism](#freddys-04-link)
  - [The Other Side](#the-other-side-link) (in Volume 1)

## Freddy's New Day 04: Globalism
- Shares content with:
  - [Tiamat 03: Finding Out](#tiamat-03-link)
  - [The Other Side](#the-other-side-link) (in Volume 1)

## The Other Side
*(Duplicate from Volume 1)*
- Shares content with:
  - [Tiamat 03: Finding Out](#tiamat-03-link)
  - [Freddy's New Day 04: Globalism](#freddys-04-link)
```

## See Also
- DAYDREAM_ADDENDUM.md (original specification)
- BUILD_APPENDIX_REQUIREMENTS.md (build command requirements)
