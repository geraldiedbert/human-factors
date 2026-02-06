import type { ParsedPDF, PageContent } from "../types.js";

/**
 * Parse a PDF buffer and extract text content page by page.
 * Uses pdf-parse for robust text extraction.
 */
export const parsePDF = async (buffer: Buffer, filename: string): Promise<ParsedPDF> => {
  try {
    // pdf-parse is a CommonJS module, use dynamic import
    const pdfParse = (await import("pdf-parse")).default;

    const result = await pdfParse(buffer);

    // Split text by form feed characters (page breaks) or double newlines
    const rawPages = result.text.split(/\f/);
    const pages: PageContent[] = [];

    rawPages.forEach((text: string, index: number) => {
      const trimmed = text.trim();
      if (trimmed.length > 0) {
        pages.push({
          pageNumber: index + 1,
          text: trimmed,
        });
      }
    });

    // If no form feed splits found, treat entire text as one page
    if (pages.length === 0 && result.text.trim().length > 0) {
      pages.push({
        pageNumber: 1,
        text: result.text.trim(),
      });
    }

    return {
      text: result.text,
      pages,
      totalPages: result.numpages,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown PDF parsing error";
    throw new Error(`Failed to parse PDF "${filename}": ${message}`);
  }
};
