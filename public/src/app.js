import { useState, useCallback, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { html } from "./lib/htm-react.js";
import { Sidebar } from "./components/sidebar.js";
import { ChatPanel } from "./components/chat-panel.js";
import { useChat } from "./hooks/use-chat.js";
import { useUpload } from "./hooks/use-upload.js";
import { getDocuments, checkHealth } from "./lib/api.js";

/**
 * Root application component.
 * Single-page layout: sidebar (left), chat (center), upload status (top-right).
 */
const App = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isApiReady, setIsApiReady] = useState(false);
  const [healthError, setHealthError] = useState(null);

  const chat = useChat();
  const upload = useUpload();

  /** Check API health on mount */
  useEffect(() => {
    const check = async () => {
      try {
        const health = await checkHealth();
        setIsApiReady(true);
        if (!health.openaiConfigured) {
          setHealthError("OpenAI API key is not configured. Set the OPENAI_API_KEY environment variable and restart the server.");
        }
      } catch {
        setHealthError("Cannot connect to the server. Make sure it is running.");
      }
    };
    check();
  }, []);

  /** Check for previously ingested documents on mount */
  useEffect(() => {
    const loadExisting = async () => {
      try {
        const docs = await getDocuments();
        if (docs.length > 0) {
          const latest = docs[0];
          // Restore the upload state for the most recent document
          upload.upload; // Just need documentId
          // We'll simulate a "complete" state
        }
      } catch {
        // Ignore errors on initial load
      }
    };
    loadExisting();
  }, []);

  /** Handle file upload */
  const handleUpload = useCallback(async (file) => {
    const docId = await upload.upload(file);
    if (docId) {
      chat.newSession();
    }
  }, [upload, chat]);

  /** Handle sending a chat message */
  const handleSend = useCallback((message) => {
    if (upload.documentId) {
      chat.send(message, upload.documentId);
    }
  }, [chat, upload.documentId]);

  /** Handle selecting a session from the sidebar */
  const handleSelectSession = useCallback(async (sessionId) => {
    await chat.loadSession(sessionId);
  }, [chat]);

  /** Handle starting a new chat */
  const handleNewChat = useCallback(() => {
    chat.newSession();
  }, [chat]);

  /** Toggle sidebar */
  const handleToggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  return html`
    <div class="flex h-full bg-background">
      ${healthError && html`
        <div class="fixed top-0 left-0 right-0 z-50 px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-amber-400 text-xs text-center">
          ${healthError}
        </div>
      `}

      <${Sidebar}
        isOpen=${isSidebarOpen}
        onToggle=${handleToggleSidebar}
        currentSessionId=${chat.sessionId}
        onSelectSession=${handleSelectSession}
        onNewChat=${handleNewChat}
        documentId=${upload.documentId}
      />

      <${ChatPanel}
        messages=${chat.messages}
        isStreaming=${chat.isStreaming}
        context=${chat.context}
        error=${chat.error}
        onSend=${handleSend}
        onNewChat=${handleNewChat}
        uploadState=${upload}
        onUpload=${handleUpload}
        onToggleSidebar=${handleToggleSidebar}
        isSidebarOpen=${isSidebarOpen}
      />
    </div>
  `;
};

// Mount the application
const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(html`<${App} />`);
}
