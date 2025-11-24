# Parser Integration Tests

This directory contains integration tests that make real network requests to story sites.

## Important Notes

- **These tests are brittle** - They depend on external sites being available and having consistent structure
- **Not run by default** - These tests are separate from unit tests and must be run explicitly
- **May fail over time** - Sites change their HTML structure, URLs may become unavailable
- **Network required** - These tests will fail without internet connectivity

## Running Integration Tests

```bash
# Run all integration tests
deno test --allow-net src/parsers/__integration__/*_integration_test.ts

# Run specific parser integration tests
deno test --allow-net src/parsers/__integration__/mcstories_integration_test.ts
```

## Purpose

These tests verify that:
1. Our parsers can handle real HTML/API responses from actual sites
2. Metadata extraction works with live data
3. Content downloading produces valid markdown
4. The parsers gracefully handle edge cases found in production

## Maintenance

When these tests fail:
1. Check if the site is still online
2. Verify the URL is still valid
3. Inspect the HTML structure for changes
4. Update the parser code if needed
5. Update the test expectations if the site structure has changed
