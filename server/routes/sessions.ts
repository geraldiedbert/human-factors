import { Router, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import type { ChatSession, ChatMessage } from "../types.js";

/**
 * In-memory session store for chat history.
 */
class SessionStore {
  private readonly sessions: Map<string, ChatSession> = new Map();

  /**
   * Create a new chat session.
   */
  createSession(documentId: string, firstMessage: string): ChatSession {
    const id = uuidv4();
    const now = Date.now();

    // Derive title from first message (truncate if needed)
    const title = firstMessage.length > 60
      ? firstMessage.slice(0, 57) + "..."
      : firstMessage;

    // Look up document name from existing sessions or use a fallback
    const existingSession = [...this.sessions.values()].find(
      (s) => s.documentId === documentId
    );
    const documentName = existingSession?.documentName ?? "Document";

    const session: ChatSession = {
      id,
      title,
      documentId,
      documentName,
      messages: [],
      createdAt: now,
      updatedAt: now,
    };

    this.sessions.set(id, session);
    return session;
  }

  /**
   * Get a session by ID.
   */
  getSession(sessionId: string): ChatSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Add a message to a session (creates a new immutable session record).
   */
  addMessage(sessionId: string, message: ChatMessage): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    const updated: ChatSession = {
      ...session,
      messages: [...session.messages, message],
      updatedAt: Date.now(),
    };

    this.sessions.set(sessionId, updated);
  }

  /**
   * Get all sessions, optionally filtered by document ID.
   */
  getSessions(documentId?: string): ReadonlyArray<ChatSession> {
    const allSessions = [...this.sessions.values()];

    const filtered = documentId
      ? allSessions.filter((s) => s.documentId === documentId)
      : allSessions;

    // Sort by most recently updated
    return filtered.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /**
   * Delete a session.
   */
  deleteSession(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  /**
   * Update a session's document name (called after upload completes).
   */
  updateDocumentName(documentId: string, documentName: string): void {
    for (const [id, session] of this.sessions) {
      if (session.documentId === documentId) {
        this.sessions.set(id, { ...session, documentName });
      }
    }
  }
}

/** Singleton session store */
export const sessionStore = new SessionStore();

export const sessionsRouter = Router();

/**
 * GET /api/sessions
 * List all sessions, optionally filtered by documentId query param.
 */
sessionsRouter.get("/", (req: Request, res: Response): void => {
  const documentId = req.query["documentId"] as string | undefined;
  const sessions = sessionStore.getSessions(documentId);

  // Return lightweight session list (without full message history)
  const sessionList = sessions.map((s) => ({
    id: s.id,
    title: s.title,
    documentId: s.documentId,
    documentName: s.documentName,
    messageCount: s.messages.length,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  }));

  res.json(sessionList);
});

/**
 * GET /api/sessions/:sessionId
 * Get a session with full message history.
 */
sessionsRouter.get("/:sessionId", (req: Request, res: Response): void => {
  const sessionId = typeof req.params["sessionId"] === "string" ? req.params["sessionId"] : undefined;
  if (!sessionId) {
    res.status(400).json({ error: "Session ID is required" });
    return;
  }

  const session = sessionStore.getSession(sessionId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json(session);
});

/**
 * DELETE /api/sessions/:sessionId
 * Delete a session.
 */
sessionsRouter.delete("/:sessionId", (req: Request, res: Response): void => {
  const sessionId = typeof req.params["sessionId"] === "string" ? req.params["sessionId"] : undefined;
  if (!sessionId) {
    res.status(400).json({ error: "Session ID is required" });
    return;
  }

  const deleted = sessionStore.deleteSession(sessionId);
  if (!deleted) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json({ success: true });
});
