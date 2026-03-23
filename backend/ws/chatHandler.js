const { v4: uuidv4 } = require('uuid');
const prisma = require('../db');
const { serializeJson, parseMessageFields } = require('../utils/jsonFields');

// Map: clientId -> Set of active WebSocket connections
const clientConnections = new Map();
// Set of active manager WebSocket connections
const managerConnections = new Set();

function broadcast(clientId, payload) {
  const data = JSON.stringify(payload);
  if (clientConnections.has(clientId)) {
    clientConnections.get(clientId).forEach(ws => {
      if (ws.readyState === 1) ws.send(data);
    });
  }
  managerConnections.forEach(ws => {
    if (ws.readyState === 1) ws.send(data);
  });
}

function initChatHandler(wss) {
  wss.on('connection', (ws) => {
    let userSession = null;
    let userClientId = null;

    ws.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      const { type, payload } = msg;

      // ==== AUTH ====
      if (type === 'auth') {
        try {
          const session = await prisma.session.findUnique({ where: { token: payload.token } });
          if (!session) {
            ws.send(JSON.stringify({ type: 'auth:error', payload: { error: 'Неверный токен' } }));
            return;
          }
          userSession = session;

          if (session.role === 'manager' || session.role === 'admin') {
            managerConnections.add(ws);
            ws.send(JSON.stringify({ type: 'auth:ok', payload: { role: session.role } }));
          } else {
            userClientId = session.userId;
            if (!clientConnections.has(userClientId)) clientConnections.set(userClientId, new Set());
            clientConnections.get(userClientId).add(ws);
            ws.send(JSON.stringify({ type: 'auth:ok', payload: { role: 'client', clientId: userClientId } }));
          }
        } catch (err) {
          console.error('WS auth error:', err);
        }
        return;
      }

      if (!userSession) {
        ws.send(JSON.stringify({ type: 'error', payload: { error: 'Не авторизован' } }));
        return;
      }

      const clientId = (userSession.role === 'client') ? userSession.userId : payload?.clientId;

      // ==== SEND MESSAGE ====
      if (type === 'message:send') {
        if (!clientId) return;
        try {
          const newMsg = await prisma.message.create({
            data: {
              clientId,
              sender: userSession.role === 'client' ? 'client' : 'manager',
              senderName: (userSession.role === 'manager' || userSession.role === 'admin') ? (userSession.name || null) : null,
              text: payload.text || '',
              file: serializeJson(payload.file),
              replyTo: serializeJson(payload.replyTo),
            },
          });
          broadcast(clientId, { type: 'message:new', payload: parseMessageFields(newMsg) });
        } catch (err) {
          console.error('WS message:send error:', err);
        }
        return;
      }

      // ==== EDIT MESSAGE ====
      if (type === 'message:edit') {
        try {
          const existing = await prisma.message.findUnique({ where: { id: payload.id } });
          if (!existing) return;
          const updated = await prisma.message.update({
            where: { id: payload.id },
            data: { text: payload.text, editedAt: new Date() },
          });
          broadcast(updated.clientId, { type: 'message:updated', payload: parseMessageFields(updated) });
        } catch (err) {
          console.error('WS message:edit error:', err);
        }
        return;
      }

      // ==== DELETE MESSAGE ====
      if (type === 'message:delete') {
        try {
          const existing = await prisma.message.findUnique({ where: { id: payload.id } });
          if (!existing) return;
          const affectedClientId = existing.clientId;
          await prisma.message.delete({ where: { id: payload.id } });
          broadcast(affectedClientId, { type: 'message:deleted', payload: { id: payload.id, clientId: affectedClientId } });
        } catch (err) {
          console.error('WS message:delete error:', err);
        }
        return;
      }

      // ==== TYPING ====
      if (type === 'typing') {
        if (!clientId) return;
        broadcast(clientId, { type: 'typing', payload: { clientId, sender: userSession.role } });
        return;
      }

      // ==== READ RECEIPT ====
      if (type === 'read:all') {
        if (!clientId) return;
        try {
          const senderToMark = userSession.role === 'client' ? 'manager' : 'client';
          const result = await prisma.message.updateMany({
            where: { clientId, sender: senderToMark, readAt: null },
            data: { readAt: new Date() },
          });
          if (result.count > 0) {
            broadcast(clientId, { type: 'read:updated', payload: { clientId } });
          }
        } catch (err) {
          console.error('WS read:all error:', err);
        }
        return;
      }
    });

    ws.on('close', () => {
      if (userSession?.role === 'manager' || userSession?.role === 'admin') {
        managerConnections.delete(ws);
      } else if (userClientId && clientConnections.has(userClientId)) {
        clientConnections.get(userClientId).delete(ws);
        if (clientConnections.get(userClientId).size === 0) {
          clientConnections.delete(userClientId);
        }
      }
    });

    ws.on('error', (err) => console.error('WS error:', err.message));
  });
}

module.exports = { initChatHandler };
