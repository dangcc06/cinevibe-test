import { useState } from 'react';
import { Button, DatePicker, Drawer, Space, Table, Tabs, Typography, message } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import api from '@/services/api';

type MovieAgg = {
  movieId: string;
  movieTitle: string;
  tickets: number;
  revenue: number;
};

type CinemaAgg = {
  cinemaId: string;
  cinemaCode: string;
  cinemaName: string;
  tickets: number;
  revenue: number;
};

type ShowAgg = {
  showtimeId: string;
  startAt: string;
  roomId?: string;
  movieTitle?: string;
  tickets: number;
  revenue: number;
};

type InvRow = {
  id: string;
  customerName: string;
  paidAt: string;
  ticketCount: number;
  ticketTotal: number;
};

export default function RevenueStatsPage() {
  const [range, setRange] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(30, 'day').startOf('day'),
    dayjs().endOf('day'),
  ]);
  const [tab, setTab] = useState<'movie' | 'cinema'>('movie');
  const [movieRows, setMovieRows] = useState<MovieAgg[]>([]);
  const [cinemaRows, setCinemaRows] = useState<CinemaAgg[]>([]);
  const [loading, setLoading] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTitle, setDrawerTitle] = useState('');
  const [showRows, setShowRows] = useState<ShowAgg[]>([]);
  const [selectedCinemaId, setSelectedCinemaId] = useState<string | null>(null);

  const [invOpen, setInvOpen] = useState(false);
  const [invRows, setInvRows] = useState<InvRow[]>([]);
  const [invTitle, setInvTitle] = useState('');

  const fromIso = range[0].toISOString();
  const toIso = range[1].toISOString();

  const load = async () => {
    setLoading(true);
    try {
      const [mr, cr] = await Promise.all([
        api.get<MovieAgg[]>(`/stats/by-movie?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`),
        api.get<CinemaAgg[]>(
          `/stats/by-cinema?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`,
        ),
      ]);
      setMovieRows(mr.data);
      setCinemaRows(cr.data);
    } catch {
      message.error('Không tải được thống kê (kiểm tra server)');
    } finally {
      setLoading(false);
    }
  };

  const openMovieDetail = async (row: MovieAgg) => {
    setSelectedCinemaId(null);
    setDrawerTitle(`${row.movieTitle}`);
    setDrawerOpen(true);
    const res = await api.get<ShowAgg[]>(
      `/stats/movie/${row.movieId}/showtimes?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`,
    );
    setShowRows(res.data);
  };

  const openCinemaDetail = async (row: CinemaAgg) => {
    setSelectedCinemaId(row.cinemaId);
    setDrawerTitle(`${row.cinemaName}`);
    setDrawerOpen(true);
    const res = await api.get<ShowAgg[]>(
      `/stats/cinema/${row.cinemaId}/showtimes?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`,
    );
    setShowRows(res.data);
  };

  const openInvoices = async (st: ShowAgg) => {
    setInvTitle(dayjs(st.startAt).format('DD/MM/YYYY HH:mm'));
    const res = await api.get<InvRow[]>(`/stats/showtime/${st.showtimeId}/invoices`);
    setInvRows(res.data);
    setInvOpen(true);
  };

  const movieColumns = [
    { title: 'Mã', dataIndex: 'movieId', width: 80 },
    { title: 'Tên phim', dataIndex: 'movieTitle' },
    { title: 'Tổng vé', dataIndex: 'tickets', width: 100 },
    {
      title: 'Doanh thu',
      dataIndex: 'revenue',
      render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
      sorter: (a: MovieAgg, b: MovieAgg) => a.revenue - b.revenue,
      defaultSortOrder: 'descend' as const,
    },
  ];

  const cinemaColumns = [
    { title: 'Mã', dataIndex: 'cinemaCode', width: 100 },
    { title: 'Rạp', dataIndex: 'cinemaName' },
    { title: 'Tổng vé', dataIndex: 'tickets', width: 100 },
    {
      title: 'Doanh thu',
      dataIndex: 'revenue',
      render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
      sorter: (a: CinemaAgg, b: CinemaAgg) => a.revenue - b.revenue,
      defaultSortOrder: 'descend' as const,
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        Thống kê doanh thu
      </Typography.Title>

      <Space wrap align="center">
        <DatePicker.RangePicker showTime value={range} onChange={(v) => v && setRange(v as [Dayjs, Dayjs])} />
        <Button type="primary" onClick={load} loading={loading}>
          Xem thống kê
        </Button>
      </Space>

      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k as 'movie' | 'cinema')}
        items={[
          {
            key: 'movie',
            label: 'Theo phim',
            children: (
              <Table
                rowKey="movieId"
                loading={loading}
                dataSource={movieRows}
                columns={movieColumns}
                onRow={(record) => ({
                  onClick: () => openMovieDetail(record),
                })}
              />
            ),
          },
          {
            key: 'cinema',
            label: 'Theo rạp',
            children: (
              <Table
                rowKey="cinemaId"
                loading={loading}
                dataSource={cinemaRows}
                columns={cinemaColumns}
                onRow={(record) => ({
                  onClick: () => openCinemaDetail(record),
                })}
              />
            ),
          },
        ]}
      />

      <Drawer
        width={640}
        title={`Chi tiết — ${drawerTitle}`}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <Typography.Text type="secondary">
          {selectedCinemaId
            ? 'Theo suất chiếu tại rạp (cũ → mới)'
            : 'Theo suất chiếu của phim (cũ → mới)'}
        </Typography.Text>
        <Table
          style={{ marginTop: 12 }}
          rowKey="showtimeId"
          dataSource={showRows}
          pagination={false}
          onRow={(record) => ({
            onClick: () => openInvoices(record),
          })}
          columns={
            selectedCinemaId
              ? [
                  {
                    title: 'Suất chiếu',
                    dataIndex: 'startAt',
                    render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm'),
                  },
                  { title: 'Phim', dataIndex: 'movieTitle' },
                  { title: 'Vé bán', dataIndex: 'tickets', width: 90 },
                  {
                    title: 'Thu',
                    dataIndex: 'revenue',
                    render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
                  },
                ]
              : [
                  {
                    title: 'Suất chiếu',
                    dataIndex: 'startAt',
                    render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm'),
                  },
                  { title: 'Vé bán', dataIndex: 'tickets', width: 90 },
                  {
                    title: 'Thu',
                    dataIndex: 'revenue',
                    render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
                  },
                ]
          }
        />
      </Drawer>

      <Drawer
        width={520}
        title={`Hóa đơn — ${invTitle}`}
        open={invOpen}
        onClose={() => setInvOpen(false)}
      >
        <Table
          rowKey="id"
          size="small"
          dataSource={invRows}
          columns={[
            { title: 'Mã HĐ', dataIndex: 'id', width: 140 },
            { title: 'Khách', dataIndex: 'customerName', ellipsis: true },
            { title: 'Vé', dataIndex: 'ticketCount', width: 60 },
            {
              title: 'Tiền vé (HĐ)',
              dataIndex: 'ticketTotal',
              render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
            },
            {
              title: 'Thanh toán',
              dataIndex: 'paidAt',
              render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm:ss'),
            },
          ]}
        />
      </Drawer>
    </Space>
  );
}
