/**
 * Pattern loading utilities
 *
 * Loads global and domain-specific regex patterns from config files.
 *
 * @module
 */

import { dirname, fromFileUrl, join } from "@std/path";

/**
 * Pattern file structure (from old_project)
 */
interface PatternFile {
  patterns: string[];
  spokenVerbs?: string[];
  other_patterns_do_not_commit_like_this?: string[];
}

/**
 * Template patterns for dialog attribution
 *
 * These patterns use %%SPOKEN_VERBS%% placeholder which gets replaced
 * with the actual list of spoken verbs from global.json
 */
const SPOKEN_VERB_TEMPLATES = [
  // "foo." she said → "foo," she said
  // "foo..." she said → "foo...," she said
  's/(\\.{3,}|[a-z])\\.?" [Ss]he (%%SPOKEN_VERBS%%)/$1," she $2/g',
  // "foo." he said → "foo," he said
  's/(\\.{3,}|[a-z])\\.?" [Hh]e (%%SPOKEN_VERBS%%)/$1," he $2/g',
  // "foo." I said → "foo," I said
  's/(\\.{3,}|[a-z])\\.?" I (%%SPOKEN_VERBS%%)/$1," I $2/g',
  // "foo." John said → "foo," John said
  's/(\\.{3,}|[a-z])\\.?" ([A-Z][a-z]{1,}) (%%SPOKEN_VERBS%%)/$1," $2 $3/g',
  // "foo." said John → "foo," said John
  's/(\\.{3,}|[a-z])\\.?" (%%SPOKEN_VERBS%%) ([A-Z][a-z]{1,})/$1," $2 $3/g',
  // Don't add comma after ! or ? - "foo!" she said (correct)
  's/([!?]),?\\.?" [Ss]he (%%SPOKEN_VERBS%%)/$1" she $2/g',
  's/([!?]),?\\.?" [Hh]e (%%SPOKEN_VERBS%%)/$1" he $2/g',
];

/**
 * Get the config/patterns directory path
 */
function getPatternsDir(): string {
  const importMetaUrl = import.meta.url;
  const currentDir = dirname(fromFileUrl(importMetaUrl));
  // Go up from src/utils to project root, then to config/patterns
  return join(currentDir, "..", "..", "config", "patterns");
}

/**
 * Load patterns from a JSON file
 *
 * @param filename - Pattern file name (e.g., "global.json", "mcstories.json")
 * @returns Array of pattern strings, or empty array if file doesn't exist
 */
async function loadPatternFile(filename: string): Promise<string[]> {
  try {
    const patternsDir = getPatternsDir();
    const filePath = join(patternsDir, filename);
    const text = await Deno.readTextFile(filePath);
    const data: PatternFile = JSON.parse(text);

    let patterns = data.patterns || [];

    // Filter out commented patterns (those starting with "--")
    patterns = patterns.filter(p => !p.startsWith("--"));

    // If there's a list of spoken verbs, generate dialog attribution patterns
    if (data.spokenVerbs && data.spokenVerbs.length > 0) {
      const verbsRegex = data.spokenVerbs.join("|");
      const spokenPatterns = SPOKEN_VERB_TEMPLATES.map(template =>
        template.replace("%%SPOKEN_VERBS%%", verbsRegex)
      );
      // Append spoken patterns after the regular patterns
      patterns = patterns.concat(spokenPatterns);
    }

    return patterns;
  } catch (error) {
    // File doesn't exist or can't be read - return empty array
    if (error instanceof Deno.errors.NotFound) {
      return [];
    }
    throw error;
  }
}

/**
 * Load global patterns that apply to all stories
 *
 * @returns Array of global pattern strings
 */
export async function loadGlobalPatterns(): Promise<string[]> {
  return await loadPatternFile("global.json");
}

/**
 * Load domain-specific patterns based on parser name
 *
 * Maps parser names to pattern files:
 * - "mcstories" → "mcstories.json"
 * - "literotica" → "litstory.json" (litstory and litseries are identical)
 * - "literotica-story" → "litstory.json"
 * - "literotica-series" → "litseries.json"
 *
 * @param parserName - Name of the parser (e.g., "mcstories")
 * @returns Array of domain-specific pattern strings
 */
export async function loadDomainPatterns(parserName: string): Promise<string[]> {
  // Map parser names to pattern file names
  const patternFileMap: Record<string, string> = {
    "mcstories": "mcstories.json",
    "literotica": "litstory.json", // litstory.json and litseries.json are identical
    "literotica-story": "litstory.json",
    "literotica-series": "litseries.json",
  };

  const filename = patternFileMap[parserName];
  if (!filename) {
    return [];
  }

  return await loadPatternFile(filename);
}

/**
 * Load all patterns for a story in the correct order
 *
 * Order of application:
 * 1. Global patterns (apply to all stories)
 * 2. Domain-specific patterns (based on source parser)
 * 3. Story-specific patterns (from metadata)
 *
 * @param parserName - Name of the parser used for this story
 * @param storyPatterns - Story-specific patterns from metadata
 * @returns Combined array of all patterns to apply
 */
export async function loadAllPatterns(
  parserName: string | undefined,
  storyPatterns: string[] = [],
): Promise<string[]> {
  const globalPatterns = await loadGlobalPatterns();
  const domainPatterns = parserName ? await loadDomainPatterns(parserName) : [];

  return [
    ...globalPatterns,
    ...domainPatterns,
    ...storyPatterns,
  ];
}
