import { defineConfig } from 'umi';

export default defineConfig({
  npmClient: 'npm',
  plugins: ['@umijs/plugins/dist/antd'],
  antd: {},
  routes: [
    { path: '/login', layout: false, component: '@/pages/Login' },
    { path: '/register', layout: false, component: '@/pages/Register' },
    {
      path: '/',
      wrappers: ['@/wrappers/Auth'],
      routes: [
        {
          path: '/',
          component: '@/layouts/BasicLayout',
          routes: [
            { path: '/', redirect: '/scheduling' },
            { path: '/scheduling', name: 'Lên lịch chiếu', component: '@/pages/Scheduling' },
            { path: '/tickets', name: 'Bán vé', component: '@/pages/TicketSales' },
            { path: '/concessions', name: 'Bán đồ ăn', component: '@/pages/Concessions' },
            { path: '/stats', name: 'Thống kê doanh thu', component: '@/pages/RevenueStats' },
            { path: '/admin/cinemas', name: 'Quản lý rạp', component: '@/pages/AdminCinemas' },
            { path: '/admin/movies', name: 'Quản lý phim', component: '@/pages/AdminMovies' },
          ],
        },
      ],
    },
  ],
  proxy: {
    '/api': {
      target: 'http://127.0.0.1:3840',
      changeOrigin: true,
    },
  },
});
