import { Router, Request, Response } from "express";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { parsePDF } from "../lib/pdfParser.js";
import { chunkPages } from "../lib/chunker.js";
import { embedBatch } from "../lib/embeddings.js";
import { vectorStore } from "../lib/vectorStore.js";
import type { IngestionStatus, VectorEntry, UploadResponse } from "../types.js";

/** In-memory ingestion status tracker */
const ingestionStatuses: Map<string, IngestionStatus> = new Map();

/** Configure multer for PDF uploads (10MB limit) */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"));
    }
  },
});

export const uploadRouter = Router();

/**
 * POST /api/upload
 * Upload a PDF, parse it, chunk it, and vectorize it.
 * Returns immediately with document ID; processing happens async.
 */
uploadRouter.post("/", upload.single("pdf"), async (req: Request, res: Response): Promise<void> => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "No PDF file provided" });
      return;
    }

    const documentId = uuidv4();
    const documentName = file.originalname;

    // Initialize status
    const status: IngestionStatus = {
      documentId,
      documentName,
      status: "parsing",
      progress: 0,
      totalChunks: 0,
    };
    ingestionStatuses.set(documentId, status);

    // Process asynchronously
    processDocument(documentId, documentName, file.buffer).catch((error) => {
      const message = error instanceof Error ? error.message : "Unknown error";
      ingestionStatuses.set(documentId, {
        ...status,
        status: "error",
        error: message,
      });
    });

    // Return immediately with the document ID
    const response: UploadResponse = {
      documentId,
      documentName,
      totalChunks: 0,
      totalPages: 0,
      status: "parsing",
    };

    res.status(202).json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    res.status(500).json({ error: message });
  }
});

/**
 * GET /api/upload/status/:documentId
 * Poll for ingestion status.
 */
uploadRouter.get("/status/:documentId", (req: Request, res: Response): void => {
  const documentId = typeof req.params["documentId"] === "string" ? req.params["documentId"] : undefined;
  if (!documentId) {
    res.status(400).json({ error: "Document ID is required" });
    return;
  }

  const status = ingestionStatuses.get(documentId);
  if (!status) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  res.json(status);
});

/**
 * GET /api/upload/documents
 * List all ingested documents.
 */
uploadRouter.get("/documents", (_req: Request, res: Response): void => {
  const documents = [...ingestionStatuses.values()]
    .filter((s) => s.status === "complete")
    .map((s) => ({
      documentId: s.documentId,
      documentName: s.documentName,
      totalChunks: s.totalChunks,
    }));

  res.json(documents);
});

/**
 * Process a PDF document: parse, chunk, embed, and store.
 */
const processDocument = async (
  documentId: string,
  documentName: string,
  buffer: Buffer
): Promise<void> => {
  // Step 1: Parse PDF
  updateStatus(documentId, { status: "parsing", progress: 10 });
  const parsed = await parsePDF(buffer, documentName);

  // Step 2: Chunk the text
  updateStatus(documentId, { status: "chunking", progress: 30 });
  const chunks = chunkPages(parsed.pages, documentId, documentName);

  if (chunks.length === 0) {
    throw new Error("No text content could be extracted from the PDF");
  }

  updateStatus(documentId, {
    status: "chunking",
    progress: 40,
    totalChunks: chunks.length,
  });

  // Step 3: Generate embeddings
  updateStatus(documentId, { status: "vectorizing", progress: 50 });
  const texts = chunks.map((c) => c.text);
  const embeddings = await embedBatch(texts);

  updateStatus(documentId, { status: "vectorizing", progress: 80 });

  // Step 4: Store in vector store
  const entries: ReadonlyArray<VectorEntry> = chunks.map((chunk, index) => {
    const embedding = embeddings[index];
    if (!embedding) {
      throw new Error(`Missing embedding for chunk ${index}`);
    }
    return { chunk, embedding };
  });

  vectorStore.addEntries(documentId, entries);

  // Step 5: Mark complete
  updateStatus(documentId, {
    status: "complete",
    progress: 100,
    totalChunks: chunks.length,
  });

  console.log(
    `[upload] Document "${documentName}" processed: ${parsed.totalPages} pages, ${chunks.length} chunks`
  );
};

/**
 * Helper to update ingestion status immutably.
 */
const updateStatus = (
  documentId: string,
  updates: Partial<IngestionStatus>
): void => {
  const current = ingestionStatuses.get(documentId);
  if (current) {
    ingestionStatuses.set(documentId, { ...current, ...updates });
  }
};
