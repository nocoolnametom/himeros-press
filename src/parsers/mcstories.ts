/**
 * MCStories parser
 *
 * Downloads stories from MCStories.com (MC = Mind Control fiction site).
 *
 * @module
 */

import type { StoryParser } from "../types/parser.ts";
import type { StoryMetadata } from "../types/config.ts";
import { DOMParser, type Element } from "deno-dom";
import TurndownService from "turndown";

/**
 * URL pattern for MCStories
 */
const MCSTORIES_PATTERN = /^(?:https?:\/\/)?(www\.)?mcstories\.com\//i;

/**
 * Parse date from MCStories format
 *
 * MCStories uses formats like "08 July 2023", "Added 08 July 2023", or "Added: 08 July 2023"
 *
 * @param dateText - Date text from page
 * @returns Date in YYYY-MM-DD format
 */
function parseMCStoriesDate(dateText: string): string | undefined {
  // Remove "Added:" or "Updated:" prefix (with or without colon)
  const cleaned = dateText.replace(/^(Added|Updated):?\s*/i, "").trim();

  // Match "DD Month YYYY" format
  const match = cleaned.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (!match) {
    return undefined;
  }

  const [, day, monthName, year] = match;

  const monthMap: { [key: string]: string } = {
    January: "01",
    February: "02",
    March: "03",
    April: "04",
    May: "05",
    June: "06",
    July: "07",
    August: "08",
    September: "09",
    October: "10",
    November: "11",
    December: "12",
  };

  const month = monthMap[monthName];
  if (!month) {
    return undefined;
  }

  return `${year}-${month}-${day.padStart(2, "0")}`;
}

/**
 * MCStories parser
 *
 * Handles stories from MCStories.com.
 * Extracts metadata including date, summary, and tags.
 */
export const MCStoriesParser: StoryParser = {
  name: "mcstories",
  domains: ["mcstories.com", "www.mcstories.com"],

  canHandle(url: string): boolean {
    return MCSTORIES_PATTERN.test(url);
  },

  async fetchMetadata(url: string): Promise<StoryMetadata> {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      if (!doc) {
        throw new Error("Failed to parse HTML");
      }

      // Extract title
      const titleEl = doc.querySelector("#mcstories > h3.title");
      const title = titleEl?.textContent?.trim() || "";

      // Extract author (from byline, extracting just the author name)
      const authorEl = doc.querySelector("#mcstories > h3.byline > a");
      const author = authorEl?.textContent?.trim() || "";

      // Extract date from dateline (can be "Added DD Month YYYY" or "Updated DD Month YYYY")
      let publicationDate: string | undefined;
      const datelineEl = doc.querySelector("#mcstories > h3.dateline");
      if (datelineEl) {
        const dateText = datelineEl.textContent?.trim() || "";
        publicationDate = parseMCStoriesDate(dateText);
      }

      // Extract summary
      const summaryEl = doc.querySelector("#mcstories > section.synopsis > p");
      const shortSummary = summaryEl?.textContent?.trim();

      // Extract tags
      const tags: string[] = [];
      const tagEls = doc.querySelectorAll("#mcstories > .storyCodes > a");
      for (const tagEl of tagEls) {
        const tag = tagEl.textContent?.trim();
        if (tag) {
          tags.push(tag);
        }
      }

      return {
        url,
        addedAt: new Date().toISOString().split("T")[0],
        publicationDate,
        title,
        author,
        shortSummary,
        tags,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to fetch MCStories metadata: ${message}`);
    }
  },

  async downloadStory(url: string, indexMetadata?: { title?: string; author?: string }): Promise<string> {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      if (!doc) {
        throw new Error("Failed to parse HTML");
      }

      // Extract story content (sections, but not the synopsis)
      let contentSections = doc.querySelectorAll("#mcstories > section:not(.synopsis)");

      // If no content sections found, check if this is the older format with direct <p> tags
      // or if this is an index page that needs to follow a link
      if (contentSections.length === 0) {
        // Check if there are <p> tags directly inside #mcstories (older format)
        const directParagraphs = doc.querySelectorAll("#mcstories > p");
        if (directParagraphs.length > 0) {
          // Older format: wrap the entire #mcstories content in a virtual section
          const mcstoriesEl = doc.querySelector("#mcstories");
          if (mcstoriesEl) {
            // Remove title and byline headers (they're added separately)
            const titleEl = mcstoriesEl.querySelector("h3.title");
            const bylineEl = mcstoriesEl.querySelector("h3.byline");
            const datelineEl = mcstoriesEl.querySelector("h3.dateline");
            if (titleEl) titleEl.remove();
            if (bylineEl) bylineEl.remove();
            if (datelineEl) datelineEl.remove();

            // Create a NodeList-like array with the mcstories element itself
            contentSections = [mcstoriesEl] as any;
          }
        }
      }

      // If still no content found, this might be an index page
      // Look for links to the actual story
      if (contentSections.length === 0) {
        // Extract metadata from index page before following link
        const titleEl = doc.querySelector("#mcstories > h3.title");
        const title = titleEl?.textContent?.trim() || "";

        const authorEl = doc.querySelector("#mcstories > h3.byline > a");
        const author = authorEl?.textContent?.trim() || "";

        // Look for story links in the index page
        // Filter out author pages and prefer actual story files (not index.html)
        const allLinks = doc.querySelectorAll("#mcstories a[href$='.html']");

        // Filter links: prefer links in the same directory, exclude special pages
        const storyLinks = Array.from(allLinks).filter(link => {
          const href = link.getAttribute("href") || "";
          // Exclude author links
          if (href.includes("/Authors/") || href.includes("../Authors/")) {
            return false;
          }
          // Exclude tag links
          if (href.includes("/Tags/") || href.includes("../Tags/")) {
            return false;
          }
          // Exclude index.html links (we're already on an index page)
          if (href.endsWith("/index.html")) {
            return false;
          }
          // Prefer links that are in the same directory (no ../ or absolute path)
          if (!href.startsWith("../") && !href.startsWith("/") && !href.startsWith("http")) {
            return true;
          }
          return false;
        });

        if (storyLinks.length === 0) {
          throw new Error("Story content not found (no content sections or story links after filtering)");
        }

        // Get the first story link (for single stories or first chapter of multi-chapter)
        const firstLink = storyLinks[0] as Element;
        let storyUrl = firstLink.getAttribute("href");

        if (!storyUrl) {
          throw new Error("Found story link but no href attribute");
        }

        // Make the URL absolute if it's relative
        if (!storyUrl.startsWith("http")) {
          const baseUrl = new URL(url);
          if (storyUrl.startsWith("/")) {
            storyUrl = `${baseUrl.origin}${storyUrl}`;
          } else {
            // Relative to current directory
            const pathParts = baseUrl.pathname.split("/");
            pathParts.pop(); // Remove current file
            storyUrl = `${baseUrl.origin}${pathParts.join("/")}/${storyUrl}`;
          }
        }

        // Recursively download from the actual story page, passing metadata
        return await MCStoriesParser.downloadStory(storyUrl, { title, author });
      }

      // Convert HTML to markdown
      const turndown = new TurndownService({
        headingStyle: "atx",
        codeBlockStyle: "fenced",
        emDelimiter: "*", // Use asterisks for emphasis (not underscores)
      });

      // Combine all content sections
      let combinedHtml = "";
      for (const section of contentSections) {
        // Remove unwanted elements before conversion
        const unwanted = section.querySelectorAll(
          "script, style, .ad, .advertisement, .nav, .navigation"
        );
        for (const el of unwanted) {
          el.remove();
        }
        combinedHtml += section.innerHTML;
      }

      let markdown = turndown.turndown(combinedHtml);

      // Fix literal \n escape sequences (turndown sometimes outputs these)
      markdown = markdown.replace(/\\n/g, "\n");

      // Normalize typography to match plain ASCII
      // Convert smart quotes to straight quotes using Unicode escape sequences
      markdown = markdown.replace(/\u201C/g, '"'); // Left double quote
      markdown = markdown.replace(/\u201D/g, '"'); // Right double quote
      markdown = markdown.replace(/\u2018/g, "'"); // Left single quote
      markdown = markdown.replace(/\u2019/g, "'"); // Right single quote (also apostrophe)
      // Convert em dash to three hyphens (traditional plain-text style)
      markdown = markdown.replace(/\u2014/g, "---"); // Em dash
      // Convert en dash to single hyphen
      markdown = markdown.replace(/\u2013/g, "-"); // En dash
      // Convert ellipsis character to three dots
      markdown = markdown.replace(/\u2026/g, "...");
      // Convert escaped asterisk section breaks to plain asterisks
      markdown = markdown.replace(/\\\* \\\* \\\*/g, "************");

      // Prepend title and author byline
      // Use metadata from index page if available, otherwise extract from current page
      let title = indexMetadata?.title || "";
      let author = indexMetadata?.author || "";

      // If not provided via indexMetadata, try to extract from current page
      if (!title) {
        const titleEl = doc.querySelector("#mcstories > h3.title");
        title = titleEl?.textContent?.trim() || "";
      }

      if (!author) {
        const authorEl = doc.querySelector("#mcstories > h3.byline > a");
        author = authorEl?.textContent?.trim() || "";
      }

      if (title) {
        // Start with blank line, then title and byline
        // Note: Domain-specific patterns will add ", from mcstories.com"
        let header = `\n# ${title}\n\n`;
        if (author) {
          header += `_by ${author}_\n\n`;
        }
        markdown = header + markdown;
      }

      // Ensure file ends with exactly one newline
      if (!markdown.endsWith("\n")) {
        markdown += "\n";
      }

      return markdown;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to download MCStories story: ${message}`);
    }
  },
};
