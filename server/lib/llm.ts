import OpenAI from "openai";
import type { ChatMessage, SearchResult } from "../types.js";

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

/** The chat model to use */
const CHAT_MODEL = "gpt-4o-mini";

/** System prompt enforcing context-only answers */
const SYSTEM_PROMPT = `You are a helpful assistant that answers questions about a book the user has uploaded.

IMPORTANT RULES:
- Answer ONLY using the provided context from the book. Do not use any external knowledge.
- If the answer cannot be found in the provided context, clearly say: "I don't have enough information in the provided context to answer that question."
- When answering, reference the relevant parts of the context.
- Be concise but thorough. Use direct quotes from the text when appropriate.
- Format your responses with clear structure using markdown when helpful.`;

/**
 * Build the context message from search results.
 */
const buildContextMessage = (results: ReadonlyArray<SearchResult>): string => {
  if (results.length === 0) {
    return "No relevant context was found in the document.";
  }

  const contextParts = results.map((result, index) => {
    const { chunk, score } = result;
    return [
      `--- Context ${index + 1} (Page ${chunk.metadata.pageNumber}, Relevance: ${score.toFixed(3)}) ---`,
      chunk.text,
    ].join("\n");
  });

  return [
    "Here is the relevant context from the book:",
    "",
    ...contextParts,
    "",
    "---",
    "Use ONLY the above context to answer the user's question.",
  ].join("\n");
};

/**
 * Stream a chat completion response using SSE-compatible async generator.
 */
export async function* streamChatCompletion(
  userMessage: string,
  context: ReadonlyArray<SearchResult>,
  history: ReadonlyArray<ChatMessage>
): AsyncGenerator<string, void, unknown> {
  const contextMessage = buildContextMessage(context);

  // Build message array for OpenAI
  const messages: Array<OpenAI.Chat.ChatCompletionMessageParam> = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "system", content: contextMessage },
  ];

  // Add conversation history (last 10 messages for context window management)
  const recentHistory = history.slice(-10);
  for (const msg of recentHistory) {
    if (msg.role === "user" || msg.role === "assistant") {
      messages.push({ role: msg.role, content: msg.content });
    }
  }

  // Add the current user message
  messages.push({ role: "user", content: userMessage });

  try {
    const stream = await getClient().chat.completions.create({
      model: CHAT_MODEL,
      messages,
      stream: true,
      temperature: 0.3, // Lower temperature for more factual answers
      max_tokens: 2048,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown LLM error";
    throw new Error(`Chat completion failed: ${message}`);
  }
}

/**
 * Non-streaming chat completion (for simpler use cases).
 */
export const chatCompletion = async (
  userMessage: string,
  context: ReadonlyArray<SearchResult>,
  history: ReadonlyArray<ChatMessage>
): Promise<string> => {
  const chunks: string[] = [];
  for await (const chunk of streamChatCompletion(userMessage, context, history)) {
    chunks.push(chunk);
  }
  return chunks.join("");
};
