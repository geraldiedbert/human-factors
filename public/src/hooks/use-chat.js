import { useState, useCallback, useRef } from "react";
import { sendMessage, getSession } from "../lib/api.js";

/**
 * Custom hook for managing chat interactions with the RAG backend.
 * Handles streaming responses, message history, and session management.
 */
export const useChat = () => {
  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [context, setContext] = useState(null);
  const [error, setError] = useState(null);
  const abortRef = useRef(false);

  /**
   * Send a message to the RAG backend and stream the response.
   */
  const send = useCallback(async (message, documentId) => {
    if (!message.trim() || !documentId || isStreaming) return;

    setError(null);
    setIsStreaming(true);
    abortRef.current = false;

    // Add user message immediately
    const userMsg = {
      role: "user",
      content: message.trim(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);

    // Add a placeholder for the assistant response
    const assistantMsg = {
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isStreaming: true,
    };

    setMessages((prev) => [...prev, assistantMsg]);

    try {
      let currentSessionId = sessionId;

      await sendMessage(message, documentId, sessionId, {
        onContext: (ctx) => {
          if (!abortRef.current) {
            setContext(ctx);
          }
        },
        onSession: (sid) => {
          if (!abortRef.current) {
            currentSessionId = sid;
            setSessionId(sid);
          }
        },
        onToken: (token) => {
          if (!abortRef.current) {
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === "assistant") {
                updated[updated.length - 1] = {
                  ...last,
                  content: last.content + token,
                };
              }
              return updated;
            });
          }
        },
        onDone: () => {
          if (!abortRef.current) {
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === "assistant") {
                updated[updated.length - 1] = {
                  ...last,
                  isStreaming: false,
                };
              }
              return updated;
            });
            setIsStreaming(false);
          }
        },
        onError: (errMsg) => {
          setError(errMsg);
          setMessages((prev) => {
            const updated = [...prev];
            // Remove the empty assistant placeholder
            if (updated.length > 0 && updated[updated.length - 1].role === "assistant" && !updated[updated.length - 1].content) {
              updated.pop();
            }
            return updated;
          });
          setIsStreaming(false);
        },
      });
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : "Chat failed";
      setError(errMessage);
      setMessages((prev) => {
        const updated = [...prev];
        if (updated.length > 0 && updated[updated.length - 1].role === "assistant" && !updated[updated.length - 1].content) {
          updated.pop();
        }
        return updated;
      });
      setIsStreaming(false);
    }
  }, [sessionId, isStreaming]);

  /**
   * Load an existing session's messages.
   */
  const loadSession = useCallback(async (sid) => {
    try {
      const session = await getSession(sid);
      setSessionId(sid);
      setMessages(session.messages || []);
      setContext(null);
      setError(null);
    } catch (err) {
      console.error("Failed to load session:", err);
    }
  }, []);

  /**
   * Start a new chat session.
   */
  const newSession = useCallback(() => {
    abortRef.current = true;
    setSessionId(null);
    setMessages([]);
    setContext(null);
    setError(null);
    setIsStreaming(false);
  }, []);

  /**
   * Clear error state.
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    messages,
    sessionId,
    isStreaming,
    context,
    error,
    send,
    loadSession,
    newSession,
    clearError,
  };
};
