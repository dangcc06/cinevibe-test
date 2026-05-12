import { useCallback, useEffect } from 'react';
import { Button, Card, Form, Input, Typography, message, Spin } from 'antd';
import { Link, useNavigate, useSearchParams } from 'umi';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { bootstrapAuth, login } from '@/store/slices/authSlice';

export default function LoginPage() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const dispatch = useAppDispatch();
  const { ready, token, user } = useAppSelector((s) => s.auth);

  useEffect(() => {
    dispatch(bootstrapAuth());
  }, [dispatch]);

  useEffect(() => {
    if (!ready) return;
    if (token && user) {
      const r = params.get('redirect');
      nav(r && r.startsWith('/') ? r : '/scheduling', { replace: true });
    }
  }, [ready, token, user, nav, params]);

  const onFinish = useCallback(
    async (v: { username: string; password: string }) => {
      try {
        await dispatch(login(v)).unwrap();
        message.success('Đăng nhập thành công');
        const r = params.get('redirect');
        nav(r && r.startsWith('/') ? r : '/scheduling', { replace: true });
      } catch (e) {
        message.error(typeof e === 'string' ? e : 'Đăng nhập thất bại');
      }
    },
    [dispatch, nav, params],
  );

  if (!ready) {
    return <Spin size="large" style={{ display: 'block', margin: '40vh auto' }} />;
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(145deg, #e6f4ff 0%, #f9f0ff 50%, #fff 100%)',
        padding: 24,
      }}
    >
      <Card style={{ width: 400, boxShadow: '0 8px 24px rgba(0,0,0,.08)' }} title="Đăng nhập">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Tài khoản quản trị mặc định: <Typography.Text code>admin</Typography.Text> /{' '}
          <Typography.Text code>admin123</Typography.Text>
        </Typography.Paragraph>
        <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="username" label="Tên đăng nhập" rules={[{ required: true }]}>
            <Input autoComplete="username" />
          </Form.Item>
          <Form.Item name="password" label="Mật khẩu" rules={[{ required: true }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block size="large">
            Đăng nhập
          </Button>
        </Form>
        <Typography.Paragraph style={{ marginBottom: 0, marginTop: 16 }}>
          Chưa có tài khoản? <Link to="/register">Đăng ký nhân viên</Link>
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
