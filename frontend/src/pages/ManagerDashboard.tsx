import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useWs } from '../contexts/WsContext';
import './ManagerDashboard.css';

interface ClientSummary {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
  unreadCount: number;
  lastMessage?: string;
  lastMessageAt?: string;
  offerStatus?: 'approved' | 'rejected' | 'pending' | null;
}

export default function ManagerDashboard() {
  const { token } = useAuth();
  const ws = useWs();
  const navigate = useNavigate();

  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/manager/clients', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : [])
      .then((data) => { setClients(data); setLoading(false); });
  }, [token]);

  // WS: обновляем счётчик непрочитанных и lastMessage в реальном времени
  useEffect(() => {
    const unsub = ws.onNewMessage((msg) => {
      if (msg.sender === 'client') {
        setClients((prev) =>
          prev.map((c) =>
            c.id === msg.clientId
              ? {
                  ...c,
                  unreadCount: c.unreadCount + 1,
                  lastMessage: msg.text || (msg.file ? '📎 Файл' : ''),
                  lastMessageAt: msg.createdAt,
                }
              : c,
          ),
        );
      }
    });
    return () => unsub();
  }, [ws]);

  const filtered = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search),
  );

  const totalUnread = clients.reduce((s, c) => s + c.unreadCount, 0);

  const offerBadge = (status?: string | null) => {
    if (!status) return null;
    const map: Record<string, { label: string; cls: string }> = {
      approved: { label: '✅ Одобрено', cls: 'badge-green' },
      rejected: { label: '❌ Отказано', cls: 'badge-red' },
      pending: { label: '⏳ Решение…', cls: 'badge-yellow' },
    };
    const b = map[status];
    return b ? <span className={`badge badge-sm ${b.cls}`}>{b.label}</span> : null;
  };

  const formatDate = (ts?: string) => {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Загрузка клиентов...</span>
      </div>
    );
  }

  return (
    <div className="manager-dashboard fade-in">
      {/* Header */}
      <div className="manager-header">
        <div>
          <h1 className="page-title">Клиенты</h1>
          <p className="text-sm text-muted">
            Всего: {clients.length}
            {totalUnread > 0 && <>, непрочитанных сообщений: <strong>{totalUnread}</strong></>}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="manager-search">
        <input
          type="text"
          className="input-field"
          placeholder="🔍 Поиск по имени или телефону..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="manager-empty card">
          <p>{search ? 'Клиенты не найдены' : 'Нет клиентов'}</p>
        </div>
      ) : (
        <div className="clients-list">
          {filtered.map((client) => (
            <div
              key={client.id}
              className={`client-row card ${client.unreadCount > 0 ? 'client-row-unread' : ''}`}
              onClick={() => navigate(`/manager/client/${client.id}`)}
            >
              {/* Avatar */}
              <div className="client-avatar">
                {client.name.charAt(0).toUpperCase()}
              </div>

              {/* Info */}
              <div className="client-info">
                <div className="client-name-row">
                  <span className="client-name">{client.name}</span>
                  {offerBadge(client.offerStatus)}
                  {client.unreadCount > 0 && (
                    <span className="unread-badge">{client.unreadCount}</span>
                  )}
                </div>
                <div className="client-phone">{client.phone}</div>
                {client.lastMessage && (
                  <div className="client-last-msg">{client.lastMessage}</div>
                )}
              </div>

              {/* Date */}
              <div className="client-date">
                {formatDate(client.lastMessageAt || client.createdAt)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
