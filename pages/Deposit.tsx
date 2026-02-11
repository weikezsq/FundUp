/**
 * 充值页面
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { DepositPage as DepositComponent } from '../components/DepositPage';

const DepositPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <DepositComponent onBack={() => navigate(-1)} />
  );
};

export default DepositPage;

