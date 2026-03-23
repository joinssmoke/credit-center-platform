import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { ManagerInfo, AdminClient, AdminStats } from '../types';
import './AdminDashboard.css';

const STATUS_MAP: Record<string, { label: string; emoji: string }> = {
  active: { label: 'Активный', emoji: '🟢' },
  processing: { label: 'В обработке', emoji: '🟡' },
  approved: { label: 'Одобрен', emoji: '✅' },
  rejected: { label: 'Отклонён', emoji: '🔴' },
};

export default function AdminDashboard() {
  const { token, user, logout } = useAuth();

  // Manager state
  const [managers, setManagers] = useState<ManagerInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ login: '', password: '', name: '' });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState('');

  // Clients & stats state
  const [clients, setClients] = useState<AdminClient[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [clientsLoading, setClientsLoading] = useState(true);
  const [clientFilter, setClientFilter] = useState('all');
  const [clientSearch, setClientSearch] = useState('');

  // Active tab state
  const [activeTab, setActiveTab] = useState<'overview' | 'managers' | 'clients'>('overview');

  const loadManagers = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/managers', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Ошибка загрузки');
      const data = await res.json();
      setManagers(data.filter((m: ManagerInfo) => m.role !== 'admin'));
    } catch {
      setError('Не удалось загрузить список менеджеров');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  const loadClientsAndStats = useCallback(async () => {
    if (!token) return;
    setClientsLoading(true);
    try {
      const [clientsRes, statsRes] = await Promise.all([
        fetch('/api/admin/clients', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (clientsRes.ok) setClients(await clientsRes.json());
      if (statsRes.ok) setStats(await statsRes.json());
    } catch {
      console.error('Ошибка загрузки клиентов/статистики');
    } finally {
      setClientsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadManagers();
    loadClientsAndStats();
  }, [loadManagers, loadClientsAndStats]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const handleCreateManager = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formData.login.trim() || !formData.password.trim() || !formData.name.trim()) {
      setFormError('Все поля обязательны');
      return;
    }
    setFormLoading(true);
    try {
      const res = await fetch('/api/admin/managers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const e = await res.json();
        throw new Error(e.error || 'Ошибка создания');
      }
      setFormData({ login: '', password: '', name: '' });
      setShowForm(false);
      showSuccess('Менеджер успешно создан');
      loadManagers();
    } catch (err: unknown) {
      setFormError((err as Error).message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteManager = async (id: string, name: string) => {
    if (!confirm(`Удалить менеджера «${name}»? Это действие необратимо.`)) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/managers/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const e = await res.json();
        throw new Error(e.error || 'Ошибка удаления');
      }
      showSuccess(`Менеджер «${name}» удалён`);
      setManagers(prev => prev.filter(m => m.id !== id));
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatDateShort = (iso?: string) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    });
  };

  const formatTimeAgo = (iso?: string) => {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'только что';
    if (mins < 60) return `${mins} мин. назад`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} ч. назад`;
    const days = Math.floor(hours / 24);
    return `${days} дн. назад`;
  };

  const filteredClients = clients.filter(c => {
    const matchFilter = clientFilter === 'all' || c.status === clientFilter;
    const matchSearch = clientSearch === '' ||
      c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
      c.phone.includes(clientSearch);
    return matchFilter && matchSearch;
  });

  return (
    <div className="admin-dashboard">
      {/* Header */}
      <header className="admin-header">
        <div className="admin-header-left">
          <div className="admin-logo">
            <span className="admin-logo-icon">🏦</span>
            <span className="admin-logo-text">Панель администратора</span>
          </div>
          <div className="admin-user-badge">
            <span className="admin-user-name">{user?.name}</span>
            <span className="admin-role-tag">Администратор</span>
          </div>
        </div>
        <button className="btn-logout" onClick={logout}>
          <span>⎋</span> Выйти
        </button>
      </header>

      {/* Tabs */}
      <nav className="admin-tabs">
        <button
          className={`admin-tab ${activeTab === 'overview' ? 'admin-tab--active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          📊 Обзор
        </button>
        <button
          className={`admin-tab ${activeTab === 'managers' ? 'admin-tab--active' : ''}`}
          onClick={() => setActiveTab('managers')}
        >
          👥 Менеджеры ({managers.length})
        </button>
        <button
          className={`admin-tab ${activeTab === 'clients' ? 'admin-tab--active' : ''}`}
          onClick={() => setActiveTab('clients')}
        >
          🧑‍💼 Клиенты ({clients.length})
        </button>
      </nav>

      <div className="admin-body">
        {/* Notifications */}
        {successMsg && (
          <div className="admin-alert admin-alert--success">
            <span>✅</span> {successMsg}
          </div>
        )}
        {error && (
          <div className="admin-alert admin-alert--error">
            <span>⚠️</span> {error}
            <button onClick={() => setError('')} className="alert-close">×</button>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: OVERVIEW */}
        {/* ========================================================= */}
        {activeTab === 'overview' && (
          <>
            {/* Stats Cards */}
            <div className="admin-stats">
              <div className="stat-card stat-card--primary">
                <div className="stat-icon">🧑‍💼</div>
                <div className="stat-content">
                  <div className="stat-value">{stats?.totalClients ?? '—'}</div>
                  <div className="stat-label">Всего клиентов</div>
                </div>
              </div>
              <div className="stat-card stat-card--success">
                <div className="stat-icon">🆕</div>
                <div className="stat-content">
                  <div className="stat-value">{stats?.newClientsToday ?? '—'}</div>
                  <div className="stat-label">Новых за 24ч</div>
                </div>
              </div>
              <div className="stat-card stat-card--info">
                <div className="stat-icon">👥</div>
                <div className="stat-content">
                  <div className="stat-value">{stats?.totalManagers ?? '—'}</div>
                  <div className="stat-label">Менеджеров</div>
                </div>
              </div>
              <div className="stat-card stat-card--warning">
                <div className="stat-icon">💬</div>
                <div className="stat-content">
                  <div className="stat-value">{stats?.totalMessages ?? '—'}</div>
                  <div className="stat-label">Всего сообщений</div>
                </div>
              </div>
              <div className="stat-card stat-card--danger">
                <div className="stat-icon">📩</div>
                <div className="stat-content">
                  <div className="stat-value">{stats?.unreadMessages ?? '—'}</div>
                  <div className="stat-label">Непрочитанных</div>
                </div>
              </div>
            </div>

            {/* Quick client summary */}
            <section className="admin-section">
              <div className="section-header">
                <div>
                  <h2 className="section-title">Последние клиенты</h2>
                  <p className="section-subtitle">Недавно зарегистрированные клиенты</p>
                </div>
                <button className="btn-secondary" onClick={() => setActiveTab('clients')}>
                  Все клиенты →
                </button>
              </div>
              {clientsLoading ? (
                <div className="loading-block">
                  <div className="spinner" />
                  <span>Загрузка...</span>
                </div>
              ) : clients.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📭</div>
                  <p className="empty-title">Нет клиентов</p>
                  <p className="empty-sub">Клиенты появятся после регистрации на платформе</p>
                </div>
              ) : (
                <div className="managers-table-wrap">
                  <table className="managers-table">
                    <thead>
                      <tr>
                        <th>Клиент</th>
                        <th>Телефон</th>
                        <th>Статус</th>
                        <th>Сообщ.</th>
                        <th>Непрочит.</th>
                        <th>Менеджер</th>
                        <th>Регистрация</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clients.slice(0, 5).map(c => (
                        <tr key={c.id}>
                          <td>
                            <div className="manager-name-cell">
                              <div className="manager-avatar manager-avatar--client">
                                {c.name.charAt(0).toUpperCase()}
                              </div>
                              <span className="manager-name">{c.name}</span>
                            </div>
                          </td>
                          <td className="client-phone">{c.phone}</td>
                          <td>
                            <span className={`status-badge status-badge--${c.status}`}>
                              {STATUS_MAP[c.status]?.emoji} {STATUS_MAP[c.status]?.label || c.status}
                            </span>
                          </td>
                          <td className="text-center">{c.totalMessages}</td>
                          <td className="text-center">
                            {c.unreadCount > 0 ? (
                              <span className="unread-badge">{c.unreadCount}</span>
                            ) : '—'}
                          </td>
                          <td className="client-manager">{c.assignedManager || '—'}</td>
                          <td className="manager-date">{formatDateShort(c.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* ========================================================= */}
        {/* TAB: MANAGERS */}
        {/* ========================================================= */}
        {activeTab === 'managers' && (
          <section className="admin-section">
            <div className="section-header">
              <div>
                <h2 className="section-title">Менеджеры</h2>
                <p className="section-subtitle">Управление учётными записями сотрудников</p>
              </div>
              <button
                className="btn-primary"
                onClick={() => { setShowForm(!showForm); setFormError(''); setFormData({ login: '', password: '', name: '' }); }}
              >
                {showForm ? '✕ Отмена' : '+ Добавить менеджера'}
              </button>
            </div>

            {/* Create Form */}
            {showForm && (
              <div className="admin-form-card">
                <h3 className="form-title">Новый менеджер</h3>
                <form onSubmit={handleCreateManager} className="admin-form">
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Имя и фамилия</label>
                      <input
                        className="form-input"
                        placeholder="Иван Иванов"
                        value={formData.name}
                        onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Логин</label>
                      <input
                        className="form-input"
                        placeholder="manager1"
                        value={formData.login}
                        onChange={e => setFormData(p => ({ ...p, login: e.target.value.trim() }))}
                        autoComplete="username"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Пароль</label>
                      <input
                        className="form-input"
                        type="password"
                        placeholder="Минимум 4 символа"
                        value={formData.password}
                        onChange={e => setFormData(p => ({ ...p, password: e.target.value }))}
                        autoComplete="new-password"
                        required
                      />
                    </div>
                  </div>
                  {formError && <p className="form-error">{formError}</p>}
                  <div className="form-actions">
                    <button type="submit" className="btn-primary" disabled={formLoading}>
                      {formLoading ? 'Создание...' : 'Создать менеджера'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Managers List */}
            {isLoading ? (
              <div className="loading-block">
                <div className="spinner" />
                <span>Загрузка...</span>
              </div>
            ) : managers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">👤</div>
                <p className="empty-title">Нет менеджеров</p>
                <p className="empty-sub">Нажмите «Добавить менеджера», чтобы создать первого сотрудника</p>
              </div>
            ) : (
              <div className="managers-table-wrap">
                <table className="managers-table">
                  <thead>
                    <tr>
                      <th>Сотрудник</th>
                      <th>Логин</th>
                      <th>Дата добавления</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {managers.map(m => (
                      <tr key={m.id}>
                        <td>
                          <div className="manager-name-cell">
                            <div className="manager-avatar">
                              {m.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="manager-name">{m.name}</span>
                          </div>
                        </td>
                        <td>
                          <code className="manager-login">{m.login}</code>
                        </td>
                        <td className="manager-date">{formatDate(m.createdAt)}</td>
                        <td>
                          <button
                            className="btn-danger-sm"
                            onClick={() => handleDeleteManager(m.id, m.name)}
                            disabled={deletingId === m.id}
                          >
                            {deletingId === m.id ? '...' : 'Удалить'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Credentials hint */}
            <div className="hint-card" style={{ marginTop: '1.5rem' }}>
              <div className="hint-icon">💡</div>
              <div>
                <p className="hint-title">Вход для менеджеров</p>
                <p className="hint-text">
                  Менеджеры входят через страницу{' '}
                  <strong>/manager/login</strong> по логину и паролю,
                  которые вы здесь устанавливаете.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ========================================================= */}
        {/* TAB: CLIENTS */}
        {/* ========================================================= */}
        {activeTab === 'clients' && (
          <section className="admin-section">
            <div className="section-header">
              <div>
                <h2 className="section-title">Все клиенты</h2>
                <p className="section-subtitle">Полный список клиентов платформы</p>
              </div>
              <button className="btn-secondary" onClick={() => loadClientsAndStats()}>
                🔄 Обновить
              </button>
            </div>

            {/* Filters */}
            <div className="client-filters">
              <div className="filter-search">
                <input
                  type="text"
                  className="form-input"
                  placeholder="🔍 Поиск по имени или телефону..."
                  value={clientSearch}
                  onChange={e => setClientSearch(e.target.value)}
                />
              </div>
              <div className="filter-buttons">
                {[
                  { key: 'all', label: 'Все' },
                  { key: 'active', label: '🟢 Активные' },
                  { key: 'processing', label: '🟡 В обработке' },
                  { key: 'approved', label: '✅ Одобренные' },
                  { key: 'rejected', label: '🔴 Отклонённые' },
                ].map(f => (
                  <button
                    key={f.key}
                    className={`filter-btn ${clientFilter === f.key ? 'filter-btn--active' : ''}`}
                    onClick={() => setClientFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {clientsLoading ? (
              <div className="loading-block">
                <div className="spinner" />
                <span>Загрузка...</span>
              </div>
            ) : filteredClients.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📭</div>
                <p className="empty-title">Нет клиентов</p>
                <p className="empty-sub">
                  {clientSearch || clientFilter !== 'all'
                    ? 'Попробуйте изменить фильтры'
                    : 'Клиенты появятся после регистрации'}
                </p>
              </div>
            ) : (
              <div className="managers-table-wrap">
                <table className="managers-table clients-table">
                  <thead>
                    <tr>
                      <th>Клиент</th>
                      <th>Телефон</th>
                      <th>Статус</th>
                      <th>Сообщений</th>
                      <th>Непрочит.</th>
                      <th>Менеджер</th>
                      <th>Послед. сообщ.</th>
                      <th>Регистрация</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClients.map(c => (
                      <tr key={c.id} className={c.unreadCount > 0 ? 'row-unread' : ''}>
                        <td>
                          <div className="manager-name-cell">
                            <div className="manager-avatar manager-avatar--client">
                              {c.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="manager-name">{c.name}</span>
                          </div>
                        </td>
                        <td className="client-phone">{c.phone}</td>
                        <td>
                          <span className={`status-badge status-badge--${c.status}`}>
                            {STATUS_MAP[c.status]?.emoji} {STATUS_MAP[c.status]?.label || c.status}
                          </span>
                        </td>
                        <td className="text-center">{c.totalMessages}</td>
                        <td className="text-center">
                          {c.unreadCount > 0 ? (
                            <span className="unread-badge">{c.unreadCount}</span>
                          ) : '—'}
                        </td>
                        <td className="client-manager">{c.assignedManager || '—'}</td>
                        <td className="client-last-msg">
                          {c.lastMessage ? (
                            <span title={c.lastMessage}>
                              {formatTimeAgo(c.lastMessageAt || c.createdAt)}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="manager-date">{formatDateShort(c.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="table-footer">
                  Показано {filteredClients.length} из {clients.length} клиентов
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
