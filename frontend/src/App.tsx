import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { WsProvider } from './contexts/WsContext';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import ClientDashboard from './pages/ClientDashboard';
import ChatPage from './pages/ChatPage';
import DocsPage from './pages/DocsPage';
import OfferPage from './pages/OfferPage';
import ManagerDashboard from './pages/ManagerDashboard';
import ManagerClientView from './pages/ManagerClientView';
import AdminDashboard from './pages/AdminDashboard';

function ClientRoutes() {
  return (
    <>
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<ClientDashboard />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/offer" element={<OfferPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}

function ManagerRoutes() {
  return (
    <>
      <Navbar isManager />
      <main className="main-content">
        <Routes>
          <Route path="/manager" element={<ManagerDashboard />} />
          <Route path="/manager/client/:clientId" element={<ManagerClientView />} />
          <Route path="*" element={<Navigate to="/manager" replace />} />
        </Routes>
      </main>
    </>
  );
}

function AdminRoutes() {
  return (
    <Routes>
      <Route path="*" element={<AdminDashboard />} />
    </Routes>
  );
}

function AppRoutes() {
  const { user, token, isManager, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Загрузка...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/manager/login" element={<LoginPage mode="manager" />} />
        <Route path="/manager-login" element={<LoginPage mode="manager" />} />
        <Route path="/admin/login" element={<LoginPage mode="admin" />} />
        <Route path="/admin-login" element={<LoginPage mode="admin" />} />
        <Route path="*" element={<LoginPage mode="client" />} />
      </Routes>
    );
  }

  if (isAdmin) {
    return <AdminRoutes />;
  }

  return (
    <WsProvider token={token!}>
      {isManager ? <ManagerRoutes /> : <ClientRoutes />}
    </WsProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
