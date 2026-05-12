import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Spin } from 'antd';
import { Navigate, useLocation } from 'umi';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { bootstrapAuth } from '@/store/slices/authSlice';

export default function AuthWrapper({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { ready, token, user } = useAppSelector((s) => s.auth);
  const loc = useLocation();

  useEffect(() => {
    dispatch(bootstrapAuth());
  }, [dispatch]);

  if (!ready) {
    return <Spin size="large" tip="Đang kiểm tra phiên đăng nhập…" style={{ display: 'block', margin: '28vh auto' }} />;
  }

  if (!token || !user) {
    const to = `/login?redirect=${encodeURIComponent(loc.pathname + loc.search)}`;
    return <Navigate to={to} replace />;
  }

  return <>{children}</>;
}
