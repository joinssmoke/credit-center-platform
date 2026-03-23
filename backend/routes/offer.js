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

// Утилита: парсим offer из JSON-строки User.offer
function parseOffer(user) {
  if (!user || !user.offer) return null;
  try {
    const data = typeof user.offer === 'string' ? JSON.parse(user.offer) : user.offer;
    return {
      id: data.id || user.id,
      clientId: user.id,
      status: data.status || 'draft',
      amount: data.amount || 0,
      term: data.term || 0,
      rate: data.rate || 0,
      monthlyPayment: data.monthlyPayment || 0,
      comment: data.comment || '',
      createdAt: data.createdAt || user.createdAt,
      updatedAt: data.updatedAt || user.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

// GET /api/offer/:targetId — получить оффер клиента
router.get('/offer/:targetId', auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.targetId } });
    if (!user) return res.status(404).json({ error: 'Клиент не найден' });
    const offer = parseOffer(user);
    if (!offer) return res.json(null);
    res.json(offer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка получения оффера' });
  }
});

// POST /api/offer — создать оффер
router.post('/offer', auth, async (req, res) => {
  if (req.session.role === 'client') return res.status(403).json({ error: 'Доступ запрещён' });
  try {
    const { clientId, amount, term, rate, monthlyPayment, comment, status } = req.body;
    if (!clientId) return res.status(400).json({ error: 'clientId обязателен' });

    const now = new Date().toISOString();
    const offerData = {
      id: `offer_${Date.now()}`,
      status: status || 'draft',
      amount: amount || 0,
      term: term || 0,
      rate: rate || 0,
      monthlyPayment: monthlyPayment || 0,
      comment: comment || '',
      createdAt: now,
      updatedAt: now,
    };

    const user = await prisma.user.update({
      where: { id: clientId },
      data: { offer: JSON.stringify(offerData) },
    });

    res.status(201).json({ ...offerData, clientId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка создания оффера' });
  }
});

// PUT /api/offer/:id — обновить оффер
router.put('/offer/:id', auth, async (req, res) => {
  if (req.session.role === 'client') return res.status(403).json({ error: 'Доступ запрещён' });
  try {
    const { clientId, amount, term, rate, monthlyPayment, comment, status } = req.body;
    const targetClientId = clientId || req.params.id;

    const user = await prisma.user.findUnique({ where: { id: targetClientId } });
    if (!user) return res.status(404).json({ error: 'Клиент не найден' });

    // Текущий оффер или пустой
    let current = {};
    if (user.offer) {
      try { current = JSON.parse(user.offer); } catch {}
    }

    const now = new Date().toISOString();
    const updated = {
      ...current,
      id: current.id || req.params.id,
      status: status !== undefined ? status : current.status || 'draft',
      amount: amount !== undefined ? amount : current.amount || 0,
      term: term !== undefined ? term : current.term || 0,
      rate: rate !== undefined ? rate : current.rate || 0,
      monthlyPayment: monthlyPayment !== undefined ? monthlyPayment : current.monthlyPayment || 0,
      comment: comment !== undefined ? comment : current.comment || '',
      createdAt: current.createdAt || now,
      updatedAt: now,
    };

    await prisma.user.update({
      where: { id: targetClientId },
      data: { offer: JSON.stringify(updated) },
    });

    res.json({ ...updated, clientId: targetClientId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка обновления оффера' });
  }
});

module.exports = router;
