/**
 * Literotica parser
 *
 * Downloads stories from Literotica.com using litero-next library.
 *
 * @module
 */

import type { StoryParser } from "../types/parser.ts";
import type { StoryMetadata } from "../types/config.ts";
import * as logger from "../utils/logger.ts";

// Note: litero-next will be imported dynamically to handle missing dependency gracefully
// For now, we'll use a placeholder type
type LiteroNext = {
  downloadStoryAsMarkdown: (url: string, options?: {
    userAgent?: string;
    classic?: boolean;
    nopages?: boolean;
  }) => Promise<{
    content: string;
    metadata: { title: string; author: string; authorUrl: string };
  }>;
  fetchStoryMetadata: (url: string, options?: {
    userAgent?: string;
    classic?: boolean;
  }) => Promise<{
    title: string;
    author: string;
    authorUrl: string;
    url: string;
    publicationDate?: string;
    category?: string;
    shortSummary?: string;
    longSummary?: string;
    tags?: string[];
    seriesUrl?: string;
  }>;
  fetchSeriesMetadata: (seriesUrl: string, options?: {
    userAgent?: string;
  }) => Promise<{
    title: string;
    author: string;
    authorUrl: string;
    url: string;
    publicationDate?: string;
    category?: string;
    shortSummary?: string;
    longSummary?: string;
    tags?: string[];
    seriesUrl?: string;
  }>;
  // Series, Story, and StoryFormat classes
  Series: any;
  Story: any;
  StoryFormat: any;
};

/**
 * URL patterns for Literotica
 */
const STORY_PATTERN = /^(?:https?:\/\/)?(www\.|classic\.|german\.|spanish\.|french\.|dutch\.|italian\.|romanian\.|portuguese\.)?(?:i\.)?(literotica\.com)\/s(?:tories)?\/(?:showstory\.php\?(?:url|id)=)?([a-z0-9-]+)/i;
const SERIES_PATTERN = /^(?:https?:\/\/)?(www\.|classic\.)?(?:i\.)?(literotica\.com)\/series\/se\/([-a-zA-Z0-9]+)/i;

/**
 * Lazy-load litero-next library
 */
async function loadLiteroNext(): Promise<LiteroNext | null> {
  try {
    // Try to import litero-next
    // When published, use: import * as literoNext from "litero-next";
    // For now, this will fail gracefully
    const literoNext = await import("litero-next");
    return literoNext as unknown as LiteroNext;
  } catch (error) {
    logger.error("Failed to load litero-next. Install with: npm install litero-next");
    logger.debug(`Error: ${error}`);
    return null;
  }
}

/**
 * Literotica parser
 *
 * Handles both individual stories and series from Literotica.com.
 * Uses the litero-next library for downloading and parsing.
 */
export const LiteroticaParser: StoryParser = {
  name: "literotica",
  domains: [
    "literotica.com",
    "www.literotica.com",
    "classic.literotica.com",
    "german.literotica.com",
    "spanish.literotica.com",
    "french.literotica.com",
    "dutch.literotica.com",
    "italian.literotica.com",
    "romanian.literotica.com",
    "portuguese.literotica.com",
  ],

  canHandle(url: string): boolean {
    return STORY_PATTERN.test(url) || SERIES_PATTERN.test(url);
  },

  async fetchMetadata(url: string): Promise<StoryMetadata> {
    const literoNext = await loadLiteroNext();
    if (!literoNext) {
      throw new Error("litero-next library not available");
    }

    const isSeries = SERIES_PATTERN.test(url);
    const isClassic = url.includes("classic.literotica.com");

    try {
      let metadata;

      if (isSeries) {
        metadata = await literoNext.fetchSeriesMetadata(url);
      } else {
        metadata = await literoNext.fetchStoryMetadata(url, {
          classic: isClassic,
        });
      }

      // Convert to StoryMetadata format
      const storyMetadata: StoryMetadata = {
        url: metadata.url,
        addedAt: new Date().toISOString().split("T")[0], // YYYY-MM-DD
        publicationDate: metadata.publicationDate,
        title: metadata.title,
        author: metadata.author,
        shortSummary: metadata.shortSummary,
        longSummary: metadata.longSummary,
        category: metadata.category,
        tags: metadata.tags,
      };

      return storyMetadata;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to fetch Literotica metadata: ${message}`);
    }
  },

  async downloadStory(url: string): Promise<string> {
    const literoNext = await loadLiteroNext();
    if (!literoNext) {
      throw new Error("litero-next library not available");
    }

    const isSeries = SERIES_PATTERN.test(url);
    const isClassic = url.includes("classic.literotica.com");

    try {
      let content: string;
      let metadata: { title: string; author: string; authorUrl: string };

      if (isSeries) {
        // For series, we need to use the Series class directly
        // Import Series, Story, and StoryFormat from litero-next
        const { Series, Story, StoryFormat } = literoNext as any;

        // Create an initial story with the series URL
        const initialStory = new Story({
          url: url,
          format: StoryFormat.MD,
          classic: isClassic,
        });

        // Create and download the series
        const series = new Series(initialStory, url);
        await series.requestSeries();

        // Build the content with page indicators disabled
        content = series.buildContent(false);
        metadata = {
          title: series.title,
          author: series.author,
          authorUrl: series.authorUrl,
        };
      } else {
        // For single stories, use the convenience function
        const result = await literoNext.downloadStoryAsMarkdown(url, {
          classic: isClassic,
          nopages: true, // Don't include page numbers in output
        });
        content = result.content;
        metadata = result.metadata;
      }

      // Generate Pandoc-style heading ID from title
      // Convert title to lowercase, replace spaces with hyphens, keep periods and alphanumeric
      let headingId = "";
      if (metadata.title) {
        headingId = metadata.title
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9.-]/g, "");
      }

      // Prepend title and author byline (with Pandoc ID format)
      let markdown = content;
      if (metadata.title) {
        let header = "\n";
        if (headingId) {
          header += `# ${metadata.title} {#${headingId}}\n\n`;
        } else {
          header += `# ${metadata.title}\n\n`;
        }
        if (metadata.author) {
          header += `*by ${metadata.author}*\n\n`;
        }
        markdown = header + markdown;
      }

      // Ensure file ends with exactly two newlines (to match old format)
      if (markdown.endsWith("\n\n")) {
        // Already has two newlines
      } else if (markdown.endsWith("\n")) {
        markdown += "\n";
      } else {
        markdown += "\n\n";
      }

      return markdown;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to download Literotica story: ${message}`);
    }
  },
};
