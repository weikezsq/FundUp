/**
 * 认证页面 - 登录/注册
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthPage as AuthComponent } from '../components/AuthPage';

interface AuthPageProps {
  view: 'login' | 'register';
}

const AuthPage: React.FC<AuthPageProps> = ({ view }) => {
  const navigate = useNavigate();

  return (
    <AuthComponent
      view={view}
      onLogin={() => navigate('/')}
      onNavigateLogin={() => navigate('/login')}
      onNavigateRegister={() => navigate('/register')}
      onNavigateAgreement={(type) => navigate(`/agreement?type=${type}`)}
    />
  );
};

export default AuthPage;

