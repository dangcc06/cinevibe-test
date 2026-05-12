import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Input,
  InputNumber,
  Modal,
  Radio,
  Space,
  Table,
  Typography,
  message,
} from 'antd';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { fetchAll, sellFood } from '@/store/slices/cinemaSlice';
import type { ConcessionItem, InvoiceFood } from '@/store/slices/cinemaSlice';
import { printStyledHtml } from '@/utils/printInvoice';
import { buildFoodInvoiceBody } from '@/utils/ticketInvoicePrint';

type CartLine = {
  key: string;
  itemId: string;
  name: string;
  code: string;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
  discount: string;
  lineTotal: number;
};

export default function ConcessionsPage() {
  const dispatch = useAppDispatch();
  const { concessions, loading } = useAppSelector((s) => s.cinema);
  const [keyword, setKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const [hits, setHits] = useState<ConcessionItem[]>([]);
  const [pickItem, setPickItem] = useState<ConcessionItem | null>(null);
  const [size, setSize] = useState<string | undefined>();
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invoice, setInvoice] = useState<InvoiceFood | null>(null);

  useEffect(() => {
    dispatch(fetchAll());
  }, [dispatch]);

  const onSearch = () => {
    setSearching(true);
    const k = keyword.trim().toLowerCase();
    const list = concessions.filter(
      (c) =>
        !k ||
        c.name.toLowerCase().includes(k) ||
        c.code.toLowerCase().includes(k),
    );
    setHits(list);
    setSearching(false);
    if (!list.length) message.info('Không có mặt hàng phù hợp');
  };

  const addToCart = () => {
    if (!pickItem || !size) {
      message.warning('Chọn mặt hàng và kích thước');
      return;
    }
    const sz = pickItem.sizes.find((s) => s.label === size);
    if (!sz) return;
    const lineTotal = sz.price * qty;
    const line: CartLine = {
      key: `${pickItem.id}_${size}_${Date.now()}`,
      itemId: pickItem.id,
      name: pickItem.name,
      code: pickItem.code,
      sizeLabel: size,
      unitPrice: sz.price,
      quantity: qty,
      discount: '—',
      lineTotal,
    };
    setCart((c) => [...c, line]);
    setPickItem(null);
    setSize(undefined);
    setQty(1);
    message.success('Đã thêm vào giỏ');
  };

  const cartTotal = useMemo(() => cart.reduce((s, l) => s + l.lineTotal, 0), [cart]);

  const onCheckout = async () => {
    if (!cart.length) {
      message.warning('Giỏ hàng trống');
      return;
    }
    try {
      const res = await dispatch(
        sellFood({
          lines: cart.map((l) => ({
            itemId: l.itemId,
            sizeLabel: l.sizeLabel,
            quantity: l.quantity,
            discount: l.discount === '—' ? '' : l.discount,
          })),
        }),
      ).unwrap();
      setInvoice(res.invoice);
      setInvoiceOpen(true);
      setCart([]);
      message.success('Thanh toán thành công');
    } catch (e: unknown) {
      const err = e as { message?: string };
      message.error(err?.message || 'Thanh toán thất bại');
    }
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        Bán dịch vụ đồ ăn / nước
      </Typography.Title>

      <Space.Compact style={{ maxWidth: 480 }}>
        <Input
          placeholder="Nhập tên hoặc mã mặt hàng"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onPressEnter={onSearch}
        />
        <Button type="primary" onClick={onSearch} loading={searching}>
          Tìm kiếm
        </Button>
      </Space.Compact>

      <Typography.Title level={5}>Kết quả</Typography.Title>
      <Table
        size="small"
        rowKey="id"
        dataSource={hits}
        pagination={false}
        onRow={(record) => ({
          onClick: () => {
            setPickItem(record);
            setSize(record.sizes[0]?.label);
            setQty(1);
          },
        })}
        columns={[
          { title: 'Mã', dataIndex: 'code', width: 90 },
          { title: 'Tên', dataIndex: 'name' },
          {
            title: 'Kích thước / giá',
            render: (_, r: ConcessionItem) =>
              r.sizes.map((s) => `${s.label}: ${s.price.toLocaleString('vi-VN')} ₫`).join(' | '),
          },
        ]}
      />

      <Modal
        title={pickItem ? pickItem.name : 'Chọn mặt hàng'}
        open={!!pickItem}
        onCancel={() => setPickItem(null)}
        onOk={addToCart}
        okText="OK"
      >
        {pickItem ? (
          <Space direction="vertical">
            <Typography.Text>Kích thước</Typography.Text>
            <Radio.Group value={size} onChange={(e) => setSize(e.target.value)}>
              {pickItem.sizes.map((s) => (
                <Radio key={s.label} value={s.label}>
                  {s.label} — {s.price.toLocaleString('vi-VN')} ₫
                </Radio>
              ))}
            </Radio.Group>
            <Typography.Text>Số lượng</Typography.Text>
            <InputNumber min={1} value={qty} onChange={(v) => setQty(Number(v) || 1)} />
          </Space>
        ) : null}
      </Modal>

      <Typography.Title level={5}>Giỏ hàng (hóa đơn tạm)</Typography.Title>
      <Table
        size="small"
        rowKey="key"
        dataSource={cart}
        pagination={false}
        columns={[
          { title: 'Mã', dataIndex: 'code' },
          { title: 'Tên', dataIndex: 'name' },
          { title: 'Kích thước', dataIndex: 'sizeLabel' },
          {
            title: 'Đơn giá',
            dataIndex: 'unitPrice',
            render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
          },
          { title: 'SL', dataIndex: 'quantity', width: 60 },
          { title: 'Ưu đãi', dataIndex: 'discount', width: 80 },
          {
            title: 'Thành tiền',
            dataIndex: 'lineTotal',
            render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
          },
          {
            title: '',
            render: (_, row) => (
              <Button
                type="link"
                danger
                onClick={() => setCart((c) => c.filter((x) => x.key !== row.key))}
              >
                Xoá
              </Button>
            ),
          },
        ]}
        summary={() => (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={6} align="right">
              <strong>Tổng cộng</strong>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={1}>
              <strong>{cartTotal.toLocaleString('vi-VN')} ₫</strong>
            </Table.Summary.Cell>
          </Table.Summary.Row>
        )}
      />

      <Button type="primary" size="large" onClick={onCheckout} loading={loading}>
        Thanh toán & in hóa đơn
      </Button>

      <Modal
        open={invoiceOpen}
        title="Hóa đơn đồ ăn"
        onCancel={() => setInvoiceOpen(false)}
        footer={[
          <Button key="c" onClick={() => setInvoiceOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="p"
            type="primary"
            onClick={() => {
              if (invoice) printStyledHtml(`Hóa đơn ${invoice.id}`, buildFoodInvoiceBody(invoice));
            }}
          >
            In hóa đơn (định dạng đẹp)
          </Button>,
        ]}
        width={640}
      >
        {invoice ? (
          <Table
            size="small"
            pagination={false}
            rowKey={(_, i) => String(i)}
            dataSource={invoice.items}
            columns={[
              { title: 'Mã', dataIndex: 'code', width: 72 },
              { title: 'Tên', dataIndex: 'name' },
              { title: 'Size', dataIndex: 'size', width: 80 },
              {
                title: 'Đơn giá',
                dataIndex: 'unitPrice',
                width: 100,
                render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
              },
              { title: 'SL', dataIndex: 'qty', width: 48 },
              { title: 'KM', dataIndex: 'discount', width: 72 },
              {
                title: 'Thành tiền',
                dataIndex: 'lineTotal',
                width: 110,
                align: 'right' as const,
                render: (v: number) => `${v.toLocaleString('vi-VN')} ₫`,
              },
            ]}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={6} align="right">
                  <strong>Tổng cộng</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1}>
                  <strong>{invoice.total.toLocaleString('vi-VN')} ₫</strong>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />
        ) : null}
      </Modal>
    </Space>
  );
}
