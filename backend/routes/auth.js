const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const prisma = require('../db');

// POST /api/auth/client — вход клиента (телефон + имя)
router.post('/client', async (req, res) => {
  const { phone, name } = req.body;
  if (!phone || !name) {
    return res.status(400).json({ error: 'Укажите телефон и имя' });
  }

  const cleanPhone = phone.replace(/\D/g, '');
  if (cleanPhone.length < 10) {
    return res.status(400).json({ error: 'Некорректный номер телефона' });
  }

  try {
    let user = await prisma.user.findUnique({ where: { phone: cleanPhone } });

    if (!user) {
      user = await prisma.user.create({
        data: { phone: cleanPhone, name: name.trim(), role: 'client', status: 'active' },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { name: name.trim() },
      });
    }

    const token = uuidv4();
    await prisma.session.create({
      data: { token, role: 'client', userId: user.id },
    });

    res.json({ token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// POST /api/auth/manager — вход менеджера/администратора
router.post('/manager', async (req, res) => {
  const { login, password } = req.body;
  if (!login || !password) {
    return res.status(400).json({ error: 'Укажите логин и пароль' });
  }

  try {
    const manager = await prisma.manager.findUnique({ where: { login } });
    if (!manager || manager.password !== password) {
      return res.status(401).json({ error: 'Неверный логин или пароль' });
    }

    const token = uuidv4();
    await prisma.session.create({
      data: { token, role: manager.role, name: manager.name, managerId: manager.id },
    });

    res.json({ token, user: { id: manager.id, name: manager.name, role: manager.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// GET /api/auth/me — текущий пользователь
router.get('/me', async (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Нет токена' });

  try {
    const session = await prisma.session.findUnique({ where: { token } });
    if (!session) return res.status(401).json({ error: 'Сессия не найдена' });

    if (session.role === 'manager' || session.role === 'admin') {
      const manager = await prisma.manager.findUnique({ where: { id: session.managerId } });
      if (!manager) return res.status(404).json({ error: 'Менеджер не найден' });
      return res.json({ id: manager.id, name: manager.name, role: manager.role });
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

    res.json({ id: user.id, name: user.name, phone: user.phone, role: user.role, status: user.status, offer: user.offer });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// Middleware: проверить токен и добавить session в req
const verifyToken = async (req, res, next) => {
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

module.exports = router;
module.exports.verifyToken = verifyToken;
