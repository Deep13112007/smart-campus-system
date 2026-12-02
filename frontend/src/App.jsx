import React, { useState, useEffect, useCallback } from 'react';
import { api } from './api/client';
import Layout from './components/Layout';
import DbStatusBanner from './components/DbStatusBanner';
import Toast from './components/Toast';
import DashboardPage from './pages/DashboardPage';
import StudentsPage from './pages/StudentsPage';
import FacultyPage from './pages/FacultyPage';
import DepartmentsPage from './pages/DepartmentsPage';
import CoursesEnrollmentsPage from './pages/CoursesEnrollmentsPage';
import AttendanceTrackerPage from './pages/AttendanceTrackerPage';
import DbmsRunnerPage from './pages/DbmsRunnerPage';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const res = await api.getHealth();
      setHealth(res);
    } catch (err) {
      if (err.data?.database) {
        setHealth(err.data);
      } else {
        setHealth({
          status: 'degraded',
          database: {
            connected: false,
            error: err.message || 'Backend API unreachable on port 5000',
          },
        });
      }
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await checkHealth();
    setRefreshSignal((n) => n + 1);
    setTimeout(() => setRefreshing(false), 300);
  };

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardPage
            refreshSignal={refreshSignal}
            onNavigate={setActiveTab}
            onError={(msg) => notify(msg, 'error')}
          />
        );
      case 'students':
        return <StudentsPage refreshSignal={refreshSignal} notify={notify} />;
      case 'faculty':
        return <FacultyPage refreshSignal={refreshSignal} notify={notify} />;
      case 'departments':
        return <DepartmentsPage refreshSignal={refreshSignal} notify={notify} />;
      case 'courses':
        return <CoursesEnrollmentsPage refreshSignal={refreshSignal} notify={notify} />;
      case 'attendance':
        return <AttendanceTrackerPage refreshSignal={refreshSignal} notify={notify} />;
      case 'dbms':
        return <DbmsRunnerPage refreshSignal={refreshSignal} notify={notify} />;
      default:
        return null;
    }
  };

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      health={health}
      onRefresh={handleRefresh}
      refreshing={refreshing}
    >
      <DbStatusBanner health={health} onRetry={handleRefresh} />
      {renderPage()}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </Layout>
  );
}
