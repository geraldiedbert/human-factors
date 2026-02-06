/**
 * API client for communicating with the RAG backend.
 * All functions use fetch and return typed responses.
 */

/**
 * Upload a PDF file for ingestion.
 * @param {File} file - The PDF file to upload
 * @returns {Promise<{documentId: string, documentName: string, status: string}>}
 */
export const uploadPDF = async (file) => {
  const formData = new FormData();
  formData.append("pdf", file);

  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Upload failed");
  }

  return response.json();
};

/**
 * Poll for document ingestion status.
 * @param {string} documentId
 * @returns {Promise<{status: string, progress: number, totalChunks: number, error?: string}>}
 */
export const getIngestionStatus = async (documentId) => {
  const response = await fetch(`/api/upload/status/${documentId}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Status check failed");
  }

  return response.json();
};

/**
 * Get list of ingested documents.
 * @returns {Promise<Array<{documentId: string, documentName: string, totalChunks: number}>>}
 */
export const getDocuments = async () => {
  const response = await fetch("/api/upload/documents");

  if (!response.ok) {
    throw new Error("Failed to fetch documents");
  }

  return response.json();
};

/**
 * Send a chat message and receive streaming response via SSE.
 * @param {string} message - The user's message
 * @param {string} documentId - The document to query
 * @param {string|null} sessionId - Existing session ID or null for new
 * @param {object} callbacks - Event callbacks
 * @param {function} callbacks.onContext - Called with context info
 * @param {function} callbacks.onToken - Called with each token
 * @param {function} callbacks.onDone - Called when stream completes
 * @param {function} callbacks.onSession - Called with session ID
 * @param {function} callbacks.onError - Called on error
 * @returns {Promise<void>}
 */
export const sendMessage = async (message, documentId, sessionId, callbacks) => {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, documentId, sessionId }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Chat request failed");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // Parse SSE events from buffer
    const lines = buffer.split("\n");
    buffer = "";

    let currentEvent = "";
    for (const line of lines) {
      if (line.startsWith("event: ")) {
        currentEvent = line.slice(7).trim();
      } else if (line.startsWith("data: ")) {
        const data = line.slice(6);
        try {
          const parsed = JSON.parse(data);

          switch (currentEvent) {
            case "context":
              callbacks.onContext?.(parsed);
              break;
            case "token":
              callbacks.onToken?.(parsed.token);
              break;
            case "done":
              callbacks.onDone?.(parsed.sessionId);
              break;
            case "session":
              callbacks.onSession?.(parsed.sessionId);
              break;
            case "error":
              callbacks.onError?.(parsed.error);
              break;
          }
        } catch {
          // Incomplete JSON, add back to buffer
          buffer = line + "\n";
        }
        currentEvent = "";
      } else if (line.trim() === "") {
        // Empty line signals end of event
        currentEvent = "";
      } else {
        // Incomplete line, add back to buffer
        buffer += line + "\n";
      }
    }
  }
};

/**
 * Get all chat sessions.
 * @param {string} [documentId] - Optional filter by document
 * @returns {Promise<Array>}
 */
export const getSessions = async (documentId) => {
  const params = documentId ? `?documentId=${documentId}` : "";
  const response = await fetch(`/api/sessions${params}`);

  if (!response.ok) {
    throw new Error("Failed to fetch sessions");
  }

  return response.json();
};

/**
 * Get a specific session with full message history.
 * @param {string} sessionId
 * @returns {Promise<Object>}
 */
export const getSession = async (sessionId) => {
  const response = await fetch(`/api/sessions/${sessionId}`);

  if (!response.ok) {
    throw new Error("Failed to fetch session");
  }

  return response.json();
};

/**
 * Delete a chat session.
 * @param {string} sessionId
 * @returns {Promise<void>}
 */
export const deleteSession = async (sessionId) => {
  const response = await fetch(`/api/sessions/${sessionId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("Failed to delete session");
  }
};

/**
 * Check server health.
 * @returns {Promise<{status: string, openaiConfigured: boolean}>}
 */
export const checkHealth = async () => {
  const response = await fetch("/api/health");
  return response.json();
};
