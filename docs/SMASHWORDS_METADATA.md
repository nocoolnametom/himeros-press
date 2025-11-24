# Smashwords Enhanced Metadata Extraction

## Overview

The Smashwords parser now extracts comprehensive metadata from the Smashwords API, including series information, cover images, and extended book details.

## Extracted Metadata Fields

### Basic Information
- **Title**: Book title
- **Author**: Primary author's display name (from contributors array)
- **Publication Date**: Converted from epoch milliseconds to YYYY-MM-DD format (UTC)
- **Short Description**: Synopsis with smart characters translated to ASCII
- **Long Description**: Full description with smart characters translated to ASCII

### Series Information
- **Series Name**: Extracted from API `series[0].name`
- **Series Number**: Extracted from API `series[0].number` and converted to integer
- Automatically populated when story is part of a series
- Can be overridden via CLI flags when adding story

### Cover Image
- **Cover Image URL**: Full CloudFront CDN URL
  - Format: `https://dwtr67e3ikfml.cloudfront.net/{cover.file}`
- **Width**: Image width in pixels
- **Height**: Image height in pixels
- **MIME Type**: Image format (e.g., `image/jpeg`, `image/png`)

### Additional Metadata
- **Word Count**: Total word count of the book
- **ISBN**: ISBN-13 if available
- **Language**: ISO language code (e.g., `eng` for English)
- **Tags**: Array of user-defined tags

## Example Extraction

### Test Case: "Free AirHead" by Kris P. Kreme

**URL**: `https://www.smashwords.com/books/view/1517986`

**Extracted Metadata**:
```yaml
url: https://www.smashwords.com/books/view/1517986
title: Free AirHead
author: Kris Kreme
publicationDate: 2024-02-05
series: Trance-tory Takeover
seriesNumber: 48
coverImage: https://dwtr67e3ikfml.cloudfront.net/bookCovers/35ad2ca61df90de9fef50eb287dc49ae680066e9
coverImageWidth: 1400
coverImageHeight: 2003
coverImageMimeType: image/jpeg
wordCount: 7070
isbn: 9798224409549
language: eng
tags: [mind control, sex with strangers, bimbo, kris p kreme, ...]
shortSummary: Jeremy is a guy pushed too far by his ridiculously high maintenance girlfriend...
longSummary: Jeremy and his girlfriend Jennifer are on the road trip from hell...
```

## API Response Structure

The Smashwords API returns rich metadata at:
```
https://www.smashwords.com/api/eagerviews/books/{bookId}/section-book-data
```

### Key Response Fields

```typescript
{
  book: {
    title: string;
    publication_date: number; // epoch milliseconds
    contributors: [{
      account: {
        display_name: string;
        username: string;
      };
      role: string;
    }];
    series: [{
      id: string;
      name: string;
      number: string; // converted to int
    }];
    cover: {
      file: string;
      mime_type: string;
      width: number;
      height: number;
    };
    word_count: number;
    isbn13: string;
    language: {
      iso_code: string;
    };
    tags: string[];
    short_description: string;
    long_description: string;
  }
}
```

## Smart Character Translation

The parser automatically translates Unicode/smart characters to ASCII equivalents:

- Smart quotes: `" "` → `"`
- Smart single quotes: `' '` → `'`
- Em dash: `—` → `-`
- En dash: `–` → `-`
- Ellipsis: `…` → `...`
- Non-breaking space: ` ` → ` `

## Usage with CLI

### Auto-detect Series
When adding a Smashwords book, series information is automatically extracted:

```bash
himeros-press add https://www.smashwords.com/books/view/1517986
# Automatically extracts:
# - Series: "Trance-tory Takeover"
# - Series Number: 48
```

### Override Series
You can override the detected series:

```bash
himeros-press add --series "custom_name" --number 1 \
  https://www.smashwords.com/books/view/1517986
```

### No Series
If no series flag is provided and API doesn't have series data, the story is added without series information.

## Content Download

**Important**: Smashwords parser does NOT download story content. The API doesn't provide full book text.

To add content:
1. Manually download EPUB from Smashwords
2. Extract content: `pandoc book.epub -t markdown -o book.md`
3. Place markdown file in appropriate author directory
4. Metadata will be fetched automatically from API

## Test Coverage

### Unit Tests (16 passing)
- URL validation
- Title extraction
- Author extraction (from contributors)
- Date parsing and timezone handling
- Series extraction
- Cover image extraction
- Additional metadata (word count, ISBN, language)
- Smart character translation
- Error handling

### Integration Test
- Real API call to book #1517986
- Verifies all metadata fields
- Tests against live Smashwords API

Run tests:
```bash
# Unit tests
deno task test src/parsers/smashwords_test.ts

# Integration test
deno task test:integration:smashwords
```

## Implementation Details

### File: `src/parsers/smashwords.ts`

**Interface**: `SmashwordsAPIResponse`
- Complete TypeScript interface matching actual API structure
- Includes all optional fields
- Type-safe metadata extraction

**Functions**:
- `translateSmartCharacters(text)`: Unicode → ASCII conversion
- `parseSmashwordsDate(epochMs)`: UTC-aware date conversion
- `fetchMetadata(url)`: Comprehensive metadata extraction
- `downloadStory(url)`: Throws error (not supported)

## Benefits

1. **Automatic Series Detection**: No need to manually specify series for Smashwords books
2. **Cover Image Access**: Direct CDN URLs for cover images
3. **Rich Metadata**: ISBN, word count, language code for better organization
4. **Consistent Dates**: UTC-based date handling prevents timezone issues
5. **Clean Text**: Smart character translation ensures compatibility
6. **Type Safety**: Full TypeScript interfaces for API responses

## Future Enhancements

Potential improvements:
- [ ] Multiple series support (currently uses first series only)
- [ ] Category/genre extraction from API
- [ ] Price information tracking
- [ ] Adult/erotica flags for filtering
- [ ] Multi-author support (currently uses primary author)
