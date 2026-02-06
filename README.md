# PDF Book RAG

A retrieval-augmented generation (RAG) application for digesting book PDFs. Upload a PDF, and ask questions about its content — the AI answers using only the text from your book.

## Architecture

- **Frontend**: React 19 via browser-native ES Modules (importmap + esm.sh), styled with Tailwind CSS (Play CDN). Uses `htm` for JSX-like templates without a build step.
- **Backend**: Express 5 (TypeScript) serving both the API and static frontend files.
- **RAG Pipeline**: PDF parsing, recursive character text splitting, OpenAI embeddings, in-memory vector store with cosine similarity + MMR (Maximal Marginal Relevance), streaming chat completions.

## Features

- **PDF Upload**: Drag & drop or click to upload. Explicit loading states: "Parsing PDF...", "Chunking text...", "Vectorizing..."
- **Smart Chunking**: RecursiveCharacterTextSplitter with 1000-char chunks and 200-char overlap
- **Context Retrieval**: Top-k (4) with MMR to reduce redundancy in retrieved passages
- **Streaming Chat**: Server-Sent Events for token-by-token response streaming
- **Chat History**: Sidebar with session management (create, load, delete)
- **Context-Only Answers**: System prompt enforces answering only from the provided book context

## Setup

### Prerequisites

- Node.js 20+
- OpenAI API key

### Installation

```bash
npm install
```

### Configuration

Set your OpenAI API key as an environment variable:

```bash
export OPENAI_API_KEY=sk-your-api-key-here
```

Or create a `.env` file (see `.env.example`).

### Running

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

The app will be available at `http://localhost:3000`.

## Project Structure

```
├── server/
│   ├── index.ts              # Express server entry point
│   ├── types.ts              # Shared TypeScript types
│   ├── lib/
│   │   ├── pdfParser.ts      # PDF text extraction (pdf-parse)
│   │   ├── chunker.ts        # RecursiveCharacterTextSplitter
│   │   ├── embeddings.ts     # OpenAI embedding generation
│   │   ├── vectorStore.ts    # In-memory vector store with MMR
│   │   └── llm.ts            # OpenAI chat completions (streaming)
│   └── routes/
│       ├── upload.ts         # PDF upload + async ingestion pipeline
│       ├── chat.ts           # RAG chat with SSE streaming
│       └── sessions.ts       # Chat session management
├── public/
│   ├── index.html            # SPA entry with importmap + Tailwind
│   └── src/
│       ├── app.js            # Root React component
│       ├── lib/
│       │   ├── htm-react.js  # htm + React binding
│       │   └── api.js        # API client
│       ├── components/
│       │   ├── ui.js         # Shared UI primitives (Button, Input, etc.)
│       │   ├── sidebar.js    # Chat history sidebar
│       │   ├── chat-panel.js # Main chat interface
│       │   ├── file-upload.js# Upload dropzone + status
│       │   └── message.js    # Message rendering with markdown
│       └── hooks/
│           ├── use-chat.js   # Chat state management
│           └── use-upload.js # Upload state management
├── package.json
├── tsconfig.json
└── .env.example
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload` | Upload a PDF file |
| GET | `/api/upload/status/:id` | Poll ingestion status |
| GET | `/api/upload/documents` | List ingested documents |
| POST | `/api/chat` | Send message (SSE streaming) |
| GET | `/api/sessions` | List chat sessions |
| GET | `/api/sessions/:id` | Get session with history |
| DELETE | `/api/sessions/:id` | Delete a session |
| GET | `/api/health` | Health check |

## RAG Pipeline Details

1. **PDF Parsing**: Extracts text page-by-page using `pdf-parse`
2. **Chunking**: `RecursiveCharacterTextSplitter` with configurable separators (paragraphs > sentences > words), 1000-char chunks with 200-char overlap
3. **Embedding**: OpenAI `text-embedding-3-small` (1536 dimensions), batched for efficiency
4. **Storage**: In-memory vector store indexed by document ID
5. **Retrieval**: Cosine similarity search, top candidates re-ranked via MMR (lambda=0.7) for diversity
6. **Generation**: OpenAI `gpt-4o-mini` with strict system prompt: "Answer only using the provided context. If unknown, say so."
