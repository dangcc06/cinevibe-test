import {
  BarChartOutlined,
  CalendarOutlined,
  CoffeeOutlined,
  VideoCameraOutlined,
  HomeOutlined,
  LogoutOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Avatar, Button, Dropdown, Layout, Menu, Space, Tag, theme } from 'antd';
import { Outlet, useLocation, useNavigate } from 'umi';
import { useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { logout } from '@/store/slices/authSlice';

const { Header, Content } = Layout;

export default function BasicLayout() {
  const nav = useNavigate();
  const loc = useLocation();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  const menuItems = useMemo(() => {
    const base = [
      { key: '/scheduling', icon: <CalendarOutlined />, label: 'Lên lịch chiếu' },
      { key: '/tickets', icon: <ShoppingCartOutlined />, label: 'Bán vé' },
      { key: '/concessions', icon: <CoffeeOutlined />, label: 'Bán đồ ăn' },
      { key: '/stats', icon: <BarChartOutlined />, label: 'Thống kê doanh thu' },
    ];
    if (user?.role === 'admin') {
      base.push(
        { type: 'divider' as const, key: 'div-admin' },
        { key: '/admin/cinemas', icon: <HomeOutlined />, label: 'Quản lý rạp' },
        { key: '/admin/movies', icon: <VideoCameraOutlined />, label: 'Quản lý phim' },
      );
    }
    return base;
  }, [user?.role]);

  const selected = useMemo(() => {
    const p = loc.pathname;
    if (p.startsWith('/admin/cinemas')) return ['/admin/cinemas'];
    if (p.startsWith('/admin/movies')) return ['/admin/movies'];
    return [p];
  }, [loc.pathname]);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        className="cinema-navbar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          padding: '0 20px',
          gap: 12,
          background: 'linear-gradient(90deg, #001529 0%, #003a8c 55%, #1677ff 100%)',
          boxShadow: '0 2px 8px rgba(0,0,0,.15)',
        }}
      >
        <Space
          align="center"
          style={{ color: '#fff', fontWeight: 700, fontSize: 16, marginRight: 8, flexShrink: 0 }}
        >
          <TeamOutlined />
          Cinema Manager
        </Space>
        <Menu
          theme="dark"
          mode="horizontal"
          selectable
          selectedKeys={selected}
          items={menuItems}
          onClick={({ key }) => nav(key)}
          style={{
            flex: 1,
            minWidth: 0,
            borderBottom: 'none',
            background: 'transparent',
            lineHeight: '64px',
          }}
        />
        <Dropdown
          menu={{
            items: [
              {
                key: 'out',
                icon: <LogoutOutlined />,
                label: 'Đăng xuất',
                onClick: () => {
                  dispatch(logout());
                  nav('/login', { replace: true });
                },
              },
            ],
          }}
          placement="bottomRight"
        >
          <Button type="text" style={{ color: '#fff', height: 48 }}>
            <Space>
              <Avatar size="small" icon={<UserOutlined />} style={{ background: '#1677ff' }} />
              <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.username}
              </span>
              <Tag color={user?.role === 'admin' ? 'gold' : 'cyan'} style={{ margin: 0 }}>
                {user?.role === 'admin' ? 'Admin' : 'Nhân viên'}
              </Tag>
            </Space>
          </Button>
        </Dropdown>
      </Header>
      <Content style={{ margin: 20 }}>
        <div
          style={{
            padding: 24,
            minHeight: 360,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
            boxShadow: '0 1px 2px rgba(0,0,0,.03)',
          }}
        >
          <Outlet />
        </div>
      </Content>
    </Layout>
  );
}
