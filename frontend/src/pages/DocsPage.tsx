import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWs } from '../contexts/WsContext';
import { DocumentFile } from '../types';
import './DocsPage.css';

interface Props {
  clientId?: string; // for manager
}

export default function DocsPage({ clientId }: Props) {
  const { user, token, isManager } = useAuth();
  const ws = useWs();
  const targetId = clientId || user?.id || '';

  const [docs, setDocs] = useState<DocumentFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`/api/documents/${targetId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : [])
      .then((data) => { setDocs(data); setLoading(false); });
  }, [targetId, token]);

  // WS: новый документ прилетел через чат
  useEffect(() => {
    const unsub = ws.onNewMessage((msg) => {
      if (msg.clientId === targetId && msg.file) {
        setDocs((prev) => {
          if (prev.find((d) => d.id === (msg.file as DocumentFile)?.id)) return prev;
          return [{ ...msg.file!, id: msg.file!.id || msg.id, uploadedAt: msg.createdAt, uploadedBy: msg.sender } as DocumentFile, ...prev];
        });
      }
    });
    return () => unsub();
  }, [ws, targetId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('clientId', targetId);
      formData.append('docOnly', 'true');

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (res.ok) {
        const fileData: DocumentFile = await res.json();
        setDocs((prev) => [fileData, ...prev]);
      } else {
        setError('Ошибка при загрузке. Попробуйте снова.');
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (id: string) => {
    if (!isManager) return;
    if (!confirm('Удалить документ?')) return;
    const res = await fetch(`/api/documents/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setDocs((prev) => prev.filter((d) => d.id !== id));
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return '🖼️';
    if (type === 'application/pdf') return '📄';
    if (type.includes('word')) return '📝';
    if (type.includes('sheet') || type.includes('excel')) return '📊';
    return '📎';
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  const formatDate = (ts: string) =>
    new Date(ts).toLocaleDateString('ru-RU', {
      day: 'numeric', month: 'long', year: 'numeric',
    });

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Загрузка документов...</span>
      </div>
    );
  }

  return (
    <div className="docs-page fade-in">
      <div className="docs-header">
        <div>
          <h2 className="page-title">Мои документы</h2>
          <p className="text-sm text-muted">Загруженные файлы и справки по вашей заявке</p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
            className="hidden"
            onChange={handleUpload}
          />
          <button
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <><span className="spinner-sm" /> Загрузка...</>
            ) : (
              '+ Загрузить документ'
            )}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Инфо о принимаемых файлах */}
      <div className="docs-info-banner">
        <span>📋</span>
        <span>
          Принимаются: паспорт, справки о доходах, СНИЛС, трудовая книжка.
          Форматы: PDF, JPG, PNG, Word, Excel. Максимум 20 МБ.
        </span>
      </div>

      {/* Список документов */}
      {docs.length === 0 ? (
        <div className="docs-empty card">
          <div className="docs-empty-icon">📂</div>
          <h3>Документов нет</h3>
          <p className="text-muted">Загрузите необходимые документы для рассмотрения заявки</p>
          <button
            className="btn btn-primary"
            style={{ marginTop: 16 }}
            onClick={() => fileInputRef.current?.click()}
          >
            Загрузить первый документ
          </button>
        </div>
      ) : (
        <div className="docs-list">
          {docs.map((doc) => (
            <div key={doc.id} className="doc-item card">
              <div className="doc-icon">
                {doc.type?.startsWith('image/') ? (
                  <img src={doc.url} alt={doc.name} className="doc-thumbnail" />
                ) : (
                  <span className="doc-file-icon">{getFileIcon(doc.type || '')}</span>
                )}
              </div>
              <div className="doc-meta">
                <div className="doc-name">{doc.name}</div>
                <div className="doc-details">
                  <span>{formatSize(doc.size || 0)}</span>
                  <span>·</span>
                  <span>{formatDate(doc.uploadedAt || doc.url)}</span>
                  {doc.uploadedBy && (
                    <>
                      <span>·</span>
                      <span className={doc.uploadedBy === 'manager' ? 'text-blue' : 'text-muted'}>
                        {doc.uploadedBy === 'manager' ? 'от менеджера' : 'от вас'}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="doc-actions">
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm btn-outline"
                >
                  Открыть
                </a>
                {isManager && (
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(doc.id)}
                  >
                    Удалить
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
