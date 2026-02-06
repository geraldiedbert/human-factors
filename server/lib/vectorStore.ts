import type { TextChunk, VectorEntry, SearchResult } from "../types.js";

/**
 * Compute cosine similarity between two vectors.
 */
const cosineSimilarity = (
  a: ReadonlyArray<number>,
  b: ReadonlyArray<number>
): number => {
  if (a.length !== b.length) {
    throw new Error(`Vector dimension mismatch: ${a.length} vs ${b.length}`);
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const ai = a[i] ?? 0;
    const bi = b[i] ?? 0;
    dotProduct += ai * bi;
    normA += ai * ai;
    normB += bi * bi;
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  return denominator === 0 ? 0 : dotProduct / denominator;
};

/**
 * Maximal Marginal Relevance (MMR) selection.
 * Balances relevance to the query with diversity among selected results.
 *
 * @param queryEmbedding - The query embedding vector
 * @param candidates - Candidate entries with their similarity scores
 * @param k - Number of results to return
 * @param lambda - Balance parameter (1.0 = pure relevance, 0.0 = pure diversity)
 */
const mmrSelect = (
  queryEmbedding: ReadonlyArray<number>,
  candidates: ReadonlyArray<{ entry: VectorEntry; score: number }>,
  k: number,
  lambda: number = 0.7
): ReadonlyArray<SearchResult> => {
  if (candidates.length === 0) return [];
  if (candidates.length <= k) {
    return candidates.map((c) => ({
      chunk: c.entry.chunk,
      score: c.score,
    }));
  }

  const selected: Array<{ entry: VectorEntry; score: number }> = [];
  const remaining = [...candidates];

  for (let i = 0; i < k && remaining.length > 0; i++) {
    let bestIndex = -1;
    let bestMmrScore = -Infinity;

    for (let j = 0; j < remaining.length; j++) {
      const candidate = remaining[j];
      if (!candidate) continue;

      // Relevance to query
      const relevance = candidate.score;

      // Maximum similarity to already selected items (diversity penalty)
      const maxSimilarityToSelected = selected.length === 0
        ? 0
        : Math.max(
            ...selected.map((s) =>
              cosineSimilarity(candidate.entry.embedding, s.entry.embedding)
            )
          );

      // MMR score: balance relevance and diversity
      const mmrScore = lambda * relevance - (1 - lambda) * maxSimilarityToSelected;

      if (mmrScore > bestMmrScore) {
        bestMmrScore = mmrScore;
        bestIndex = j;
      }
    }

    if (bestIndex >= 0) {
      const chosen = remaining[bestIndex];
      if (chosen) {
        selected.push(chosen);
        remaining.splice(bestIndex, 1);
      }
    }
  }

  return selected.map((s) => ({
    chunk: s.entry.chunk,
    score: s.score,
  }));
};

/**
 * In-memory vector store with cosine similarity search and MMR.
 */
export class VectorStore {
  private readonly entries: Map<string, VectorEntry[]> = new Map();

  /**
   * Add vector entries for a specific document.
   */
  addEntries(documentId: string, entries: ReadonlyArray<VectorEntry>): void {
    const existing = this.entries.get(documentId) ?? [];
    this.entries.set(documentId, [...existing, ...entries]);
  }

  /**
   * Remove all entries for a specific document.
   */
  removeDocument(documentId: string): void {
    this.entries.delete(documentId);
  }

  /**
   * Get the count of entries for a document.
   */
  getDocumentChunkCount(documentId: string): number {
    return this.entries.get(documentId)?.length ?? 0;
  }

  /**
   * Check if a document has been indexed.
   */
  hasDocument(documentId: string): boolean {
    return this.entries.has(documentId);
  }

  /**
   * Get all indexed document IDs.
   */
  getDocumentIds(): ReadonlyArray<string> {
    return [...this.entries.keys()];
  }

  /**
   * Search for similar chunks using cosine similarity + MMR.
   *
   * @param queryEmbedding - The query vector
   * @param documentId - Scope search to a specific document
   * @param topK - Number of results to return (3-5 as per spec)
   * @param candidateMultiplier - Fetch this many more candidates for MMR re-ranking
   */
  search(
    queryEmbedding: ReadonlyArray<number>,
    documentId: string,
    topK: number = 4,
    candidateMultiplier: number = 3
  ): ReadonlyArray<SearchResult> {
    const docEntries = this.entries.get(documentId);
    if (!docEntries || docEntries.length === 0) {
      return [];
    }

    // Score all entries
    const scored = docEntries.map((entry) => ({
      entry,
      score: cosineSimilarity(queryEmbedding, entry.embedding),
    }));

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    // Take top candidates for MMR re-ranking
    const candidateCount = Math.min(topK * candidateMultiplier, scored.length);
    const candidates = scored.slice(0, candidateCount);

    // Apply MMR for diverse selection
    return mmrSelect(queryEmbedding, candidates, topK);
  }

  /**
   * Simple search without MMR (pure cosine similarity).
   */
  searchSimple(
    queryEmbedding: ReadonlyArray<number>,
    documentId: string,
    topK: number = 4
  ): ReadonlyArray<SearchResult> {
    const docEntries = this.entries.get(documentId);
    if (!docEntries || docEntries.length === 0) {
      return [];
    }

    const scored = docEntries
      .map((entry) => ({
        chunk: entry.chunk,
        score: cosineSimilarity(queryEmbedding, entry.embedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return scored;
  }
}

/** Singleton vector store instance */
export const vectorStore = new VectorStore();
