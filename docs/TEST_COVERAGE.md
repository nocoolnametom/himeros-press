# Parser Test Coverage

## Summary

**Total Unit Tests**: 52 passing ✅
**Total Integration Tests**: 6 tests

All parsers have comprehensive coverage for both metadata extraction and story content downloading.

## Unit Test Breakdown

### Literotica Parser (12 tests)
**URL Pattern Matching (8 tests)**:
- ✅ Regular story URLs (`/s/story-name`)
- ✅ Classic Literotica URLs (`classic.literotica.com`)
- ✅ International domains (german, spanish, french, etc.)
- ✅ Series URLs (`/series/se/12345`)
- ✅ Old showstory.php format
- ✅ Rejection of non-Literotica URLs
- ✅ Rejection of invalid Literotica URLs
- ✅ Parser name and domain list

**Content Download (4 tests)**:
- ✅ Single story download
- ✅ Multi-chapter series download
- ✅ Classic Literotica story download
- ✅ Error handling when litero-next unavailable

**Notes**:
- Tests handle both litero-next installed and not installed scenarios
- Verifies meaningful error messages
- Tests require `--allow-net --allow-read` permissions

### MCStories Parser (14 tests)
**URL Pattern Matching (2 tests)**:
- ✅ MCStories URL recognition
- ✅ Non-MCStories URL rejection

**Metadata Extraction (7 tests)**:
- ✅ Title extraction
- ✅ Author extraction
- ✅ Publication date parsing ("Added DD Month YYYY")
- ✅ Synopsis extraction
- ✅ Tags extraction
- ✅ addedAt date format
- ✅ URL preservation
- ✅ HTTP error handling

**Content Download (4 tests)**:
- ✅ Content extraction from HTML
- ✅ HTML to markdown conversion (em, strong, links)
- ✅ Error on missing content
- ✅ HTTP error handling

**Notes**:
- Uses mocked fetch for unit tests
- Real HTML structure fixture (`mcstories-real.html`)
- Comprehensive markdown conversion testing

### Smashwords Parser (16 tests)
**URL Pattern Matching (2 tests)**:
- ✅ Smashwords URL recognition
- ✅ Non-Smashwords URL rejection

**Metadata Extraction (13 tests)**:
- ✅ Title extraction
- ✅ Author extraction (from contributors array)
- ✅ Publication date conversion (epoch → YYYY-MM-DD, UTC)
- ✅ Smart character translation in short description
- ✅ Smart character translation in long description
- ✅ Tags extraction
- ✅ Series name extraction
- ✅ Series number extraction
- ✅ Cover image URL extraction
- ✅ Cover image dimensions (width, height)
- ✅ Cover image MIME type
- ✅ Word count extraction
- ✅ ISBN extraction
- ✅ Language code extraction
- ✅ addedAt date format
- ✅ URL preservation
- ✅ Invalid URL handling
- ✅ HTTP error handling

**Content Download (1 test)**:
- ✅ Throws "not supported" error with helpful message

**Notes**:
- Uses mocked API responses
- Real API structure fixture (`smashwords-api-response.json`)
- Comprehensive metadata extraction

### Registry (10 tests)
**Core Functionality**:
- ✅ Creates empty registry
- ✅ Registers parsers
- ✅ Prevents duplicate registration
- ✅ Finds parser by URL
- ✅ Returns null for unknown URL
- ✅ Gets parser by name
- ✅ Returns null for unknown name
- ✅ Lists all parsers
- ✅ Lists all domains
- ✅ Handles broken parsers (canHandle throws)

## Integration Test Breakdown

### Literotica Integration (3 tests)
**Test URLs**:
- Single story: `https://www.literotica.com/s/beach-interlude-6`
- Series: `https://www.literotica.com/series/se/231941687`

**Tests**:
- ✅ Fetch metadata from single story (Ashson, "Beach Interlude")
- ✅ Download content from single story
- ✅ Fetch metadata from series (clarkoverns, "My Wife Accidentally Cheats")

**Expected Data**:
- Author: Ashson / clarkoverns
- Titles verified
- Series info documented for future implementation

### MCStories Integration (2 tests)
**Test URL**: `https://mcstories.com/ClarasMindControllingTweets/index.html`

**Tests**:
- ✅ Fetch metadata from real site
- ✅ Download story content from real site

**Notes**:
- Multi-chapter story index page
- Verifies date, author, tags extraction
- Confirms markdown conversion

### Smashwords Integration (2 tests)
**Test URL**: `https://www.smashwords.com/books/view/1517986`

**Tests**:
- ✅ Fetch metadata from real API ("Free AirHead" by Kris Kreme)
- ✅ Verify downloadStory() throws not supported

**Expected Data**:
- Title: "Free AirHead"
- Author: "Kris Kreme"
- Series: "Trance-tory Takeover" #48
- Publication: 2024-02-05
- Cover: 1400×2003 JPEG
- Word count: 7,070
- ISBN: 9798224409549
- Language: eng

## Running Tests

### All Unit Tests
```bash
deno task test
# or
deno test --allow-read --allow-write --allow-env --allow-run
```

### Parser Unit Tests Only
```bash
deno test --allow-net --allow-read src/parsers/*_test.ts
```

### All Integration Tests
```bash
deno task test:integration
```

### Individual Parser Integration Tests
```bash
deno task test:integration:literotica
deno task test:integration:mcstories
deno task test:integration:smashwords
```

## Coverage by Feature

### ✅ Fully Tested Features

| Feature | Literotica | MCStories | Smashwords |
|---------|------------|-----------|------------|
| URL Pattern Matching | ✅ 8 tests | ✅ 2 tests | ✅ 2 tests |
| Metadata Extraction | Integration | ✅ 7 tests | ✅ 13 tests |
| Title | Integration | ✅ | ✅ |
| Author | Integration | ✅ | ✅ |
| Date Parsing | Integration | ✅ | ✅ |
| Tags | Integration | ✅ | ✅ |
| Series Name | Integration | - | ✅ |
| Series Number | Integration | - | ✅ |
| Cover Image | - | - | ✅ |
| Word Count | - | - | ✅ |
| ISBN | - | - | ✅ |
| Language | - | - | ✅ |
| Content Download | ✅ 4 tests | ✅ 4 tests | ✅ (throws) |
| Error Handling | ✅ | ✅ | ✅ |

### Content Download Coverage

| Parser | Single Stories | Series/Multi-Chapter | Error Cases |
|--------|----------------|---------------------|-------------|
| **Literotica** | ✅ Unit + Integration | ✅ Unit + Integration | ✅ Unit |
| **MCStories** | ✅ Unit + Integration | ✅ Integration | ✅ Unit |
| **Smashwords** | ✅ (throws error) | N/A | ✅ Unit |

### Test Types by Parser

```
Literotica:  12 unit tests + 3 integration tests = 15 total
MCStories:   14 unit tests + 2 integration tests = 16 total
Smashwords:  16 unit tests + 2 integration tests = 18 total
Registry:    10 unit tests                       = 10 total
─────────────────────────────────────────────────────────────
TOTAL:       52 unit tests + 7 integration tests = 59 tests
```

## Test Quality Notes

### Fixtures
- **Real HTML Structure**: MCStories fixture based on actual site HTML
- **Real API Structure**: Smashwords fixture matches actual API response
- **Sanitized Content**: Adult terms removed from fixtures

### Mocking Strategy
- **Unit tests**: Mock fetch/import for fast, deterministic tests
- **Integration tests**: Real network calls to verify actual behavior

### Error Testing
- All parsers test error conditions (HTTP errors, missing content)
- Literotica tests handle missing litero-next dependency
- Meaningful error messages verified

### Date Handling
- UTC timezone handling tested (Smashwords)
- Multiple date formats tested (MCStories: "DD Month YYYY")
- Epoch milliseconds conversion tested

### Smart Character Translation
- Unicode → ASCII translation tested (Smashwords)
- Ensures compatibility across systems

## Known Limitations

1. **Literotica unit tests** require litero-next to fully test content download
   - Tests gracefully handle missing dependency
   - Integration tests provide full coverage

2. **Integration tests are brittle**
   - Depend on external sites being available
   - URLs may become invalid over time
   - Should be run separately from unit tests

3. **Smashwords content download** not supported by API
   - By design, not a test limitation
   - Users must manually download EPUB files

## Test Maintenance

### When Tests Fail

**Unit tests failing**:
- Check if fixtures need updating
- Verify mock data matches actual API/HTML structure
- Run integration tests to see if real sites changed

**Integration tests failing**:
1. Verify site is online
2. Check if URL is still valid
3. Inspect HTML/API structure for changes
4. Update parsers if structure changed
5. Update integration test expectations

### Updating Tests

When parser functionality changes:
1. Update unit tests first
2. Update fixtures if needed
3. Run integration tests to verify real behavior
4. Update integration test expectations
5. Document changes in this file

## Continuous Integration

Tests can be run in CI with:
```bash
# Fast unit tests only (no network)
deno test --allow-read src/parsers/*_test.ts --filter "integration" --invert

# With integration tests (requires network)
deno task test:integration
```

Note: Integration tests should be optional in CI as they depend on external sites.
