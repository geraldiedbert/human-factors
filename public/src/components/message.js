import { html } from "../lib/htm-react.js";
import { TypingIndicator } from "./ui.js";

/**
 * Simple markdown-to-HTML converter for chat messages.
 * Handles basic formatting: bold, italic, code, links, lists, etc.
 */
const renderMarkdown = (text) => {
  if (!text) return "";

  let result = text
    // Code blocks (must come before inline code)
    .replace(/```(\w*)\n?([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Headers
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // Blockquotes
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    // Unordered lists
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    // Paragraphs (double newline)
    .replace(/\n\n/g, '</p><p>')
    // Single newlines to breaks
    .replace(/\n/g, '<br/>');

  // Wrap list items
  result = result.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
  // Clean up nested ul tags
  result = result.replace(/<\/ul>\s*<ul>/g, '');

  return `<p>${result}</p>`;
};

/**
 * Single chat message component.
 * Renders user messages and assistant messages with markdown support.
 */
export const Message = ({ message }) => {
  const isUser = message.role === "user";
  const isStreaming = message.isStreaming && !message.content;

  return html`
    <div class=${`flex gap-3 ${isUser ? "justify-end" : "justify-start"} mb-4`}>
      ${!isUser && html`
        <div class="flex-shrink-0 w-7 h-7 rounded-full bg-secondary flex items-center justify-center mt-0.5">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        </div>
      `}

      <div class=${`max-w-[80%] ${isUser ? "order-1" : ""}`}>
        <div class=${`rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-secondary text-secondary-foreground"
        }`}>
          ${isStreaming
            ? html`<${TypingIndicator} />`
            : isUser
              ? message.content
              : html`<div
                  class="prose-chat"
                  dangerouslySetInnerHTML=${{ __html: renderMarkdown(message.content) }}
                />`
          }
        </div>
        ${message.timestamp && html`
          <div class="text-[10px] text-muted-foreground mt-1 ${isUser ? 'text-right' : ''}">
            ${new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        `}
      </div>

      ${isUser && html`
        <div class="flex-shrink-0 w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center mt-0.5 order-2">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-foreground">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
          </svg>
        </div>
      `}
    </div>
  `;
};

/**
 * Context sources display component.
 * Shows the retrieved chunks used to generate the answer.
 */
export const ContextSources = ({ context }) => {
  if (!context || context.length === 0) return null;

  return html`
    <div class="mb-3 px-1">
      <div class="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5 font-medium">
        Sources
      </div>
      <div class="flex gap-1.5 flex-wrap">
        ${context.map((source, i) => html`
          <div
            key=${i}
            class="text-[11px] px-2 py-1 rounded bg-secondary/70 text-muted-foreground border border-border/50 hover:border-border transition-colors cursor-default"
            title=${source.preview}
          >
            p.${source.page} · ${(source.score * 100).toFixed(0)}%
          </div>
        `)}
      </div>
    </div>
  `;
};
