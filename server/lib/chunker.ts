import { v4 as uuidv4 } from "uuid";
import type { TextChunk, ChunkerConfig, PageContent } from "../types.js";

/** Default separators for recursive character text splitting */
const DEFAULT_SEPARATORS: ReadonlyArray<string> = [
  "\n\n",  // Paragraph breaks
  "\n",    // Line breaks
  ". ",    // Sentence boundaries
  "? ",    // Question boundaries
  "! ",    // Exclamation boundaries
  "; ",    // Semicolon boundaries
  ", ",    // Comma boundaries
  " ",     // Word boundaries
  "",      // Character-level (last resort)
];

/** Default chunker configuration per spec */
const DEFAULT_CONFIG: ChunkerConfig = {
  chunkSize: 1000,
  chunkOverlap: 200,
  separators: DEFAULT_SEPARATORS,
};

/**
 * Split text using a recursive character text splitting strategy.
 * Tries each separator in order, recursively splitting on finer
 * boundaries until chunks are within the size limit.
 */
const splitTextRecursive = (
  text: string,
  separators: ReadonlyArray<string>,
  chunkSize: number
): ReadonlyArray<string> => {
  if (text.length <= chunkSize) {
    return text.trim().length > 0 ? [text.trim()] : [];
  }

  // Find the first applicable separator
  const separator = separators.find((sep) =>
    sep === "" ? true : text.includes(sep)
  );

  if (separator === undefined) {
    // Should never happen since "" is always in the list
    return [text.slice(0, chunkSize)];
  }

  const remainingSeparators = separators.slice(separators.indexOf(separator) + 1);
  const parts = separator === "" ? [...text] : text.split(separator);

  const result: string[] = [];
  let currentChunk = "";

  for (const part of parts) {
    const candidate = currentChunk.length === 0
      ? part
      : currentChunk + separator + part;

    if (candidate.length <= chunkSize) {
      currentChunk = candidate;
    } else {
      // Flush the current chunk if it has content
      if (currentChunk.trim().length > 0) {
        result.push(currentChunk.trim());
      }

      // If the part itself is too large, recurse with finer separators
      if (part.length > chunkSize && remainingSeparators.length > 0) {
        const subChunks = splitTextRecursive(part, remainingSeparators, chunkSize);
        result.push(...subChunks);
        currentChunk = "";
      } else {
        currentChunk = part;
      }
    }
  }

  // Don't forget the last chunk
  if (currentChunk.trim().length > 0) {
    result.push(currentChunk.trim());
  }

  return result;
};

/**
 * Apply overlap between chunks by prepending the tail of the previous chunk.
 */
const applyOverlap = (
  chunks: ReadonlyArray<string>,
  overlap: number
): ReadonlyArray<string> => {
  if (overlap <= 0 || chunks.length <= 1) {
    return chunks;
  }

  return chunks.map((chunk, index) => {
    if (index === 0) return chunk;

    const previousChunk = chunks[index - 1];
    if (previousChunk === undefined) return chunk;

    const overlapText = previousChunk.slice(-overlap);
    // Find a clean boundary (space) in the overlap text
    const spaceIndex = overlapText.indexOf(" ");
    const cleanOverlap = spaceIndex >= 0 ? overlapText.slice(spaceIndex + 1) : overlapText;

    return cleanOverlap + " " + chunk;
  });
};

/**
 * RecursiveCharacterTextSplitter: Chunk pages of PDF text into
 * manageable pieces with overlap for context preservation.
 */
export const chunkPages = (
  pages: ReadonlyArray<PageContent>,
  documentId: string,
  documentName: string,
  config: ChunkerConfig = DEFAULT_CONFIG
): ReadonlyArray<TextChunk> => {
  const allChunks: TextChunk[] = [];
  let globalChunkIndex = 0;

  for (const page of pages) {
    if (page.text.trim().length === 0) continue;

    const rawChunks = splitTextRecursive(
      page.text,
      config.separators,
      config.chunkSize
    );

    const overlappedChunks = applyOverlap(rawChunks, config.chunkOverlap);

    for (const chunkText of overlappedChunks) {
      allChunks.push({
        id: uuidv4(),
        text: chunkText,
        metadata: {
          documentId,
          documentName,
          pageNumber: page.pageNumber,
          chunkIndex: globalChunkIndex,
        },
      });
      globalChunkIndex++;
    }
  }

  return allChunks;
};

/**
 * Convenience: chunk a single large text string (useful for full-document text).
 */
export const chunkText = (
  fullText: string,
  documentId: string,
  documentName: string,
  config: ChunkerConfig = DEFAULT_CONFIG
): ReadonlyArray<TextChunk> => {
  const page: PageContent = { pageNumber: 1, text: fullText };
  return chunkPages([page], documentId, documentName, config);
};
