import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWs } from '../contexts/WsContext';
import './OfferPage.css';

interface Offer {
  id: string;
  clientId: string;
  status: 'pending' | 'approved' | 'rejected';
  amount: number;
  term: number;
  rate: number;
  monthlyPayment: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

interface Props {
  clientId?: string;
}

export default function OfferPage({ clientId }: Props) {
  const { user, token, isManager } = useAuth();
  const ws = useWs();
  const targetId = clientId || user?.id || '';

  const [offer, setOffer] = useState<Offer | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<Offer>>({});
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    fetch(`/api/offer/${targetId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { setOffer(data); setLoading(false); });
  }, [targetId, token]);

  // WS: обновление предложения в реальном времени
  useEffect(() => {
    const unsub = ws.onOfferUpdated?.((data: Offer) => {
      if (data.clientId === targetId) {
        setOffer(data);
      }
    });
    return () => unsub?.();
  }, [ws, targetId]);

  const startEditing = () => {
    setForm(offer || {});
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const method = offer ? 'PUT' : 'POST';
      const url = offer ? `/api/offer/${offer.id}` : '/api/offer';
      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...form, clientId: targetId }),
      });
      if (res.ok) {
        const data = await res.json();
        setOffer(data);
        setEditing(false);
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const formatMoney = (n: number) =>
    n?.toLocaleString('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Загрузка предложения...</span>
      </div>
    );
  }

  // Client view: no offer yet
  if (!isManager && !offer) {
    return (
      <div className="offer-page fade-in">
        <div className="offer-pending card">
          <div className="offer-pending-icon">⏳</div>
          <h2>Решение ещё не принято</h2>
          <p>Ваша заявка находится на рассмотрении. Менеджер свяжется с вами в ближайшее время через чат.</p>
          <div className="offer-pending-steps">
            <div className="step step-done">✓ Заявка получена</div>
            <div className="step step-done">✓ Документы проверяются</div>
            <div className="step step-active">◉ Принятие решения</div>
            <div className="step">○ Получение средств</div>
          </div>
        </div>
      </div>
    );
  }

  // Manager: create form
  if (isManager && !offer && !editing) {
    return (
      <div className="offer-page fade-in">
        <div className="offer-empty card">
          <div className="offer-empty-icon">📋</div>
          <h3>Предложение не создано</h3>
          <p className="text-muted">Укажите условия кредита для клиента</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => { setForm({}); setEditing(true); }}>
            Создать предложение
          </button>
        </div>
      </div>
    );
  }

  // Manager edit form
  if (isManager && editing) {
    return (
      <div className="offer-page fade-in">
        <div className="offer-form card">
          <h2 className="section-title">{offer ? 'Редактировать предложение' : 'Новое предложение'}</h2>

          <div className="form-grid">
            <div className="form-group">
              <label>Решение</label>
              <select
                className="input-field"
                value={form.status || 'pending'}
                onChange={(e) => setForm({ ...form, status: e.target.value as Offer['status'] })}
              >
                <option value="pending">На рассмотрении</option>
                <option value="approved">Одобрено</option>
                <option value="rejected">Отказано</option>
              </select>
            </div>

            {form.status === 'approved' && (
              <>
                <div className="form-group">
                  <label>Сумма кредита (₽)</label>
                  <input
                    type="number" className="input-field" placeholder="500000"
                    value={form.amount || ''}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Срок (месяцы)</label>
                  <input
                    type="number" className="input-field" placeholder="24"
                    value={form.term || ''}
                    onChange={(e) => setForm({ ...form, term: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Ставка (% годовых)</label>
                  <input
                    type="number" step="0.1" className="input-field" placeholder="12.5"
                    value={form.rate || ''}
                    onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Ежемесячный платёж (₽)</label>
                  <input
                    type="number" className="input-field" placeholder="25000"
                    value={form.monthlyPayment || ''}
                    onChange={(e) => setForm({ ...form, monthlyPayment: Number(e.target.value) })}
                  />
                </div>
              </>
            )}

            <div className="form-group form-group-full">
              <label>Комментарий менеджера</label>
              <textarea
                className="input-field" rows={3} placeholder="Условия, причина отказа и т.д."
                value={form.comment || ''}
                onChange={(e) => setForm({ ...form, comment: e.target.value })}
              />
            </div>
          </div>

          <div className="flex gap-8 mt-16">
            <button className="btn btn-outline" onClick={() => setEditing(false)}>Отмена</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Display offer
  const statusMap = {
    approved: { label: 'Одобрено', cls: 'badge-green', icon: '✅' },
    rejected: { label: 'Отказано', cls: 'badge-red', icon: '❌' },
    pending: { label: 'На рассмотрении', cls: 'badge-yellow', icon: '⏳' },
  };
  const s = statusMap[offer!.status];

  return (
    <div className="offer-page fade-in">
      {savedSuccess && (
        <div className="alert alert-success">Предложение обновлено!</div>
      )}

      <div className="offer-card card">
        {/* Header */}
        <div className="offer-card-header">
          <div>
            <h2 className="page-title">Решение по заявке</h2>
            <p className="text-sm text-muted">
              Обновлено: {new Date(offer!.updatedAt).toLocaleDateString('ru-RU', {
                day: 'numeric', month: 'long', year: 'numeric',
              })}
            </p>
          </div>
          <div className={`badge badge-lg ${s.cls}`}>
            {s.icon} {s.label}
          </div>
        </div>

        {/* Conditions grid */}
        {offer!.status === 'approved' && (
          <div className="offer-terms">
            <div className="offer-term">
              <div className="offer-term-label">Сумма кредита</div>
              <div className="offer-term-value">{formatMoney(offer!.amount)}</div>
            </div>
            <div className="offer-term">
              <div className="offer-term-label">Срок</div>
              <div className="offer-term-value">{offer!.term} мес.</div>
            </div>
            <div className="offer-term">
              <div className="offer-term-label">Ставка</div>
              <div className="offer-term-value">{offer!.rate}% год.</div>
            </div>
            <div className="offer-term offer-term-highlight">
              <div className="offer-term-label">Ежемесячный платёж</div>
              <div className="offer-term-value">{formatMoney(offer!.monthlyPayment)}</div>
            </div>
          </div>
        )}

        {/* Comment */}
        {offer!.comment && (
          <div className="offer-comment">
            <div className="offer-comment-label">Комментарий менеджера</div>
            <p className="offer-comment-text">{offer!.comment}</p>
          </div>
        )}

        {/* CTA for approved (client) */}
        {!isManager && offer!.status === 'approved' && (
          <div className="offer-cta">
            <p className="text-sm text-muted">
              Для оформления свяжитесь с менеджером через чат или позвоните по телефону.
            </p>
          </div>
        )}

        {isManager && (
          <div className="mt-16">
            <button className="btn btn-outline" onClick={startEditing}>✏️ Редактировать</button>
          </div>
        )}
      </div>
    </div>
  );
}
