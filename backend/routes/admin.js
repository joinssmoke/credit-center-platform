const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const prisma = require('../db');
const { parseJson } = require('../utils/jsonFields');

// Middleware: только admin
const adminAuth = async (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Нет токена' });
  try {
    const session = await prisma.session.findUnique({ where: { token } });
    if (!session) return res.status(401).json({ error: 'Сессия истекла' });
    if (session.role !== 'admin') return res.status(403).json({ error: 'Только для администратора' });
    req.session = session;
    next();
  } catch (err) {
    res.status(500).json({ error: 'Внутренняя ошибка' });
  }
};

// GET /api/admin/managers
router.get('/managers', adminAuth, async (req, res) => {
  try {
    const managers = await prisma.manager.findMany({ orderBy: { createdAt: 'asc' } });
    res.json(managers.map(({ password: _, ...m }) => m));
  } catch (err) {
    res.status(500).json({ error: 'Ошибка получения менеджеров' });
  }
});

// POST /api/admin/managers
router.post('/managers', adminAuth, async (req, res) => {
  const { login, password, name } = req.body;
  if (!login || !password || !name)
    return res.status(400).json({ error: 'Укажите логин, пароль и имя' });
  if (login.length < 3)
    return res.status(400).json({ error: 'Логин слишком короткий (мин. 3 символа)' });
  if (password.length < 4)
    return res.status(400).json({ error: 'Пароль слишком короткий (мин. 4 символа)' });

  try {
    const existing = await prisma.manager.findUnique({ where: { login: login.trim() } });
    if (existing) return res.status(409).json({ error: 'Менеджер с таким логином уже существует' });

    const manager = await prisma.manager.create({
      data: { login: login.trim(), password: password.trim(), name: name.trim(), role: 'manager' },
    });
    const { password: _, ...safe } = manager;
    res.status(201).json(safe);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка создания менеджера' });
  }
});

// DELETE /api/admin/managers/:id
router.delete('/managers/:id', adminAuth, async (req, res) => {
  try {
    const manager = await prisma.manager.findUnique({ where: { id: req.params.id } });
    if (!manager) return res.status(404).json({ error: 'Менеджер не найден' });
    if (manager.role === 'admin') return res.status(403).json({ error: 'Нельзя удалить администратора' });

    await prisma.session.deleteMany({ where: { managerId: req.params.id } });
    await prisma.manager.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка удаления менеджера' });
  }
});

// GET /api/admin/clients — все клиенты со статистикой
router.get('/clients', adminAuth, async (req, res) => {
  try {
    const clients = await prisma.user.findMany({
      where: { role: 'client' },
      include: {
        messages: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const result = clients.map(client => {
      const totalMessages = client.messages.length;
      const unreadCount = client.messages.filter(m => m.sender === 'client' && !m.readAt).length;
      const lastMsg = client.messages[0] || null;

      // Последний менеджер, написавший клиенту
      const lastManagerMsg = client.messages.find(m => m.sender === 'manager');
      const assignedManager = lastManagerMsg?.senderName || null;

      return {
        id: client.id,
        name: client.name,
        phone: client.phone,
        status: client.status,
        offer: client.offer,
        createdAt: client.createdAt,
        totalMessages,
        unreadCount,
        assignedManager,
        lastMessage: lastMsg ? lastMsg.text || (parseJson(lastMsg.file) ? '📎 Файл' : '') : null,
        lastMessageAt: lastMsg ? lastMsg.createdAt : null,
      };
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка получения клиентов' });
  }
});

// GET /api/admin/stats — общая статистика платформы
router.get('/stats', adminAuth, async (req, res) => {
  try {
    const [totalClients, totalManagers, totalMessages, unreadMessages] = await Promise.all([
      prisma.user.count({ where: { role: 'client' } }),
      prisma.manager.count({ where: { role: 'manager' } }),
      prisma.message.count(),
      prisma.message.count({ where: { sender: 'client', readAt: null } }),
    ]);

    // Клиенты, зарегистрированные за последние 24ч
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const newClientsToday = await prisma.user.count({
      where: { role: 'client', createdAt: { gte: oneDayAgo } },
    });

    res.json({
      totalClients,
      totalManagers,
      totalMessages,
      unreadMessages,
      newClientsToday,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка получения статистики' });
  }
});

module.exports = router;
