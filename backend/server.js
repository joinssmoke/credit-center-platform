const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const authRouter = require('./routes/auth');
const messagesRouter = require('./routes/messages');
const filesRouter = require('./routes/files');
const adminRouter = require('./routes/admin');
const offerRouter = require('./routes/offer');
const documentsRouter = require('./routes/documents');
const { initChatHandler } = require('./ws/chatHandler');
const prisma = require('./db');

// Ensure uploads directory exists (still needed for file uploads)
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors({ origin: '*' }));
app.use(express.json());
app.use('/uploads', express.static(uploadsDir));

app.use('/api/auth', authRouter);
app.use('/api', messagesRouter);
app.use('/api', filesRouter);
app.use('/api/admin', adminRouter);
app.use('/api', offerRouter);
app.use('/api', documentsRouter);

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// ─── Production: serve built frontend ───
const distDir = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  // SPA catch-all: any non-API route → index.html
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
      res.sendFile(path.join(distDir, 'index.html'));
    }
  });
}

// WebSocket
initChatHandler(wss);

const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
  console.log(`✅ Server running on http://${HOST}:${PORT}`);
  if (fs.existsSync(distDir)) {
    console.log(`📦 Serving frontend from ${distDir}`);
  }
});

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n${signal} received. Closing server...`);
  server.close(async () => {
    await prisma.$disconnect();
    console.log('✅ Prisma disconnected. Bye!');
    process.exit(0);
  });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
