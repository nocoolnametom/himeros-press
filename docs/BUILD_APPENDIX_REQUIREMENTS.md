# Build Command Appendix Requirements

## Overview

The `build` command needs to support generating appendices for the EPUB output. These appendices should be configurable through volume/global configurations.

## Required Appendices

### 1. Date-Ordered Table of Contents
- Lists all stories ordered by publication date
- Should include:
  - Publication date
  - Story title
  - Author name
  - Optional: Category/tags

### 2. Stories with Illustrations
- Lists stories that contain images
- Should include:
  - Story title
  - Author name
  - Number of illustrations
  - Optional: Page numbers/sections

### 3. Duplicate/Shared Material List ⚠️ COMPLEX
- Lists stories that share content/chapters
- **Cross-volume support**: Stories can be duplicated across different volumes!
- Uses embedded markdown bookmark links for bidirectional navigation
- Requires `duplicated_stories` directory in each affected volume
- Should include:
  - Story titles involved (with clickable links to bookmarks)
  - All stories in duplication group
  - Bidirectional links between duplicated sections

## Configuration Support

### Volume Config
```yaml
appendices:
  dateOrdered: true          # Enable date-ordered TOC
  illustrations: true        # Enable illustrations list
  duplicates: true          # Enable duplicates list

  # Customization
  dateOrderedTitle: "Stories by Publication Date"
  illustrationsTitle: "Illustrated Stories"
  duplicatesTitle: "Shared Content Reference"
```

### Story Metadata
```yaml
# Mark stories with illustrations
hasIllustrations: true
illustrationCount: 5

# Mark stories with duplicate content
duplicateContent:
  - story: "other-story-title"
    sections: ["Chapter 1", "Chapter 3"]
    note: "This story shares content with..."
```

## Implementation Notes

### For BUILD Command
1. Load appendix configuration from volume config
2. Collect data from all stories:
   - Publication dates
   - Illustration presence
   - Duplicate content markers
3. Generate appendix markdown sections
4. Insert appendices before or after main content (configurable)
5. Include in pandoc EPUB generation

### Data Collection
- Scan story metadata for:
  - `publicationDate`
  - `hasIllustrations` / `illustrationCount`
  - `duplicateContent` array
- Build sorted/grouped lists
- Format as markdown tables or lists

### Appendix Placement
- Configuration option: `appendixPlacement: "before" | "after"`
- Default: "after" (at end of EPUB)
- Each appendix is a separate chapter

## Duplication System (from DAYDREAM_ADDENDUM.md)

### mark-duplicate Command
Interactive command to mark duplicated sections between stories:

```bash
himeros-press mark-duplicate ./vol2/author/story.md
```

**Workflow**:
1. User provides opening line of duplicated section in current story
2. User provides paths and opening lines in other stories (can span volumes!)
3. System creates `duplicated_stories` directories in all affected volumes
4. System copies stories, metadata, images, and covers to each volume
5. System embeds bookmark links in markdown files

**Bookmark Format**:
```markdown
###### [duplicated story](#story1_story2_match_NNN){#story2_story1_match_NNN}
```

These create bidirectional clickable links between duplicated sections in the EPUB.

### Cross-Volume Duplication
When duplication spans multiple volumes:
- Each volume gets a `duplicated_stories/` directory
- Stories from other volumes are copied into each affected volume
- Metadata, images, and covers are also copied
- This ensures each volume is self-contained with all referenced stories

### Adding New Duplications (Manual - Future)
1. Edit story YAML metadata
2. Add `duplicateContent` section:
   ```yaml
   duplicateContent:
     - story: "related-story-name"
       sections: ["Chapter 1"]
       note: "Optional explanation"
   ```
3. Rebuild EPUB to regenerate appendix

## Example Output

### Date-Ordered TOC
```markdown
# Stories by Publication Date

| Date       | Title                  | Author         |
|------------|------------------------|----------------|
| 2020-01-15 | First Story           | John Doe       |
| 2020-03-22 | Second Story          | Jane Smith     |
| 2020-05-10 | Third Story           | John Doe       |
```

### Illustrated Stories
```markdown
# Illustrated Stories

- **First Story** by John Doe (5 illustrations)
- **Third Story** by Jane Smith (2 illustrations)
```

### Duplicate Content
```markdown
# Shared Content Reference

**First Story** and **Second Story**
- Shared sections: Chapter 1, Chapter 3
- Note: These stories were originally part of a series...

**Third Story** and **Fourth Story**
- Shared sections: Epilogue
- Note: The epilogue was added to both stories...
```

## Testing Considerations

- Test with volumes containing:
  - Stories with various publication dates
  - Stories with and without illustrations
  - Stories with duplicate content markers
  - Empty appendices (no stories match criteria)
- Test configuration options (enable/disable each appendix)
- Test custom titles
- Test appendix placement (before/after)

## See Also

- User will provide DAYDREAM_ADDENDUM.md with full specifications
- Current doc is preliminary based on user's initial description
