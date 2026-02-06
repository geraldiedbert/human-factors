import { useState, useCallback, useRef, useEffect } from "react";
import { html } from "../lib/htm-react.js";
import { Button, Icons, Separator } from "./ui.js";
import { Message, ContextSources } from "./message.js";
import { FileUploadDropzone, FileUploadStatus } from "./file-upload.js";

/**
 * Main chat panel: message list + input area.
 * Center of the single-page layout.
 */
export const ChatPanel = ({
  messages,
  isStreaming,
  context,
  error,
  onSend,
  onNewChat,
  uploadState,
  onUpload,
  onToggleSidebar,
  isSidebarOpen,
}) => {
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  /** Auto-scroll to bottom when new messages arrive */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  /** Focus input on mount and when streaming ends */
  useEffect(() => {
    if (!isStreaming) {
      inputRef.current?.focus();
    }
  }, [isStreaming]);

  /** Handle sending a message */
  const handleSend = useCallback(() => {
    const trimmed = inputValue.trim();
    if (trimmed && !isStreaming && uploadState.isReady) {
      onSend(trimmed);
      setInputValue("");
    }
  }, [inputValue, isStreaming, uploadState.isReady, onSend]);

  /** Handle keyboard shortcuts */
  const handleKeyDown = useCallback((e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const showWelcome = messages.length === 0;
  const canSend = inputValue.trim().length > 0 && !isStreaming && uploadState.isReady;

  return html`
    <div class="flex flex-col h-full flex-1 min-w-0">
      <!-- Top Bar -->
      <div class="flex items-center justify-between px-4 py-2.5 border-b border-border bg-background/80 backdrop-blur-sm">
        <div class="flex items-center gap-2">
          <${Button}
            variant="ghost"
            size="icon"
            onClick=${onToggleSidebar}
            className="h-8 w-8"
          >
            <${Icons.sidebar} />
          <//>
          <h1 class="text-sm font-semibold">PDF Book RAG</h1>
        </div>

        <div class="flex items-center gap-2">
          <${FileUploadStatus} uploadState=${uploadState} />
        </div>
      </div>

      <!-- Messages Area -->
      <div class="flex-1 overflow-y-auto px-4 py-4">
        ${showWelcome && html`<${WelcomeScreen}
          onUpload=${onUpload}
          uploadState=${uploadState}
          isReady=${uploadState.isReady}
        />`}

        ${!showWelcome && html`
          <div class="max-w-3xl mx-auto">
            ${context && html`<${ContextSources} context=${context} />`}
            ${messages.map((msg, i) => html`
              <${Message} key=${i} message=${msg} />
            `)}
            <div ref=${messagesEndRef} />
          </div>
        `}

        ${error && html`
          <div class="max-w-3xl mx-auto mt-2 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-red-400">
            ${error}
          </div>
        `}
      </div>

      <!-- Input Area -->
      <div class="border-t border-border bg-background/80 backdrop-blur-sm px-4 py-3">
        <div class="max-w-3xl mx-auto">
          <div class="flex gap-2 items-end">
            <div class="flex-1 relative">
              <textarea
                ref=${inputRef}
                value=${inputValue}
                onInput=${(e) => setInputValue(e.target.value)}
                onKeyDown=${handleKeyDown}
                placeholder=${
                  uploadState.isReady
                    ? "Ask a question about your book..."
                    : uploadState.isProcessing
                      ? "Processing PDF... please wait"
                      : "Upload a PDF to get started"
                }
                disabled=${!uploadState.isReady || isStreaming}
                rows="1"
                class="flex min-h-[40px] max-h-[160px] w-full rounded-lg border border-border bg-secondary/30 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 resize-none pr-10"
                style=${{ fieldSizing: "content" }}
              />
            </div>

            <${Button}
              onClick=${handleSend}
              disabled=${!canSend}
              size="icon"
              className="h-10 w-10 rounded-lg flex-shrink-0"
            >
              <${Icons.send} />
            <//>
          </div>

          <div class="flex items-center justify-between mt-1.5">
            <p class="text-[10px] text-muted-foreground/50">
              Answers are generated from your uploaded PDF only.
            </p>
            ${uploadState.isReady && html`
              <button
                onClick=${() => {
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = ".pdf,application/pdf";
                  input.onchange = (e) => {
                    const file = e.target?.files?.[0];
                    if (file) onUpload(file);
                  };
                  input.click();
                }}
                class="text-[10px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
              >
                Upload new PDF
              </button>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
};

/**
 * Welcome screen shown when no messages exist.
 */
const WelcomeScreen = ({ onUpload, uploadState, isReady }) => {
  return html`
    <div class="flex flex-col items-center justify-center h-full max-w-md mx-auto px-4">
      <div class="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-6">
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      </div>

      <h2 class="text-lg font-semibold mb-2 text-center">
        ${isReady ? "Your book is ready" : "PDF Book RAG"}
      </h2>

      <p class="text-sm text-muted-foreground text-center mb-6 leading-relaxed">
        ${isReady
          ? "Start asking questions about your book. The AI will answer using only the content from your uploaded PDF."
          : "Upload a book PDF and ask questions about its content. The AI uses retrieval-augmented generation to answer from the text."
        }
      </p>

      ${!isReady && html`
        <div class="w-full">
          <${FileUploadDropzone}
            onUpload=${onUpload}
            isProcessing=${uploadState.isProcessing}
            documentName=${uploadState.documentName}
          />
        </div>
      `}

      ${isReady && html`
        <div class="grid gap-2 w-full">
          <p class="text-xs text-muted-foreground/70 text-center mb-1">Try asking:</p>
          ${["What are the main themes of this book?", "Summarize the key arguments", "What does the author say about..."].map((q) => html`
            <button
              key=${q}
              class="text-left text-xs px-3 py-2 rounded-lg border border-border/50 text-muted-foreground hover:bg-secondary/50 hover:text-foreground hover:border-border transition-all"
            >
              ${q}
            </button>
          `)}
        </div>
      `}
    </div>
  `;
};
