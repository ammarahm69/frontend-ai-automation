import { lazy, Suspense } from 'react';
import { ConfigProvider, Spin, theme } from 'antd';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider.jsx';

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const CustomerChatPage = lazy(() => import('./pages/CustomerChatPage.jsx'));

function PageLoading() {
  return <div className="app-loading"><Spin size="large" /></div>;
}

function ProtectedRoute({ children }) {
  const { admin, loading } = useAuth();
  if (loading) {
    return <div className="app-loading"><Spin size="large" /></div>;
  }
  return admin ? children : <Navigate to="/admin/login" replace />;
}

function AppRoutes() {
  const { admin } = useAuth();
  return (
    <Routes>
      <Route path="/" element={<Suspense fallback={<PageLoading />}><CustomerChatPage /></Suspense>} />
      <Route path="/admin/login" element={admin ? <Navigate to="/admin" replace /> : <Suspense fallback={<PageLoading />}><LoginPage /></Suspense>} />
      <Route path="/admin" element={<ProtectedRoute><Suspense fallback={<PageLoading />}><DashboardPage /></Suspense></ProtectedRoute>} />
      <Route path="/login" element={<Navigate to="/admin/login" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ConfigProvider
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: '#366b57',
          colorText: '#1e2d27',
          colorTextSecondary: '#75827c',
          colorBgLayout: '#f5f7f5',
          borderRadius: 12,
          fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        },
      }}
    >
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ConfigProvider>
  );
}
