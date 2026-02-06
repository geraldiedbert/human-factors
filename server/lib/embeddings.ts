import OpenAI from "openai";

/** Lazy-initialized OpenAI client */
let client: OpenAI | null = null;

const getClient = (): OpenAI => {
  if (client === null) {
    const apiKey = process.env["OPENAI_API_KEY"];
    if (!apiKey) {
      throw new Error(
        "OPENAI_API_KEY environment variable is required. " +
        "Set it in your environment or .env file."
      );
    }
    client = new OpenAI({ apiKey });
  }
  return client;
};

/** The embedding model to use */
const EMBEDDING_MODEL = "text-embedding-3-small";

/** Dimension of the embedding vectors */
export const EMBEDDING_DIMENSION = 1536;

/**
 * Generate an embedding vector for a single text string.
 */
export const embedText = async (text: string): Promise<ReadonlyArray<number>> => {
  try {
    const response = await getClient().embeddings.create({
      model: EMBEDDING_MODEL,
      input: text.replace(/\n/g, " ").trim(),
    });

    const embedding = response.data[0]?.embedding;
    if (!embedding) {
      throw new Error("No embedding returned from OpenAI");
    }

    return embedding;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown embedding error";
    throw new Error(`Embedding generation failed: ${message}`);
  }
};

/**
 * Generate embeddings for multiple texts in a single batch request.
 * OpenAI supports batching up to 2048 inputs per request.
 */
export const embedBatch = async (
  texts: ReadonlyArray<string>
): Promise<ReadonlyArray<ReadonlyArray<number>>> => {
  if (texts.length === 0) return [];

  const BATCH_SIZE = 100; // Conservative batch size
  const allEmbeddings: Array<ReadonlyArray<number>> = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const sanitized = batch.map((t) => t.replace(/\n/g, " ").trim());

    try {
      const response = await getClient().embeddings.create({
        model: EMBEDDING_MODEL,
        input: [...sanitized],
      });

      // Sort by index to ensure order matches input
      const sorted = [...response.data].sort((a, b) => a.index - b.index);
      const embeddings = sorted.map((item) => item.embedding);
      allEmbeddings.push(...embeddings);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown batch embedding error";
      throw new Error(`Batch embedding failed at offset ${i}: ${message}`);
    }
  }

  return allEmbeddings;
};
