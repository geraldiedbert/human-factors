import { useState, useEffect, useCallback } from "react";
import { html } from "../lib/htm-react.js";
import { Button, Separator, ScrollArea, Icons } from "./ui.js";
import { getSessions, deleteSession } from "../lib/api.js";

/**
 * Sidebar component displaying chat history.
 * Shows list of previous sessions grouped by document.
 */
export const Sidebar = ({
  isOpen,
  onToggle,
  currentSessionId,
  onSelectSession,
  onNewChat,
  documentId,
}) => {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  /** Fetch sessions from the API */
  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getSessions(documentId || undefined);
      setSessions(data);
    } catch (err) {
      console.error("Failed to fetch sessions:", err);
    } finally {
      setIsLoading(false);
    }
  }, [documentId]);

  // Refresh sessions when documentId changes or periodically
  useEffect(() => {
    fetchSessions();
    const interval = setInterval(fetchSessions, 5000);
    return () => clearInterval(interval);
  }, [fetchSessions]);

  /** Handle deleting a session */
  const handleDelete = useCallback(async (e, sessionId) => {
    e.stopPropagation();
    try {
      await deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (currentSessionId === sessionId) {
        onNewChat();
      }
    } catch (err) {
      console.error("Failed to delete session:", err);
    }
  }, [currentSessionId, onNewChat]);

  /** Format a timestamp to a relative date string */
  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  return html`
    <div class=${`
      flex flex-col h-full bg-background border-r border-border
      transition-all duration-300 ease-in-out
      ${isOpen ? "w-72" : "w-0 overflow-hidden"}
    `}>
      <!-- Sidebar Header -->
      <div class="flex items-center justify-between p-3 border-b border-border">
        <h2 class="text-sm font-semibold flex items-center gap-2">
          <${Icons.chat} />
          History
        </h2>
        <${Button}
          variant="ghost"
          size="icon"
          onClick=${onNewChat}
          className="h-7 w-7"
        >
          <${Icons.plus} />
        <//>
      </div>

      <!-- Sessions List -->
      <${ScrollArea} className="flex-1 p-2">
        ${isLoading && sessions.length === 0 && html`
          <div class="text-xs text-muted-foreground text-center py-8">
            Loading sessions...
          </div>
        `}

        ${!isLoading && sessions.length === 0 && html`
          <div class="text-xs text-muted-foreground text-center py-8 px-4">
            <div class="mb-2 opacity-40">
              <${Icons.chat} />
            </div>
            No conversations yet. Upload a PDF and start asking questions.
          </div>
        `}

        <div class="flex flex-col gap-0.5">
          ${sessions.map((session) => html`
            <button
              key=${session.id}
              onClick=${() => onSelectSession(session.id)}
              class=${`
                group flex items-start gap-2 w-full text-left px-2.5 py-2 rounded-md
                text-sm transition-colors
                ${currentSessionId === session.id
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                }
              `}
            >
              <div class="flex-1 min-w-0">
                <div class="truncate text-xs font-medium">
                  ${session.title}
                </div>
                <div class="flex items-center gap-1.5 mt-0.5">
                  <span class="text-[10px] text-muted-foreground/70">
                    ${session.messageCount} msgs
                  </span>
                  <span class="text-[10px] text-muted-foreground/40">·</span>
                  <span class="text-[10px] text-muted-foreground/70">
                    ${formatDate(session.updatedAt)}
                  </span>
                </div>
              </div>

              <button
                onClick=${(e) => handleDelete(e, session.id)}
                class="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/20 hover:text-red-400 transition-all"
                title="Delete session"
              >
                <${Icons.trash} />
              </button>
            </button>
          `)}
        </div>
      <//>
    </div>
  `;
};
