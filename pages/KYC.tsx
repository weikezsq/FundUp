/**
 * KYC 身份认证页面
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { KYCPage as KYCComponent } from '../components/KYCPage';

const KYCPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <KYCComponent onBack={() => navigate(-1)} />
  );
};

export default KYCPage;

