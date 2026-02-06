import { Router, Request, Response } from "express";
import { embedText } from "../lib/embeddings.js";
import { vectorStore } from "../lib/vectorStore.js";
import { streamChatCompletion } from "../lib/llm.js";
import { sessionStore } from "./sessions.js";
import type { ChatRequest, ChatMessage } from "../types.js";

export const chatRouter = Router();

/**
 * POST /api/chat
 * Send a message and get a streaming response via SSE.
 * Body: { message: string, sessionId?: string, documentId: string }
 */
chatRouter.post("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body as ChatRequest;
    const { message, documentId } = body;
    let { sessionId } = body;

    // Validate input
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      res.status(400).json({ error: "Message is required" });
      return;
    }

    if (!documentId || typeof documentId !== "string") {
      res.status(400).json({ error: "Document ID is required" });
      return;
    }

    if (!vectorStore.hasDocument(documentId)) {
      res.status(404).json({ error: "Document not found or not yet indexed" });
      return;
    }

    // Create or get session
    if (!sessionId) {
      const session = sessionStore.createSession(documentId, message);
      sessionId = session.id;
    }

    const session = sessionStore.getSession(sessionId);
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    // Set up SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    // Step 1: Embed the user's question
    const queryEmbedding = await embedText(message.trim());

    // Step 2: Search for relevant context (top-k with MMR)
    const searchResults = vectorStore.search(queryEmbedding, documentId, 4);

    // Send context info
    const contextData = searchResults.map((r) => ({
      page: r.chunk.metadata.pageNumber,
      score: parseFloat(r.score.toFixed(3)),
      preview: r.chunk.text.slice(0, 150) + "...",
    }));

    res.write(`event: context\ndata: ${JSON.stringify(contextData)}\n\n`);

    // Send session ID
    res.write(`event: session\ndata: ${JSON.stringify({ sessionId })}\n\n`);

    // Step 3: Add user message to session
    const userMessage: ChatMessage = {
      role: "user",
      content: message.trim(),
      timestamp: Date.now(),
    };
    sessionStore.addMessage(sessionId, userMessage);

    // Step 4: Stream the LLM response
    const history = session.messages;
    let fullResponse = "";

    try {
      for await (const token of streamChatCompletion(message.trim(), searchResults, history)) {
        fullResponse += token;
        res.write(`event: token\ndata: ${JSON.stringify({ token })}\n\n`);
      }
    } catch (streamError) {
      const errorMsg = streamError instanceof Error ? streamError.message : "Stream error";
      res.write(`event: error\ndata: ${JSON.stringify({ error: errorMsg })}\n\n`);
      res.end();
      return;
    }

    // Step 5: Save assistant response to session
    const assistantMessage: ChatMessage = {
      role: "assistant",
      content: fullResponse,
      timestamp: Date.now(),
    };
    sessionStore.addMessage(sessionId, assistantMessage);

    // Send done event
    res.write(`event: done\ndata: ${JSON.stringify({ sessionId })}\n\n`);
    res.end();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat failed";

    // If headers already sent, send error as SSE event
    if (res.headersSent) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: message });
    }
  }
});
