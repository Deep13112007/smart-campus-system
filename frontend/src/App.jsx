import React, { useState, useEffect, useCallback } from 'react';
import {
  api,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from './api/client';
import Layout from './components/Layout';
import DbStatusBanner from './components/DbStatusBanner';
import Toast from './components/Toast';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import StudentDashboardPage from './pages/StudentDashboardPage';
import StudentsPage from './pages/StudentsPage';
import FacultyPage from './pages/FacultyPage';
import DepartmentsPage from './pages/DepartmentsPage';
import CoursesEnrollmentsPage from './pages/CoursesEnrollmentsPage';
import AttendanceTrackerPage from './pages/AttendanceTrackerPage';
import RoomsTimetablePage from './pages/RoomsTimetablePage';
import NoticesPage from './pages/NoticesPage';
import LibraryPage from './pages/LibraryPage';
import DbmsRunnerPage from './pages/DbmsRunnerPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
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

  const handleLogout = useCallback(() => {
    setStoredToken('');
    setUser(null);
    setActiveTab('dashboard');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      handleLogout();
      notify('Session expired. Please sign in again.', 'error');
    });
  }, [handleLogout, notify]);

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
            error: err.message || 'Backend API unreachable',
          },
        });
      }
    }
  }, []);

  useEffect(() => {
    checkHealth();
    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    api
      .getMe()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setStoredToken('');
        setUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, [checkHealth]);

  const handleAuthSuccess = (data) => {
    setStoredToken(data.token);
    setUser(data.user);
    setActiveTab('dashboard');
    notify(`Welcome, ${data.user.full_name}!`);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await checkHealth();
    setRefreshSignal((n) => n + 1);
    setTimeout(() => setRefreshing(false), 300);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300 text-sm">
        Initializing SmartCampus...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginPage onAuthSuccess={handleAuthSuccess} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':
        return user.role === 'student' ? (
          <StudentDashboardPage
            refreshSignal={refreshSignal}
            onNavigate={setActiveTab}
            onError={(msg) => notify(msg, 'error')}
          />
        ) : (
          <DashboardPage
            refreshSignal={refreshSignal}
            onNavigate={setActiveTab}
            onError={(msg) => notify(msg, 'error')}
          />
        );
      case 'students':
        return <StudentsPage user={user} refreshSignal={refreshSignal} notify={notify} />;
      case 'faculty':
        return <FacultyPage user={user} refreshSignal={refreshSignal} notify={notify} />;
      case 'departments':
        return <DepartmentsPage user={user} refreshSignal={refreshSignal} notify={notify} />;
      case 'courses':
        return <CoursesEnrollmentsPage user={user} refreshSignal={refreshSignal} notify={notify} />;
      case 'attendance':
        return <AttendanceTrackerPage user={user} refreshSignal={refreshSignal} notify={notify} />;
      case 'rooms':
        return <RoomsTimetablePage user={user} refreshSignal={refreshSignal} notify={notify} />;
      case 'notices':
        return <NoticesPage user={user} refreshSignal={refreshSignal} notify={notify} />;
      case 'library':
        return <LibraryPage user={user} refreshSignal={refreshSignal} notify={notify} />;
      case 'dbms':
        return <DbmsRunnerPage refreshSignal={refreshSignal} notify={notify} />;
      default:
        return null;
    }
  };

  return (
    <Layout
      user={user}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={handleLogout}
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
