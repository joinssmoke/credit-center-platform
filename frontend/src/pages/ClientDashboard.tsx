import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { User } from '../types';
import './ClientDashboard.css';

export default function ClientDashboard() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [clientData, setClientData] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) setClientData(await res.json());
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [token]);

  const data = clientData || user;

  const statusLabel: Record<string, { label: string; badge: string; icon: string }> = {
    active: { label: 'Заявка в обработке', badge: 'badge-yellow', icon: '⏳' },
    processing: { label: 'Рассматривается', badge: 'badge-blue', icon: '🔄' },
    approved: { label: 'Одобрено', badge: 'badge-green', icon: '✅' },
    rejected: { label: 'Отказано', badge: 'badge-red', icon: '❌' },
  };
  const st = statusLabel[data?.status || 'active'];

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Загрузка данных...</span>
      </div>
    );
  }

  return (
    <div className="client-dashboard fade-in">
      {/* Приветствие */}
      <div className="greeting-block">
        <div className="greeting-avatar">
          {data?.name?.charAt(0)?.toUpperCase() || '?'}
        </div>
        <div>
          <h2 className="greeting-name">Здравствуйте, {data?.name?.split(' ')[0]}!</h2>
          <p className="text-sm text-muted">Добро пожаловать в личный кабинет</p>
        </div>
        {st && (
          <div className={`badge ${st.badge} greeting-status`}>
            {st.icon} {st.label}
          </div>
        )}
      </div>

      {/* Карточки разделов */}
      <div className="dashboard-grid">
        <button className="dash-card" onClick={() => navigate('/chat')}>
          <div className="dash-card-icon">💬</div>
          <div className="dash-card-content">
            <h3>Чат с менеджером</h3>
            <p>Задайте вопросы, получите консультацию</p>
          </div>
          <div className="dash-card-arrow">→</div>
        </button>

        <button className="dash-card" onClick={() => navigate('/docs')}>
          <div className="dash-card-icon">📋</div>
          <div className="dash-card-content">
            <h3>Мои документы</h3>
            <p>Загруженные файлы и справки</p>
          </div>
          <div className="dash-card-arrow">→</div>
        </button>

        <button
          className={`dash-card ${data?.offer ? 'dash-card-highlight' : ''}`}
          onClick={() => navigate('/offer')}
        >
          <div className="dash-card-icon">📊</div>
          <div className="dash-card-content">
            <h3>Моё предложение</h3>
            {data?.offer ? (
              <p className="text-success font-medium">
                {data.offer.amount.toLocaleString('ru-RU')} ₽ — {data.offer.rate}% годовых
              </p>
            ) : (
              <p>Решение по заявке</p>
            )}
          </div>
          <div className="dash-card-arrow">→</div>
        </button>
      </div>

      {/* Инфо блок */}
      <div className="info-block card">
        <h3 className="info-title">Ваши данные</h3>
        <div className="info-grid">
          <div className="info-item">
            <span className="info-label">Имя</span>
            <span className="info-value">{data?.name || '—'}</span>
          </div>
          <div className="info-item">
            <span className="info-label">Телефон</span>
            <span className="info-value">{data?.phone || '—'}</span>
          </div>
          <div className="info-item">
            <span className="info-label">Статус заявки</span>
            <span className="info-value">
              {st ? (
                <span className={`badge ${st.badge}`}>{st.label}</span>
              ) : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Инфо-баннер безопасности */}
      <div className="security-banner">
        <span className="security-icon">🔒</span>
        <span>Все данные зашифрованы и защищены. Мы никогда не запрашиваем SMS-коды или пароли.</span>
      </div>
    </div>
  );
}
