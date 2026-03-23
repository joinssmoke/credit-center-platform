import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ChatPage from './ChatPage';
import DocsPage from './DocsPage';
import OfferPage from './OfferPage';
import './ManagerClientView.css';

const TABS = [
  { id: 'chat', label: '💬 Чат' },
  { id: 'docs', label: '📄 Документы' },
  { id: 'offer', label: '✅ Решение' },
];

export default function ManagerClientView() {
  const { clientId = '' } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'chat' | 'docs' | 'offer'>('chat');

  return (
    <div className="manager-client-view">
      {/* Back + header */}
      <div className="mcv-header">
        <button className="btn-back" onClick={() => navigate('/manager')}>
          ← Все клиенты
        </button>
        <h2 className="mcv-title">Клиент #{clientId.slice(0, 8)}</h2>
      </div>

      {/* Tabs */}
      <div className="mcv-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`mcv-tab ${activeTab === t.id ? 'mcv-tab-active' : ''}`}
            onClick={() => setActiveTab(t.id as typeof activeTab)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="mcv-content">
        {activeTab === 'chat' && <ChatPage clientId={clientId} />}
        {activeTab === 'docs' && <DocsPage clientId={clientId} />}
        {activeTab === 'offer' && <OfferPage clientId={clientId} />}
      </div>
    </div>
  );
}
