/**
 * 个人中心页面
 */
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProfilePage as ProfileComponent } from '../components/ProfilePage';
import { useAuthStore } from '../store/useAuthStore';

const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { logout } = useAuthStore();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    // 初始化主题
    const isDark = document.documentElement.classList.contains('dark');
    setTheme(isDark ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(newTheme);
    localStorage.setItem('nova_theme', newTheme);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <ProfileComponent 
      onNavigate={(page) => navigate(`/${page}`)}
      onLogout={handleLogout}
      toggleTheme={toggleTheme}
      theme={theme}
    />
  );
};

export default ProfilePage;

