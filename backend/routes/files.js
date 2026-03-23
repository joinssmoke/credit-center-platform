const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const prisma = require('../db');

const UPLOAD_DIR = path.join(__dirname, '../uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif|pdf|doc|docx|xlsx|xls|txt/;
  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
  if (allowed.test(ext)) return cb(null, true);
  cb(new Error('Недопустимый тип файла'));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

// Auth helper — lookup session via Prisma
const getSession = async (req) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return null;
  return prisma.session.findUnique({ where: { token } });
};

// POST /api/upload
router.post('/upload', async (req, res) => {
  const session = await getSession(req);
  if (!session) return res.status(401).json({ error: 'Не авторизован' });

  upload.single('file')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'Файл не загружен' });

    const fileInfo = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      url: `/uploads/${req.file.filename}`,
    };

    // Save document to user's document list
    const shouldSaveDoc = req.body.addToDocuments === 'true' || req.body.docOnly === 'true';
    if (shouldSaveDoc) {
      try {
        // Manager can upload for a specific client via clientId
        const ownerId = (session.role === 'manager' && req.body.clientId)
          ? req.body.clientId
          : session.userId;

        const user = await prisma.user.findUnique({ where: { id: ownerId } });
        if (user) {
          let docs = [];
          try { docs = user.documents ? JSON.parse(user.documents) : []; } catch { docs = []; }
          docs.push({
            id: uuidv4(),
            name: fileInfo.originalName,
            type: fileInfo.mimetype,
            ...fileInfo,
            uploadedAt: new Date().toISOString(),
            uploadedBy: session.role,
          });
          await prisma.user.update({
            where: { id: user.id },
            data: { documents: JSON.stringify(docs) },
          });
          // Return the full doc info so frontend can display it immediately
          fileInfo.id = docs[docs.length - 1].id;
          fileInfo.name = fileInfo.originalName;
          fileInfo.type = fileInfo.mimetype;
          fileInfo.uploadedAt = docs[docs.length - 1].uploadedAt;
          fileInfo.uploadedBy = session.role;
        }
      } catch (docErr) {
        console.error('Error saving document to user:', docErr);
      }
    }

    res.json(fileInfo);
  });
});

// GET /api/files/:filename — served by express.static, this is a fallback
router.get('/files/:filename', (req, res) => {
  const filePath = path.join(UPLOAD_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Файл не найден' });
  res.download(filePath);
});

module.exports = router;
