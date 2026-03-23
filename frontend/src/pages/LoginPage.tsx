import React, { useState, FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import './LoginPage.css';

interface Props {
  mode?: 'client' | 'manager' | 'admin';
}

export default function LoginPage({ mode = 'client' }: Props) {
  const { login, loginManager } = useAuth();

  const isStaff = mode === 'manager' || mode === 'admin';

  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [loginStr, setLoginStr] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const formatPhone = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (!digits) return '';
    if (digits.length <= 1) return `+7`;
    const rest = digits.slice(1);
    let formatted = '+7';
    if (rest.length > 0) formatted += ` (${rest.slice(0, 3)}`;
    if (rest.length >= 3) formatted += `) ${rest.slice(3, 6)}`;
    if (rest.length >= 6) formatted += `-${rest.slice(6, 8)}`;
    if (rest.length >= 8) formatted += `-${rest.slice(8, 10)}`;
    return formatted;
  };

  const handleClientSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const rawPhone = phone.replace(/\D/g, '');
    if (rawPhone.length < 11) {
      setError('Введите корректный номер телефона');
      return;
    }
    if (!name.trim() || name.trim().length < 2) {
      setError('Введите ваше имя');
      return;
    }
    setLoading(true);
    try {
      await login(phone, name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка входа');
    } finally {
      setLoading(false);
    }
  };

  const handleStaffSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!loginStr.trim()) { setError('Введите логин'); return; }
    if (!password) { setError('Введите пароль'); return; }
    setLoading(true);
    try {
      await loginManager(loginStr.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Неверный логин или пароль');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-logo-block">
        <div className="login-logo-icon">🏦</div>
        <h1 className="login-title">Центр Кредитования</h1>
        <p className="login-subtitle">
          {mode === 'admin' ? 'Панель администратора' : mode === 'manager' ? 'Панель менеджера' : 'Личный кабинет клиента'}
        </p>
      </div>

      <div className="login-card card">
        {!isStaff ? (
          <form className="login-form fade-in" onSubmit={handleClientSubmit}>
            <p className="login-description">
              Введите ваш номер телефона и имя для доступа к личному кабинету.
              Если вы уже подавали заявку — ваши данные будут загружены автоматически.
            </p>

            <div className="form-group">
              <label className="label">Номер телефона</label>
              <input
                className="input-field"
                type="tel"
                placeholder="+7 (___) ___-__-__"
                value={phone}
                onChange={e => { setPhone(formatPhone(e.target.value)); setError(''); }}
                autoFocus
                autoComplete="tel"
              />
            </div>

            <div className="form-group">
              <label className="label">Ваше имя</label>
              <input
                className="input-field"
                type="text"
                placeholder="Иван Петров"
                value={name}
                onChange={e => { setName(e.target.value); setError(''); }}
                autoComplete="name"
              />
            </div>

            {error && <div className="login-error">{error}</div>}

            <button className="btn btn-primary login-submit" type="submit" disabled={loading}>
              {loading ? (
                <><span className="spinner" style={{ borderTopColor: 'white' }} />Вход...</>
              ) : (
                'Войти в личный кабинет'
              )}
            </button>

            <p className="login-footer-note">
              Нажимая «Войти», вы соглашаетесь с условиями обработки персональных данных
            </p>
          </form>
        ) : (
          <form className="login-form fade-in" onSubmit={handleStaffSubmit}>
            <p className="login-description">
              {mode === 'admin'
                ? 'Вход для администратора системы.'
                : 'Панель менеджера — только для сотрудников Центра Кредитования.'}
            </p>

            <div className="form-group">
              <label className="label">Логин</label>
              <input
                className="input-field"
                type="text"
                placeholder="manager1"
                value={loginStr}
                onChange={e => { setLoginStr(e.target.value); setError(''); }}
                autoFocus
                autoComplete="username"
              />
            </div>

            <div className="form-group">
              <label className="label">Пароль</label>
              <input
                className="input-field"
                type="password"
                placeholder="Введите пароль"
                value={password}
                onChange={e => { setPassword(e.target.value); setError(''); }}
                autoComplete="current-password"
              />
            </div>

            {error && <div className="login-error">{error}</div>}

            <button className="btn btn-primary login-submit" type="submit" disabled={loading}>
              {loading ? (
                <><span className="spinner" style={{ borderTopColor: 'white' }} />Вход...</>
              ) : (
                mode === 'admin' ? 'Войти как администратор' : 'Войти как менеджер'
              )}
            </button>
          </form>
        )}
      </div>

      <p className="login-page-footer">
        © {new Date().getFullYear()} Центр Кредитования. Все права защищены.
      </p>
    </div>
  );
}
