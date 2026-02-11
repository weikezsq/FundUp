/**
 * 订单/资产页面
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AssetsPage as AssetsComponent } from '../components/AssetsPage';

const OrdersPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <AssetsComponent 
      onNavigate={(page) => navigate(`/${page}`)} 
    />
  );
};

export default OrdersPage;

