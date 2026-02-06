/** A single chunk of text extracted from a PDF */
export interface TextChunk {
  readonly id: string;
  readonly text: string;
  readonly metadata: ChunkMetadata;
}

/** Metadata associated with a text chunk */
export interface ChunkMetadata {
  readonly documentId: string;
  readonly documentName: string;
  readonly pageNumber: number;
  readonly chunkIndex: number;
}

/** A text chunk with its embedding vector */
export interface VectorEntry {
  readonly chunk: TextChunk;
  readonly embedding: ReadonlyArray<number>;
}

/** Result from a similarity search */
export interface SearchResult {
  readonly chunk: TextChunk;
  readonly score: number;
}

/** A chat message in a conversation */
export interface ChatMessage {
  readonly role: "user" | "assistant" | "system";
  readonly content: string;
  readonly timestamp: number;
}

/** A chat session with history */
export interface ChatSession {
  readonly id: string;
  readonly title: string;
  readonly documentId: string;
  readonly documentName: string;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** Status of a document ingestion */
export interface IngestionStatus {
  readonly documentId: string;
  readonly documentName: string;
  readonly status: "parsing" | "chunking" | "vectorizing" | "complete" | "error";
  readonly progress: number;
  readonly totalChunks: number;
  readonly error?: string;
}

/** PDF parse result */
export interface ParsedPDF {
  readonly text: string;
  readonly pages: ReadonlyArray<PageContent>;
  readonly totalPages: number;
}

/** Content of a single PDF page */
export interface PageContent {
  readonly pageNumber: number;
  readonly text: string;
}

/** Configuration for the chunker */
export interface ChunkerConfig {
  readonly chunkSize: number;
  readonly chunkOverlap: number;
  readonly separators: ReadonlyArray<string>;
}

/** Upload response sent to the client */
export interface UploadResponse {
  readonly documentId: string;
  readonly documentName: string;
  readonly totalChunks: number;
  readonly totalPages: number;
  readonly status: IngestionStatus["status"];
}

/** Chat request from the client */
export interface ChatRequest {
  readonly message: string;
  readonly sessionId?: string;
  readonly documentId: string;
}

/** Chat response chunk (for SSE streaming) */
export interface ChatStreamEvent {
  readonly type: "context" | "token" | "done" | "error";
  readonly data: string;
  readonly sessionId?: string;
}
