import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  DatePicker,
  Form,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Typography,
  message,
} from 'antd';
import dayjs from 'dayjs';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { createShowtime, fetchAll, updateSeatPrices } from '@/store/slices/cinemaSlice';
import type { Showtime } from '@/store/slices/cinemaSlice';

function seatLabels(count: number) {
  const perRow = 10;
  const seats: string[] = [];
  let n = 0;
  for (let r = 0; n < count; r += 1) {
    const letter = String.fromCharCode(65 + r);
    for (let c = 1; c <= perRow && n < count; c += 1) {
      seats.push(`${letter}${c}`);
      n += 1;
    }
  }
  return seats;
}

export default function SchedulingPage() {
  const dispatch = useAppDispatch();
  const { cinemas, rooms, movies, showtimes, loading, error } = useAppSelector((s) => s.cinema);
  const [form] = Form.useForm();
  const [pricingOpen, setPricingOpen] = useState(false);
  const [draftShow, setDraftShow] = useState<Showtime | null>(null);
  const [seatPriceForm, setSeatPriceForm] = useState<Record<string, number>>({});

  useEffect(() => {
    dispatch(fetchAll());
  }, [dispatch]);

  const roomOptions = useMemo(
    () =>
      rooms.map((r) => {
        const c = cinemas.find((x) => x.id === r.cinemaId);
        return { label: `${c?.name ?? ''} — ${r.code} (${r.seatCount} ghế)`, value: r.id };
      }),
    [rooms, cinemas],
  );

  const openPricing = (st: Showtime) => {
    setDraftShow(st);
    setSeatPriceForm({ ...st.seatPrices });
    setPricingOpen(true);
  };

  const onAddShowtime = async () => {
    try {
      const v = await form.validateFields();
      const startAt = (v.startAt as dayjs.Dayjs).toISOString();
      const res = await dispatch(
        createShowtime({
          movieId: v.movieId,
          roomId: v.roomId,
          startAt,
          defaultPrice: v.defaultPrice,
          seatPrices: {},
        }),
      ).unwrap();
      message.success('Đã tạo suất chiếu');
      openPricing(res);
      form.resetFields(['startAt']);
    } catch (e: unknown) {
      const err = e as { message?: string };
      message.error(err?.message || 'Không thể tạo suất (kiểm tra trùng giờ / API)');
    }
  };

  const onConfirmPricing = async () => {
    if (!draftShow) return;
    try {
      await dispatch(
        updateSeatPrices({ id: draftShow.id, seatPrices: seatPriceForm }),
      ).unwrap();
      message.success('Đã lưu giá vé theo ghế');
      setPricingOpen(false);
      setDraftShow(null);
    } catch {
      message.error('Lưu giá thất bại');
    }
  };

  const draftRoom = draftShow ? rooms.find((r) => r.id === draftShow.roomId) : undefined;
  const seatKeys = draftRoom ? seatLabels(draftRoom.seatCount) : [];

  const columns = [
    { title: 'Phim', dataIndex: 'movieTitle', key: 'm' },
    { title: 'Phòng', dataIndex: 'roomLabel', key: 'r' },
    { title: 'Giờ chiếu', dataIndex: 'start', key: 't' },
    { title: 'Giá mặc định', dataIndex: 'def', key: 'd' },
    {
      title: '',
      key: 'act',
      render: (_: unknown, row: { raw: Showtime }) => (
        <Button type="link" onClick={() => openPricing(row.raw)}>
          Sửa giá ghế
        </Button>
      ),
    },
  ];

  const tableData = [...showtimes]
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    .map((s) => {
      const mv = movies.find((m) => m.id === s.movieId);
      const rm = rooms.find((r) => r.id === s.roomId);
      return {
        key: s.id,
        movieTitle: mv?.title,
        roomLabel: rm ? `${rm.code} — ${rm.features}` : s.roomId,
        start: dayjs(s.startAt).format('DD/MM/YYYY HH:mm'),
        def: `${s.defaultPrice.toLocaleString('vi-VN')} ₫`,
        raw: s,
      };
    });

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        Lên lịch suất chiếu mới
      </Typography.Title>
      {error ? <Alert type="error" message={error} /> : null}
      <Form
        form={form}
        layout="vertical"
        style={{ maxWidth: 520 }}
        initialValues={{ defaultPrice: 90000 }}
      >
        <Form.Item name="movieId" label="Phim" rules={[{ required: true }]}>
          <Select
            showSearch
            optionFilterProp="label"
            options={movies.map((m) => ({ label: m.title, value: m.id }))}
            placeholder="Chọn phim"
          />
        </Form.Item>
        <Form.Item name="roomId" label="Phòng chiếu" rules={[{ required: true }]}>
          <Select options={roomOptions} placeholder="Chọn phòng" />
        </Form.Item>
        <Form.Item name="startAt" label="Thời gian chiếu" rules={[{ required: true }]}>
          <DatePicker showTime format="DD/MM/YYYY HH:mm" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="defaultPrice" label="Giá vé mặc định (áp dụng mọi ghế nếu chưa tùy chỉnh)" rules={[{ required: true }]}>
          <InputNumber min={0} style={{ width: '100%' }} addonAfter="₫" />
        </Form.Item>
        <Button type="primary" onClick={onAddShowtime} loading={loading}>
          Thêm suất chiếu
        </Button>
      </Form>

      <Typography.Title level={5}>Suất chiếu đã lên lịch</Typography.Title>
      <Table columns={columns} dataSource={tableData} pagination={{ pageSize: 8 }} />

      <Modal
        title="Định giá vé theo ghế"
        open={pricingOpen}
        onCancel={() => {
          setPricingOpen(false);
          setDraftShow(null);
        }}
        width={720}
        onOk={onConfirmPricing}
        okText="Xác nhận lưu"
      >
        <Typography.Paragraph type="secondary">
          Giá mặc định suất: {draftShow?.defaultPrice.toLocaleString('vi-VN')} ₫ — chỉnh từng ghế nếu cần.
        </Typography.Paragraph>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
            gap: 8,
            maxHeight: 420,
            overflow: 'auto',
          }}
        >
          {seatKeys.map((seat) => (
            <div key={seat}>
              <div style={{ fontSize: 12, marginBottom: 4 }}>{seat}</div>
              <InputNumber
                min={0}
                style={{ width: '100%' }}
                value={seatPriceForm[seat]}
                onChange={(v) =>
                  setSeatPriceForm((prev) => ({
                    ...prev,
                    [seat]: Number(v ?? 0),
                  }))
                }
              />
            </div>
          ))}
        </div>
      </Modal>
    </Space>
  );
}
