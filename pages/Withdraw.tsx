/**
 * 提现页面
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import WithdrawPage from '../components/WithdrawPage';

const Withdraw: React.FC = () => {
  const navigate = useNavigate();
  
  return (
    <WithdrawPage 
      onBack={() => navigate(-1)} 
      onNavigateToAddressManage={() => navigate('/address-manage')}
    />
  );
};

export default Withdraw;

