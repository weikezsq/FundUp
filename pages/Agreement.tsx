/**
 * 协议文章页面
 */
import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AgreementPage } from '../components/AgreementPage';

const Agreement: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const type = (searchParams.get('type') || 'privacy') as 'privacy' | 'terms' | 'about';

  return (
    <AgreementPage onBack={() => navigate(-1)} type={type} />
  );
};

export default Agreement;

