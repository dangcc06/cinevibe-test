import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Collapse,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Typography,
  message,
} from 'antd';
import dayjs from 'dayjs';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { fetchAll, sellTickets } from '@/store/slices/cinemaSlice';
import type { ConcessionItem, TicketInvoice, TicketInvoiceItem } from '@/store/slices/cinemaSlice';
import { printStyledHtml } from '@/utils/printInvoice';
import { buildTicketInvoiceBody } from '@/utils/ticketInvoicePrint';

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

type FoodCartLine = {
  key: string;
  itemId: string;
  code: string;
  name: string;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export default function TicketSalesPage() {
  const dispatch = useAppDispatch();
  const { rooms, movies, showtimes, concessions, loading } = useAppSelector((s) => s.cinema);
  const [filterMode, setFilterMode] = useState<'room' | 'movie'>('movie');
  const [roomId, setRoomId] = useState<string | undefined>();
  const [movieId, setMovieId] = useState<string | undefined>();
  const [showtimeId, setShowtimeId] = useState<string | undefined>();
  const [picked, setPicked] = useState<string[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [discounts, setDiscounts] = useState<Record<string, string>>({});
  const [foodCart, setFoodCart] = useState<FoodCartLine[]>([]);
  const [addItemId, setAddItemId] = useState<string | undefined>();
  const [addSize, setAddSize] = useState<string | undefined>();
  const [addQty, setAddQty] = useState(1);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [lastInvoice, setLastInvoice] = useState<TicketInvoice | null>(null);

  useEffect(() => {
    dispatch(fetchAll());
  }, [dispatch]);

  const filteredShowtimes = useMemo(() => {
    let list = [...showtimes].sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
    );
    if (filterMode === 'room' && roomId) list = list.filter((s) => s.roomId === roomId);
    if (filterMode === 'movie' && movieId) list = list.filter((s) => s.movieId === movieId);
    return list;
  }, [showtimes, filterMode, roomId, movieId]);

  const activeShow = showtimes.find((s) => s.id === showtimeId);
  const activeRoom = activeShow ? rooms.find((r) => r.id === activeShow.roomId) : undefined;
  const activeMovie = activeShow ? movies.find((m) => m.id === activeShow.movieId) : undefined;

  const allSeats = activeRoom ? seatLabels(activeRoom.seatCount) : [];
  const sold = new Set(activeShow?.soldSeats ?? []);

  const addPickItem = concessions.find((c) => c.id === addItemId);
  const addSizes = addPickItem?.sizes ?? [];

  const addFoodToCart = () => {
    if (!addItemId || !addSize) {
      message.warning('Chọn mặt hàng và kích thước');
      return;
    }
    const item = concessions.find((c) => c.id === addItemId);
    if (!item) return;
    const sz = item.sizes.find((s) => s.label === addSize);
    if (!sz) return;
    const qty = Math.max(1, addQty);
    const line: FoodCartLine = {
      key: `${addItemId}_${addSize}_${Date.now()}`,
      itemId: item.id,
      code: item.code,
      name: item.name,
      sizeLabel: addSize,
      unitPrice: sz.price,
      quantity: qty,
      lineTotal: sz.price * qty,
    };
    setFoodCart((c) => [...c, line]);
    message.success('Đã thêm vào giỏ kèm vé');
  };

  const toggleSeat = (seat: string) => {
    if (sold.has(seat)) return;
    setPicked((prev) => (prev.includes(seat) ? prev.filter((s) => s !== seat) : [...prev, seat]));
  };

  const onPay = async () => {
    if (!showtimeId || picked.length === 0) {
      message.warning('Chọn suất chiếu và ít nhất một ghế trống');
      return;
    }
    try {
      const res = await dispatch(
        sellTickets({
          showtimeId,
          seats: picked,
          discounts,
          customerName: customerName || undefined,
          foodLines:
            foodCart.length > 0
              ? foodCart.map((f) => ({
                  itemId: f.itemId,
                  sizeLabel: f.sizeLabel,
                  quantity: f.quantity,
                }))
              : undefined,
        }),
      ).unwrap();
      setLastInvoice(res.invoice as TicketInvoice);
      setInvoiceOpen(true);
      setPicked([]);
      setFoodCart([]);
      message.success('Thanh toán thành công');
    } catch (e: unknown) {
      const err = e as { message?: string };
      message.error(err?.message || 'Không thể bán vé');
    }
  };

  const doPrint = () => {
    if (!lastInvoice) return;
    printStyledHtml(`Hóa đơn ${lastInvoice.id}`, buildTicketInvoiceBody(lastInvoice));
  };

  const preview = lastInvoice ? (
    <div style={{ maxHeight: '55vh', overflow: 'auto' }}>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        {lastInvoice.id}
      </Typography.Title>
      <Typography.Text type="secondary">
        {new Date(lastInvoice.paidAt).toLocaleString('vi-VN')}
        {lastInvoice.customerName ? ` · Khách: ${lastInvoice.customerName}` : ''}
      </Typography.Text>
      <Table
        size="small"
        style={{ marginTop: 12 }}
        pagination={false}
        dataSource={lastInvoice.items.map((it, i) => ({ ...it, key: String(i) }))}
        columns={[
          {
            title: 'Nội dung',
            render: (_, r: TicketInvoiceItem & { key: string }) =>
              r.kind === 'ticket'
                ? `${r.movieTitle} · ${r.roomName} · Ghế ${r.seat}`
                : `${r.name} (${r.size}) × ${r.qty}`,
          },
          {
            title: 'Ưu đãi',
            width: 90,
            render: (_, r: TicketInvoiceItem & { key: string }) => r.discount ?? '—',
          },
          {
            title: 'Giá',
            width: 110,
            align: 'right' as const,
            render: (_, r: TicketInvoiceItem & { key: string }) =>
              r.kind === 'ticket'
                ? `${(r.price ?? 0).toLocaleString('vi-VN')} ₫`
                : `${r.lineTotal.toLocaleString('vi-VN')} ₫`,
          },
        ]}
      />
      <Typography.Title level={4} style={{ textAlign: 'right', marginTop: 16 }}>
        Tổng: {lastInvoice.total.toLocaleString('vi-VN')} ₫
      </Typography.Title>
    </div>
  ) : null;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        Bán vé xem phim
      </Typography.Title>

      <Space wrap>
        <Select
          style={{ width: 200 }}
          value={filterMode}
          onChange={(v) => {
            setFilterMode(v);
            setShowtimeId(undefined);
            setPicked([]);
          }}
          options={[
            { label: 'Lọc theo phim', value: 'movie' },
            { label: 'Lọc theo phòng', value: 'room' },
          ]}
        />
        {filterMode === 'movie' ? (
          <Select
            allowClear
            placeholder="Chọn phim"
            style={{ minWidth: 260 }}
            options={movies.map((m) => ({ label: m.title, value: m.id }))}
            value={movieId}
            onChange={(v) => {
              setMovieId(v);
              setShowtimeId(undefined);
              setPicked([]);
            }}
          />
        ) : (
          <Select
            allowClear
            placeholder="Chọn phòng"
            style={{ minWidth: 260 }}
            options={rooms.map((r) => ({ label: r.code, value: r.id }))}
            value={roomId}
            onChange={(v) => {
              setRoomId(v);
              setShowtimeId(undefined);
              setPicked([]);
            }}
          />
        )}
        <Select
          placeholder="Chọn khung giờ chiếu"
          style={{ minWidth: 320 }}
          value={showtimeId}
          onChange={(v) => {
            setShowtimeId(v);
            setPicked([]);
          }}
          options={filteredShowtimes.map((s) => {
            const mv = movies.find((m) => m.id === s.movieId);
            const rm = rooms.find((r) => r.id === s.roomId);
            return {
              value: s.id,
              label: `${mv?.title ?? ''} — ${rm?.code ?? ''} — ${dayjs(s.startAt).format('DD/MM/YYYY HH:mm')}`,
            };
          })}
        />
      </Space>

      {activeShow && activeRoom && activeMovie ? (
        <Card title={`Chọn ghế trống — ${activeRoom.code}`}>
          <Typography.Paragraph type="secondary">
            Phim: <strong>{activeMovie.title}</strong> — Giờ:{' '}
            <strong>{dayjs(activeShow.startAt).format('DD/MM/YYYY HH:mm')}</strong>
          </Typography.Paragraph>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))',
              gap: 8,
              maxWidth: 720,
            }}
          >
            {allSeats.map((seat) => {
              const taken = sold.has(seat);
              const selected = picked.includes(seat);
              return (
                <Button
                  key={seat}
                  size="small"
                  disabled={taken}
                  type={selected ? 'primary' : 'default'}
                  danger={taken}
                  onClick={() => toggleSeat(seat)}
                >
                  {seat}
                </Button>
              );
            })}
          </div>
          <Typography.Paragraph style={{ marginTop: 16 }}>
            Ghế đã chọn: {picked.length ? picked.join(', ') : '—'}
          </Typography.Paragraph>
          <Form layout="vertical" style={{ maxWidth: 400 }}>
            <Form.Item label="Tên khách (tuỳ chọn)">
              <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </Form.Item>
            {picked.map((seat) => (
              <Form.Item key={seat} label={`Ưu đãi ghế ${seat} (vd: 10% hoặc số tiền giảm)`}>
                <Input
                  value={discounts[seat] ?? ''}
                  onChange={(e) =>
                    setDiscounts((d) => ({
                      ...d,
                      [seat]: e.target.value,
                    }))
                  }
                />
              </Form.Item>
            ))}
          </Form>

          <Collapse
            style={{ maxWidth: 720, marginBottom: 16 }}
            items={[
              {
                key: 'food',
                label: 'Mua kèm đồ ăn / nước (cùng hóa đơn vé)',
                children: (
                  <Space direction="vertical" style={{ width: '100%' }}>
                    <Row gutter={8}>
                      <Col xs={24} sm={10}>
                        <Select
                          allowClear
                          placeholder="Mặt hàng"
                          style={{ width: '100%' }}
                          value={addItemId}
                          onChange={(v) => {
                            setAddItemId(v);
                            const it = concessions.find((c) => c.id === v) as ConcessionItem | undefined;
                            setAddSize(it?.sizes[0]?.label);
                          }}
                          options={concessions.map((c) => ({ label: `${c.code} — ${c.name}`, value: c.id }))}
                        />
                      </Col>
                      <Col xs={24} sm={8}>
                        <Select
                          placeholder="Size"
                          style={{ width: '100%' }}
                          value={addSize}
                          onChange={setAddSize}
                          options={addSizes.map((s) => ({
                            label: `${s.label} (${s.price.toLocaleString('vi-VN')} ₫)`,
                            value: s.label,
                          }))}
                        />
                      </Col>
                      <Col xs={24} sm={4}>
                        <InputNumber min={1} value={addQty} onChange={(v) => setAddQty(Number(v) || 1)} style={{ width: '100%' }} />
                      </Col>
                      <Col xs={24} sm={2}>
                        <Button type="primary" onClick={addFoodToCart} block>
                          Thêm
                        </Button>
                      </Col>
                    </Row>
                    <Table<FoodCartLine>
                      size="small"
                      rowKey="key"
                      pagination={false}
                      dataSource={foodCart}
                      columns={[
                        { title: 'Mã', dataIndex: 'code', width: 72 },
                        { title: 'Tên', dataIndex: 'name' },
                        { title: 'Size', dataIndex: 'sizeLabel', width: 80 },
                        { title: 'SL', dataIndex: 'quantity', width: 50 },
                        {
                          title: 'Tiền',
                          dataIndex: 'lineTotal',
                          width: 100,
                          render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
                        },
                        {
                          title: '',
                          width: 64,
                          render: (_, row) => (
                            <Button type="link" danger size="small" onClick={() => setFoodCart((c) => c.filter((x) => x.key !== row.key))}>
                              Xóa
                            </Button>
                          ),
                        },
                      ]}
                    />
                  </Space>
                ),
              },
            ]}
          />

          <Button type="primary" size="large" onClick={onPay} loading={loading}>
            Thanh toán & in hóa đơn
          </Button>
        </Card>
      ) : (
        <Typography.Text type="secondary">Chọn đủ bộ lọc và suất chiếu để hiển thị sơ đồ ghế.</Typography.Text>
      )}

      <Modal
        open={invoiceOpen}
        title="Hóa đơn"
        onCancel={() => setInvoiceOpen(false)}
        width={620}
        footer={[
          <Button key="close" onClick={() => setInvoiceOpen(false)}>
            Đóng
          </Button>,
          <Button key="print" type="primary" onClick={doPrint}>
            In hóa đơn (định dạng đẹp)
          </Button>,
        ]}
      >
        {preview}
      </Modal>
    </Space>
  );
}
