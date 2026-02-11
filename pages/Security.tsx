/**
 * 安全中心页面
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { SecurityPage as SecurityComponent } from '../components/SecurityPage';

const SecurityPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <SecurityComponent onBack={() => navigate(-1)} />
  );
};

export default SecurityPage;

