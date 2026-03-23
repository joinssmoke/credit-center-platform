const express = require('express');
const router = express.Router();
const prisma = require('../db');
const { parseMessagesArray, parseJson } = require('../utils/jsonFields');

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

// GET /api/chats — список чатов (только manager/admin)
router.get('/chats', auth, async (req, res) => {
  if (req.session.role === 'client') return res.status(403).json({ error: 'Доступ запрещён' });
  try {
    const clients = await prisma.user.findMany({
      where: { role: 'client' },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    const chats = await Promise.all(clients.map(async (client) => {
      const unread = await prisma.message.count({
        where: { clientId: client.id, sender: 'client', readAt: null },
      });
      const lastMsg = client.messages[0] || null;
      const lastMsgFile = lastMsg ? parseJson(lastMsg.file) : null;
      return {
        clientId: client.id,
        clientName: client.name,
        clientPhone: client.phone,
        lastMessage: lastMsg ? lastMsg.text || (lastMsgFile ? '📎 Файл' : '') : null,
        lastMessageAt: lastMsg ? lastMsg.createdAt : null,
        lastMessageSender: lastMsg ? lastMsg.sender : null,
        unreadCount: unread,
        status: client.status,
      };
    }));

    chats.sort((a, b) => {
      if (!a.lastMessageAt && !b.lastMessageAt) return 0;
      if (!a.lastMessageAt) return 1;
      if (!b.lastMessageAt) return -1;
      return new Date(b.lastMessageAt) - new Date(a.lastMessageAt);
    });

    res.json(chats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка получения чатов' });
  }
});

// GET /api/chats/:clientId/messages
router.get('/chats/:clientId/messages', auth, async (req, res) => {
  const { clientId } = req.params;
  if (req.session.role === 'client' && req.session.userId !== clientId) {
    return res.status(403).json({ error: 'Доступ запрещён' });
  }
  try {
    const messages = await prisma.message.findMany({
      where: { clientId },
      orderBy: { createdAt: 'asc' },
    });

    // Отметить прочитанными
    const senderToMark = req.session.role === 'client' ? 'manager' : 'client';
    await prisma.message.updateMany({
      where: { clientId, sender: senderToMark, readAt: null },
      data: { readAt: new Date() },
    });

    res.json(parseMessagesArray(messages));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка получения сообщений' });
  }
});

// GET /api/chats/:clientId/client — профиль клиента (для менеджера)
router.get('/chats/:clientId/client', auth, async (req, res) => {
  if (req.session.role === 'client') return res.status(403).json({ error: 'Доступ запрещён' });
  try {
    const client = await prisma.user.findUnique({ where: { id: req.params.clientId } });
    if (!client) return res.status(404).json({ error: 'Клиент не найден' });
    res.json(client);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка' });
  }
});

// PUT /api/chats/:clientId/offer — установить оффер клиенту
router.put('/chats/:clientId/offer', auth, async (req, res) => {
  if (req.session.role === 'client') return res.status(403).json({ error: 'Доступ запрещён' });
  try {
    const user = await prisma.user.update({
      where: { id: req.params.clientId },
      data: { offer: req.body.offer },
    });
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка обновления оффера' });
  }
});

// PUT /api/messages/:id — редактировать сообщение
router.put('/messages/:id', auth, async (req, res) => {
  try {
    const msg = await prisma.message.findUnique({ where: { id: req.params.id } });
    if (!msg) return res.status(404).json({ error: 'Сообщение не найдено' });

    if (req.session.role === 'client' && msg.clientId !== req.session.userId) {
      return res.status(403).json({ error: 'Доступ запрещён' });
    }
    if (req.session.role === 'client' && msg.sender !== 'client') {
      return res.status(403).json({ error: 'Нельзя редактировать сообщение менеджера' });
    }

    const { parseMessageFields } = require('../utils/jsonFields');
    const updated = await prisma.message.update({
      where: { id: req.params.id },
      data: { text: req.body.text, editedAt: new Date() },
    });
    res.json(parseMessageFields(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка редактирования' });
  }
});

// DELETE /api/messages/:id — удалить сообщение
router.delete('/messages/:id', auth, async (req, res) => {
  try {
    const msg = await prisma.message.findUnique({ where: { id: req.params.id } });
    if (!msg) return res.status(404).json({ error: 'Сообщение не найдено' });

    if (req.session.role === 'client' && msg.clientId !== req.session.userId) {
      return res.status(403).json({ error: 'Доступ запрещён' });
    }

    await prisma.message.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка удаления' });
  }
});

// === Алиасы для фронтенда (ожидает другие URL) ===

// GET /api/messages/:clientId — алиас для /api/chats/:clientId/messages
router.get('/messages/:clientId', auth, async (req, res) => {
  const { clientId } = req.params;
  if (req.session.role === 'client' && req.session.userId !== clientId) {
    return res.status(403).json({ error: 'Доступ запрещён' });
  }
  try {
    const messages = await prisma.message.findMany({
      where: { clientId },
      orderBy: { createdAt: 'asc' },
    });

    const senderToMark = req.session.role === 'client' ? 'manager' : 'client';
    await prisma.message.updateMany({
      where: { clientId, sender: senderToMark, readAt: null },
      data: { readAt: new Date() },
    });

    res.json(parseMessagesArray(messages));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка получения сообщений' });
  }
});

// GET /api/clients/:clientId — профиль клиента (алиас для /api/chats/:clientId/client)
router.get('/clients/:clientId', auth, async (req, res) => {
  try {
    const client = await prisma.user.findUnique({ where: { id: req.params.clientId } });
    if (!client) return res.status(404).json({ error: 'Клиент не найден' });
    res.json(client);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка' });
  }
});

// GET /api/manager/clients — список клиентов для менеджера
router.get('/manager/clients', auth, async (req, res) => {
  if (req.session.role === 'client') return res.status(403).json({ error: 'Доступ запрещён' });
  try {
    const clients = await prisma.user.findMany({
      where: { role: 'client' },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });

    const result = await Promise.all(clients.map(async (client) => {
      const unread = await prisma.message.count({
        where: { clientId: client.id, sender: 'client', readAt: null },
      });
      const lastMsg = client.messages[0] || null;
      const lastMsgFile2 = lastMsg ? parseJson(lastMsg.file) : null;
      return {
        id: client.id,
        clientId: client.id,
        clientName: client.name,
        name: client.name,
        phone: client.phone,
        status: client.status,
        offer: client.offer,
        createdAt: client.createdAt,
        unreadCount: unread,
        lastMessage: lastMsg ? lastMsg.text || (lastMsgFile2 ? '📎 Файл' : '') : null,
        lastMessageAt: lastMsg ? lastMsg.createdAt : null,
      };
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка получения клиентов' });
  }
});

module.exports = router;
