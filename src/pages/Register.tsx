import { useCallback, useEffect } from 'react';
import { Button, Card, Form, Input, Typography, message, Spin } from 'antd';
import { Link, useNavigate } from 'umi';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { bootstrapAuth, register } from '@/store/slices/authSlice';

export default function RegisterPage() {
  const nav = useNavigate();
  const dispatch = useAppDispatch();
  const { ready, token, user } = useAppSelector((s) => s.auth);

  useEffect(() => {
    dispatch(bootstrapAuth());
  }, [dispatch]);

  useEffect(() => {
    if (!ready) return;
    if (token && user) nav('/scheduling', { replace: true });
  }, [ready, token, user, nav]);

  const onFinish = useCallback(
    async (v: { username: string; password: string; confirm: string }) => {
      if (v.password !== v.confirm) {
        message.error('Mật khẩu xác nhận không khớp');
        return;
      }
      try {
        await dispatch(register({ username: v.username, password: v.password })).unwrap();
        message.success('Đăng ký thành công — đã đăng nhập');
        nav('/scheduling', { replace: true });
      } catch (e) {
        message.error(typeof e === 'string' ? e : 'Đăng ký thất bại');
      }
    },
    [dispatch, nav],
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
        background: 'linear-gradient(145deg, #fff7e6 0%, #e6fffb 45%, #fff 100%)',
        padding: 24,
      }}
    >
      <Card style={{ width: 400, boxShadow: '0 8px 24px rgba(0,0,0,.08)' }} title="Đăng ký nhân viên">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Tài khoản mới có quyền <strong>nhân viên</strong> (bán vé, lên lịch, thống kê). Chỉ{' '}
          <strong>quản trị viên</strong> mới quản lý danh sách rạp và phim.
        </Typography.Paragraph>
        <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="username" label="Tên đăng nhập" rules={[{ required: true, min: 3 }]}>
            <Input autoComplete="username" />
          </Form.Item>
          <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, min: 4 }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="confirm" label="Xác nhận mật khẩu" rules={[{ required: true }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block size="large">
            Đăng ký
          </Button>
        </Form>
        <Typography.Paragraph style={{ marginBottom: 0, marginTop: 16 }}>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
