import { useState, useCallback, useRef } from "react";
import { uploadPDF, getIngestionStatus } from "../lib/api.js";

/**
 * @typedef {Object} UploadState
 * @property {string|null} documentId
 * @property {string|null} documentName
 * @property {'idle'|'uploading'|'parsing'|'chunking'|'vectorizing'|'complete'|'error'} status
 * @property {number} progress
 * @property {number} totalChunks
 * @property {string|null} error
 */

/**
 * Custom hook for managing PDF file uploads and ingestion tracking.
 * @returns {Object} Upload state and handlers
 */
export const useUpload = () => {
  const [state, setState] = useState({
    documentId: null,
    documentName: null,
    status: "idle",
    progress: 0,
    totalChunks: 0,
    error: null,
  });

  const pollingRef = useRef(null);

  /**
   * Stop polling for ingestion status.
   */
  const stopPolling = useCallback(() => {
    if (pollingRef.current !== null) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  /**
   * Start polling for ingestion status.
   */
  const startPolling = useCallback((documentId) => {
    stopPolling();

    pollingRef.current = setInterval(async () => {
      try {
        const status = await getIngestionStatus(documentId);

        setState((prev) => ({
          ...prev,
          status: status.status,
          progress: status.progress,
          totalChunks: status.totalChunks,
          error: status.error || null,
        }));

        if (status.status === "complete" || status.status === "error") {
          stopPolling();
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 1000);
  }, [stopPolling]);

  /**
   * Upload a PDF file.
   */
  const upload = useCallback(async (file) => {
    stopPolling();

    setState({
      documentId: null,
      documentName: file.name,
      status: "uploading",
      progress: 0,
      totalChunks: 0,
      error: null,
    });

    try {
      const result = await uploadPDF(file);

      setState((prev) => ({
        ...prev,
        documentId: result.documentId,
        documentName: result.documentName,
        status: "parsing",
        progress: 10,
      }));

      // Start polling for status updates
      startPolling(result.documentId);

      return result.documentId;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setState((prev) => ({
        ...prev,
        status: "error",
        error: message,
      }));
      return null;
    }
  }, [startPolling, stopPolling]);

  /**
   * Reset upload state.
   */
  const reset = useCallback(() => {
    stopPolling();
    setState({
      documentId: null,
      documentName: null,
      status: "idle",
      progress: 0,
      totalChunks: 0,
      error: null,
    });
  }, [stopPolling]);

  /**
   * Get a human-readable status label.
   */
  const statusLabel = (() => {
    switch (state.status) {
      case "idle": return "";
      case "uploading": return "Uploading PDF...";
      case "parsing": return "Parsing PDF...";
      case "chunking": return "Chunking text...";
      case "vectorizing": return "Vectorizing...";
      case "complete": return `Ready (${state.totalChunks} chunks)`;
      case "error": return `Error: ${state.error}`;
      default: return "";
    }
  })();

  return {
    ...state,
    statusLabel,
    upload,
    reset,
    isProcessing: ["uploading", "parsing", "chunking", "vectorizing"].includes(state.status),
    isReady: state.status === "complete",
    isError: state.status === "error",
  };
};
