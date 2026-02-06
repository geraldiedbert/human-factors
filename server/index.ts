import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { uploadRouter } from "./routes/upload.js";
import { chatRouter } from "./routes/chat.js";
import { sessionsRouter } from "./routes/sessions.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env["PORT"] ?? "3000", 10);

// Middleware
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Serve static files from public directory
const publicDir = path.join(__dirname, "..", "public");
app.use(express.static(publicDir));

// API routes
app.use("/api/upload", uploadRouter);
app.use("/api/chat", chatRouter);
app.use("/api/sessions", sessionsRouter);

// Health check
app.get("/api/health", (_req, res) => {
  const hasApiKey = Boolean(process.env["OPENAI_API_KEY"]);
  res.json({
    status: "ok",
    timestamp: Date.now(),
    openaiConfigured: hasApiKey,
  });
});

// SPA fallback - serve index.html for all non-API routes
app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

// Error handling middleware
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[server] Error:", err.message);
  res.status(500).json({ error: err.message });
});

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════╗
║         PDF Book RAG - Ready                 ║
║                                              ║
║   http://localhost:${PORT}                      ║
║                                              ║
║   API Key: ${process.env["OPENAI_API_KEY"] ? "✓ Configured" : "✗ Not set"}              ║
╚══════════════════════════════════════════════╝
  `);
});

export default app;
