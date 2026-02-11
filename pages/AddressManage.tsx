/**
 * 地址管理页面
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AddressManagePage } from '../components/AddressManagePage';

const AddressManage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <AddressManagePage onBack={() => navigate(-1)} />
  );
};

export default AddressManage;

