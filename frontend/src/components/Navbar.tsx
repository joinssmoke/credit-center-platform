import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import './Navbar.css';

interface Props { isManager?: boolean; }

export default function Navbar({ isManager }: Props) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        {/* Logo */}
        <div className="navbar-logo" onClick={() => navigate(isManager ? '/manager' : '/')}>
          <div className="navbar-logo-icon">🏦</div>
          <div>
            <div className="navbar-logo-title">Кредитный центр</div>
            {isManager && <div className="navbar-logo-sub">Панель менеджера</div>}
          </div>
        </div>

        {/* Nav links — desktop */}
        {!isManager && (
          <nav className="navbar-links">
            <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
              🏠 Главная
            </NavLink>
            <NavLink to="/chat" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
              💬 Чат
            </NavLink>
            <NavLink to="/docs" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
              📄 Документы
            </NavLink>
            <NavLink to="/offer" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
              ✅ Решение
            </NavLink>
          </nav>
        )}

        {/* User + logout */}
        <div className="navbar-right">
          <div className="navbar-user" onClick={() => setMenuOpen((o) => !o)}>
            <div className="navbar-avatar">
              {user?.name?.charAt(0).toUpperCase() || '?'}
            </div>
            <span className="navbar-username">{user?.name || 'Пользователь'}</span>
            <span className="navbar-chevron">{menuOpen ? '▲' : '▼'}</span>
          </div>

          {menuOpen && (
            <div className="navbar-dropdown">
              {user?.phone && <div className="dropdown-phone">{user.phone}</div>}
              <button className="dropdown-logout" onClick={handleLogout}>
                🚪 Выйти
              </button>
            </div>
          )}
        </div>

        {/* Mobile hamburger */}
        <button className="navbar-hamburger" onClick={() => setMenuOpen((o) => !o)}>
          ☰
        </button>
      </div>

      {/* Mobile nav */}
      {menuOpen && !isManager && (
        <div className="navbar-mobile-menu">
          <NavLink to="/" end className="mobile-nav-link" onClick={() => setMenuOpen(false)}>🏠 Главная</NavLink>
          <NavLink to="/chat" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>💬 Чат</NavLink>
          <NavLink to="/docs" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>📄 Документы</NavLink>
          <NavLink to="/offer" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>✅ Решение</NavLink>
          <button className="mobile-nav-link mobile-logout" onClick={handleLogout}>🚪 Выйти</button>
        </div>
      )}
    </header>
  );
}
