import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  FormEvent,
} from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWs } from '../contexts/WsContext';
import { Message, User } from '../types';
import './ChatPage.css';

interface Props {
  clientId?: string; // for manager: which client to chat with
}

export default function ChatPage({ clientId }: Props) {
  const { user, token, isManager } = useAuth();
  const ws = useWs();

  const targetClientId = clientId || user?.id || '';

  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [typingTimer, setTypingTimer] = useState<ReturnType<typeof setTimeout>>();
  const [clientInfo, setClientInfo] = useState<User | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load messages from API
  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/messages/${targetClientId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } finally {
      setLoading(false);
    }
  }, [targetClientId, token]);

  useEffect(() => {
    setLoading(true);
    fetchMessages();
  }, [fetchMessages]);

  // Load client info for manager
  useEffect(() => {
    if (isManager && clientId) {
      fetch(`/api/clients/${clientId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.ok ? r.json() : null)
        .then((d) => { if (d) setClientInfo(d); });
    }
  }, [isManager, clientId, token]);

  // Mark messages as read
  useEffect(() => {
    if (isManager && targetClientId) {
      ws.markReadAll(targetClientId);
    }
  }, [isManager, targetClientId, ws, messages]);

  // WebSocket subscriptions
  useEffect(() => {
    const unsubs = [
      ws.onNewMessage((msg) => {
        if (msg.clientId === targetClientId) {
          setMessages((prev) => {
            if (prev.find((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
        }
      }),
      ws.onMessageUpdated((msg) => {
        if (msg.clientId === targetClientId) {
          setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
        }
      }),
      ws.onMessageDeleted(({ id, clientId: cId }) => {
        if (cId === targetClientId) {
          setMessages((prev) => prev.filter((m) => m.id !== id));
        }
      }),
      ws.onTyping(({ clientId: cId, sender }) => {
        if (cId === targetClientId && sender !== (isManager ? 'manager' : 'client')) {
          setIsTyping(true);
          clearTimeout(typingTimer);
          setTypingTimer(setTimeout(() => setIsTyping(false), 3000));
        }
      }),
      ws.onReadUpdated(({ clientId: cId }) => {
        if (cId === targetClientId && !isManager) {
          setMessages((prev) =>
            prev.map((m) => (m.sender === 'client' ? { ...m, read: true } : m))
          );
        }
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [ws, targetClientId, isManager, typingTimer]);

  // Auto scroll on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleTyping = () => {
    ws.sendTyping(targetClientId);
  };

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim() && !uploading) return;
    if (!targetClientId) return;

    const msgText = text.trim();
    setText('');
    setReplyTo(null);

    ws.sendMessage(targetClientId, msgText, undefined, replyTo?.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('clientId', targetClientId);

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (res.ok) {
        const fileData = await res.json();
        ws.sendMessage(targetClientId, '', fileData, replyTo?.id);
        setReplyTo(null);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleEditStart = (msg: Message) => {
    setEditingId(msg.id);
    setEditText(msg.text);
  };

  const handleEditSubmit = (id: string) => {
    if (editText.trim()) {
      ws.editMessage(id, editText.trim());
    }
    setEditingId(null);
    setEditText('');
  };

  const handleDelete = (id: string) => {
    if (confirm('Удалить сообщение?')) {
      ws.deleteMessage(id);
    }
  };

  const formatTime = (ts: string) =>
    new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  const formatDate = (ts: string) =>
    new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

  // Group messages by date
  const grouped: { date: string; msgs: Message[] }[] = [];
  messages.forEach((msg) => {
    const d = formatDate(msg.createdAt);
    const last = grouped[grouped.length - 1];
    if (last && last.date === d) last.msgs.push(msg);
    else grouped.push({ date: d, msgs: [msg] });
  });

  const getReplyMsg = (id?: string) =>
    id ? messages.find((m) => m.id === id) : undefined;

  // Extract manager name from messages for client view
  const managerName = useMemo(() => {
    if (isManager) return '';
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'manager' && messages[i].senderName) {
        return messages[i].senderName!;
      }
    }
    return '';
  }, [messages, isManager]);

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Загрузка переписки...</span>
      </div>
    );
  }

  return (
    <div className={`chat-page ${!clientId ? 'chat-page-standalone' : ''}`}>
      {/* Chat header */}
      {!clientId && (
        <div className="chat-client-header card">
          <div className="chat-avatar">{managerName ? managerName.charAt(0) : 'М'}</div>
          <div>
            <div className="font-medium">{managerName || 'Менеджер'}</div>
            <div className="text-sm text-muted">Ваш персональный консультант</div>
          </div>
        </div>
      )}
      {isManager && clientInfo && (
        <div className="chat-client-header card">
          <div className="chat-avatar">{clientInfo.name.charAt(0)}</div>
          <div>
            <div className="font-medium">{clientInfo.name}</div>
            <div className="text-sm text-muted">{clientInfo.phone}</div>
          </div>
          <div className={`badge badge-${clientInfo.status === 'approved' ? 'green' : clientInfo.status === 'rejected' ? 'red' : 'yellow'} ml-auto`}>
            {clientInfo.status === 'approved' ? 'Одобрено' : clientInfo.status === 'rejected' ? 'Отказано' : 'В обработке'}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="chat-messages-wrap">
        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="chat-empty">
              <div className="chat-empty-icon">💬</div>
              <p>Начните диалог с менеджером</p>
              <p className="text-sm text-muted">Задайте любой вопрос по вашей заявке</p>
            </div>
          )}

          {grouped.map(({ date, msgs }) => (
            <div key={date}>
              <div className="chat-date-divider">
                <span>{date}</span>
              </div>

              {msgs.map((msg) => {
                const isOwn = isManager
                  ? msg.sender === 'manager'
                  : msg.sender === 'client';
                const replyMsg = getReplyMsg(msg.replyTo ?? undefined);

                return (
                  <div
                    key={msg.id}
                    className={`chat-msg-wrap ${isOwn ? 'chat-msg-own' : 'chat-msg-other'}`}
                  >
                    <div className={`chat-bubble ${isOwn ? 'bubble-own' : 'bubble-other'}`}>
                      {/* Reply */}
                      {replyMsg && (
                        <div className="chat-reply-preview">
                          <span className="chat-reply-author">
                            {replyMsg.sender === 'manager' ? (replyMsg.senderName || 'Менеджер') : 'Вы'}
                          </span>
                          <span className="chat-reply-text">
                            {replyMsg.text || '📎 Файл'}
                          </span>
                        </div>
                      )}

                      {/* Edit mode */}
                      {editingId === msg.id ? (
                        <div className="chat-edit-form">
                          <textarea
                            className="input-field"
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            rows={2}
                            autoFocus
                          />
                          <div className="chat-edit-actions">
                            <button
                              className="btn btn-sm"
                              onClick={() => setEditingId(null)}
                            >Отмена</button>
                            <button
                              className="btn btn-sm btn-primary"
                              onClick={() => handleEditSubmit(msg.id)}
                            >Сохранить</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* File */}
                          {msg.file && (
                            <a
                              href={msg.file.url}
                              target="_blank"
                              rel="noreferrer"
                              className="chat-file"
                            >
                              {msg.file.type?.startsWith('image/') ? (
                                <img src={msg.file.url} alt={msg.file.name} className="chat-image" />
                              ) : (
                                <>
                                  <span className="chat-file-icon">📎</span>
                                  <span className="chat-file-name">{msg.file.name}</span>
                                </>
                              )}
                            </a>
                          )}

                          {/* Text */}
                          {msg.text && (
                            <p className="chat-text">{msg.text}</p>
                          )}
                        </>
                      )}

                      {/* Footer */}
                      <div className="chat-bubble-footer">
                        <span className="chat-time">{formatTime(msg.createdAt)}</span>
                        {msg.editedAt && <span className="chat-edited">ред.</span>}
                        {isOwn && !isManager && (
                          <span className="chat-read">{msg.read ? '✓✓' : '✓'}</span>
                        )}
                      </div>

                      {/* Actions (manager only or own messages for clients) */}
                      {(isManager || (isOwn && !isManager)) && editingId !== msg.id && (
                        <div className="chat-actions">
                          <button
                            className="chat-action-btn"
                            title="Ответить"
                            onClick={() => setReplyTo(msg)}
                          >↩</button>
                          {(isManager || isOwn) && (
                            <>
                              {msg.text && (
                                <button
                                  className="chat-action-btn"
                                  title="Редактировать"
                                  onClick={() => handleEditStart(msg)}
                                >✏️</button>
                              )}
                              <button
                                className="chat-action-btn chat-action-del"
                                title="Удалить"
                                onClick={() => handleDelete(msg.id)}
                              >🗑</button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

          {/* Typing indicator */}
          {isTyping && (
            <div className="chat-msg-wrap chat-msg-other">
              <div className="chat-bubble bubble-other chat-typing">
                <span/><span/><span/>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Reply banner */}
      {replyTo && (
        <div className="chat-reply-banner">
          <div className="chat-reply-banner-content">
            <span className="chat-reply-banner-label">Ответ на:</span>
            <span className="chat-reply-banner-text">
              {replyTo.text || '📎 Файл'}
            </span>
          </div>
          <button onClick={() => setReplyTo(null)} className="chat-reply-cancel">✕</button>
        </div>
      )}

      {/* Input */}
      <form className="chat-input-bar" onSubmit={handleSend}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
          className="hidden"
          onChange={handleFileUpload}
        />
        <button
          type="button"
          className="chat-attach-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          title="Прикрепить файл"
        >
          {uploading ? <span className="spinner" /> : '📎'}
        </button>

        <textarea
          ref={textareaRef}
          className="chat-textarea"
          placeholder="Напишите сообщение..."
          value={text}
          onChange={(e) => { setText(e.target.value); handleTyping(); }}
          onKeyDown={handleKeyDown}
          rows={1}
        />

        <button
          type="submit"
          className="btn btn-primary chat-send-btn"
          disabled={!text.trim() && !uploading}
        >
          ➤
        </button>
      </form>
    </div>
  );
}
