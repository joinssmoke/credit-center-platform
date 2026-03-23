const express = require('express');
const router = express.Router();
const prisma = require('../db');

// Auth middleware
const auth = async (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Нет токена' });
  try {
    const session = await prisma.session.findUnique({ where: { token } });
    if (!session) return res.status(401).json({ error: 'Сессия истекла' });
    req.session = session;
    next();
  } catch (err) {
    res.status(500).json({ error: 'Внутренняя ошибка' });
  }
};

// Утилита: парсим documents из JSON-строки User.documents
function parseDocs(user) {
  if (!user || !user.documents) return [];
  try {
    const data = typeof user.documents === 'string' ? JSON.parse(user.documents) : user.documents;
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// GET /api/documents/:targetId — список документов клиента
router.get('/documents/:targetId', auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.targetId } });
    if (!user) return res.status(404).json({ error: 'Клиент не найден' });
    const docs = parseDocs(user);
    res.json(docs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка получения документов' });
  }
});

// DELETE /api/documents/:id — удалить документ по id
router.delete('/documents/:id', auth, async (req, res) => {
  if (req.session.role === 'client') return res.status(403).json({ error: 'Доступ запрещён' });
  try {
    // Находим клиента, у которого есть этот документ
    const clients = await prisma.user.findMany({ where: { role: 'client' } });
    let targetUser = null;
    let filteredDocs = [];

    for (const client of clients) {
      const docs = parseDocs(client);
      const found = docs.find(d => d.id === req.params.id);
      if (found) {
        targetUser = client;
        filteredDocs = docs.filter(d => d.id !== req.params.id);
        break;
      }
    }

    if (!targetUser) return res.status(404).json({ error: 'Документ не найден' });

    await prisma.user.update({
      where: { id: targetUser.id },
      data: { documents: JSON.stringify(filteredDocs) },
    });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка удаления документа' });
  }
});

module.exports = router;
