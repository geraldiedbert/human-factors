import { useState, useCallback, useRef } from "react";
import { html } from "../lib/htm-react.js";
import { Badge, Spinner, Icons } from "./ui.js";

/**
 * File upload status display in the top-right corner.
 * Shows explicit loading states for each ingestion phase.
 */
export const FileUploadStatus = ({ uploadState }) => {
  const { status, documentName, progress, statusLabel, totalChunks, isProcessing, isReady, isError } = uploadState;

  if (status === "idle") return null;

  const statusVariant = (() => {
    if (isReady) return "success";
    if (isError) return "error";
    if (isProcessing) return "info";
    return "default";
  })();

  return html`
    <div class="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/50 border border-border/50 max-w-xs">
      ${isProcessing && html`<${Spinner} size="sm" class="text-blue-400" />`}
      ${isReady && html`<span class="text-emerald-400"><${Icons.check} /></span>`}
      ${isError && html`<span class="text-red-400"><${Icons.x} /></span>`}

      <div class="flex flex-col min-w-0">
        <div class="text-xs font-medium truncate" title=${documentName}>
          ${documentName || "Document"}
        </div>
        <div class="text-[10px] text-muted-foreground">
          ${statusLabel}
        </div>
      </div>

      ${isProcessing && html`
        <div class="ml-auto">
          <${Badge} variant="info">${progress}%<//>
        </div>
      `}
    </div>
  `;
};

/**
 * File upload dropzone component.
 * Supports drag & drop and click-to-browse.
 */
export const FileUploadDropzone = ({ onUpload, isProcessing, documentName }) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type === "application/pdf") {
        onUpload(file);
      }
    }
  }, [onUpload]);

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback((e) => {
    const file = e.target?.files?.[0];
    if (file) {
      onUpload(file);
    }
    // Reset input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [onUpload]);

  return html`
    <div
      class=${`
        relative flex flex-col items-center justify-center
        border-2 border-dashed rounded-xl p-8 cursor-pointer
        transition-all duration-200 ease-in-out
        ${isDragging
          ? "drag-active border-foreground/30 bg-secondary/50"
          : "border-border/50 hover:border-border hover:bg-secondary/30"
        }
        ${isProcessing ? "pointer-events-none opacity-50" : ""}
      `}
      onDragOver=${handleDragOver}
      onDragLeave=${handleDragLeave}
      onDrop=${handleDrop}
      onClick=${handleClick}
    >
      <input
        ref=${fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        class="hidden"
        onChange=${handleFileChange}
      />

      <div class="flex flex-col items-center gap-3 text-muted-foreground">
        <div class="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
          <${Icons.upload} />
        </div>
        <div class="text-center">
          <p class="text-sm font-medium text-foreground">
            ${documentName ? "Upload a different PDF" : "Upload your book PDF"}
          </p>
          <p class="text-xs mt-1">
            Drag & drop or click to browse
          </p>
          <p class="text-[10px] mt-0.5 text-muted-foreground/60">
            PDF files up to 50MB
          </p>
        </div>
      </div>
    </div>
  `;
};
