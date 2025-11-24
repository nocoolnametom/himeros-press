/**
 * Smashwords parser
 *
 * Downloads free books from Smashwords.com using their API.
 *
 * Note: Only works for books marked as free/sample. Full paid books cannot be downloaded.
 *
 * @module
 */

import type { StoryParser } from "../types/parser.ts";
import type { StoryMetadata } from "../types/config.ts";

/**
 * URL pattern for Smashwords
 */
const SMASHWORDS_PATTERN = /^(?:https?:\/\/)?(www\.)?smashwords\.com\/books\/view\/(\d+)/i;

/**
 * Smashwords API response structure
 */
interface SmashwordsAPIResponse {
  book: {
    id: string | number;
    title: string;
    short_description: string;
    long_description: string;
    publication_date: number; // epoch milliseconds
    tags: string[];
    word_count?: number;
    isbn13?: string;
    language?: {
      id: string;
      name: string;
      iso_code: string;
    };
    series?: Array<{
      id: string;
      name: string;
      number: string;
    }>;
    cover?: {
      id: string;
      file: string;
      mime_type: string;
      width: number;
      height: number;
    };
    cover_url?: string;
    contributors?: Array<{
      account: {
        id: string;
        username: string;
        display_name: string;
        name?: {
          given_name: string;
          surname: string;
        };
      };
      role: string;
      ord: number;
    }>;
    categories?: Array<{
      id: string;
      name: string;
      parents?: Array<{ id: string; name: string }>;
    }>;
    price?: {
      type: string;
      prices: Array<{
        amount: string;
        currency: string;
        amount_int: number;
      }>;
    };
    adult?: boolean;
    erotica?: boolean;
  };
}

/**
 * Translate smart/Unicode characters to ASCII equivalents
 *
 * Converts fancy quotes, dashes, and other Unicode characters to
 * simple ASCII equivalents for better compatibility.
 *
 * @param text - Text to translate
 * @returns Translated text
 */
function translateSmartCharacters(text: string): string {
  return text
    // Smart quotes
    .replace(/[\u201C\u201D]/g, '"') // " "
    .replace(/[\u2018\u2019]/g, "'") // ' '
    .replace(/\u00AB/g, "<<") // «
    .replace(/\u00BB/g, ">>") // »
    // Dashes
    .replace(/[\u2013\u2014\u2015]/g, "-") // – — ―
    .replace(/\u2026/g, "...") // …
    // Spaces
    .replace(/\u00A0/g, " ") // non-breaking space
    .replace(/\u202F/g, " ") // narrow no-break space
    // Prime marks
    .replace(/\u2032/g, "'") // ′
    .replace(/\u2033/g, '"') // ″
    // Fractions
    .replace(/\u00BC/g, "1/4") // ¼
    .replace(/\u00BD/g, "1/2") // ½
    .replace(/\u00BE/g, "3/4"); // ¾
}

/**
 * Parse Smashwords date from epoch milliseconds
 *
 * @param epochMs - Epoch time in milliseconds
 * @returns Date in YYYY-MM-DD format (UTC)
 */
function parseSmashwordsDate(epochMs: number): string {
  const date = new Date(epochMs);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Smashwords parser
 *
 * Handles free/sample books from Smashwords.com.
 * Uses Smashwords' internal API for metadata.
 *
 * Note: This parser cannot download the actual book content (which requires purchase).
 * It only fetches metadata. Use Smashwords' official download for the EPUB file,
 * then extract content using separate tools.
 */
export const SmashwordsParser: StoryParser = {
  name: "smashwords",
  domains: ["smashwords.com", "www.smashwords.com"],

  canHandle(url: string): boolean {
    return SMASHWORDS_PATTERN.test(url);
  },

  async fetchMetadata(url: string): Promise<StoryMetadata> {
    // Extract book ID from URL
    const match = url.match(SMASHWORDS_PATTERN);
    if (!match) {
      throw new Error("Invalid Smashwords URL");
    }

    const bookId = match[2];

    try {
      // Fetch from Smashwords API
      const apiUrl = `https://www.smashwords.com/api/eagerviews/books/${bookId}/section-book-data`;
      const response = await fetch(apiUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; HimerosPress/1.0)",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data: SmashwordsAPIResponse = await response.json();
      const book = data.book;

      // Translate smart characters in descriptions
      const shortSummary = book.short_description
        ? translateSmartCharacters(book.short_description)
        : undefined;
      const longSummary = book.long_description
        ? translateSmartCharacters(book.long_description)
        : undefined;

      // Parse publication date
      const publicationDate = book.publication_date
        ? parseSmashwordsDate(book.publication_date)
        : undefined;

      // Extract author from contributors (primary author is first)
      const author = book.contributors && book.contributors.length > 0
        ? book.contributors[0].account.display_name
        : undefined;

      // Extract series information (use first series if multiple)
      const series = book.series && book.series.length > 0
        ? book.series[0].name
        : undefined;
      const seriesNumber = book.series && book.series.length > 0
        ? parseInt(book.series[0].number, 10)
        : undefined;

      // Extract cover image information
      const coverImage = book.cover
        ? `https://dwtr67e3ikfml.cloudfront.net/${book.cover.file}`
        : undefined;
      const coverImageWidth = book.cover?.width;
      const coverImageHeight = book.cover?.height;
      const coverImageMimeType = book.cover?.mime_type;

      // Extract additional metadata
      const wordCount = book.word_count;
      const isbn = book.isbn13;
      const language = book.language?.iso_code;

      return {
        url,
        addedAt: new Date().toISOString().split("T")[0],
        publicationDate,
        title: book.title,
        author,
        shortSummary,
        longSummary,
        tags: book.tags || [],
        series,
        seriesNumber,
        coverImage,
        coverImageWidth,
        coverImageHeight,
        coverImageMimeType,
        wordCount,
        isbn,
        language,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to fetch Smashwords metadata: ${message}`);
    }
  },

  async downloadStory(_url: string): Promise<string> {
    // Smashwords doesn't provide direct content download via API
    // Users must manually download the EPUB from Smashwords
    throw new Error(
      "Smashwords content download not supported. " +
        "Please download the EPUB manually from Smashwords and extract content using: " +
        "pandoc book.epub -t markdown -o book.md"
    );
  },
};
