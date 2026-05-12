import { useEffect, useState } from 'react';
import { Button, Form, Input, Modal, Popconfirm, Space, Table, Typography, message } from 'antd';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { fetchAll } from '@/store/slices/cinemaSlice';
import type { Cinema } from '@/store/slices/cinemaSlice';
import api from '@/services/api';

export default function AdminCinemasPage() {
  const dispatch = useAppDispatch();
  const { cinemas, loading } = useAppSelector((s) => s.cinema);
  const user = useAppSelector((s) => s.auth.user);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Cinema | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    dispatch(fetchAll());
  }, [dispatch]);

  useEffect(() => {
    if (user && user.role !== 'admin') {
      message.warning('Bạn không có quyền truy cập trang này');
      window.history.back();
    }
  }, [user]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (row: Cinema) => {
    setEditing(row);
    form.setFieldsValue(row);
    setModalOpen(true);
  };

  const onSave = async () => {
    const v = await form.validateFields();
    try {
      if (editing) {
        await api.put(`/cinemas/${editing.id}`, v);
        message.success('Đã cập nhật rạp');
      } else {
        await api.post('/cinemas', v);
        message.success('Đã thêm rạp');
      }
      setModalOpen(false);
      dispatch(fetchAll());
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { error?: string }; status?: number } };
      message.error(ax.response?.data?.error || 'Lỗi lưu dữ liệu');
    }
  };

  const onDelete = async (id: string) => {
    try {
      await api.delete(`/cinemas/${id}`);
      message.success('Đã xóa');
      dispatch(fetchAll());
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { error?: string } } };
      message.error(ax.response?.data?.error || 'Không xóa được');
    }
  };

  if (user?.role !== 'admin') return null;

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space align="baseline" style={{ justifyContent: 'space-between', width: '100%' }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          Quản lý rạp chiếu
        </Typography.Title>
        <Button type="primary" onClick={openCreate}>
          Thêm rạp
        </Button>
      </Space>
      <Table<Cinema>
        rowKey="id"
        loading={loading}
        dataSource={cinemas}
        pagination={{ pageSize: 8 }}
        columns={[
          { title: 'Mã', dataIndex: 'code', width: 120 },
          { title: 'Tên rạp', dataIndex: 'name' },
          { title: 'Địa chỉ', dataIndex: 'address', ellipsis: true },
          {
            title: '',
            key: 'act',
            width: 160,
            render: (_, row) => (
              <Space>
                <Button type="link" size="small" onClick={() => openEdit(row)}>
                  Sửa
                </Button>
                <Popconfirm title="Xóa rạp này?" onConfirm={() => onDelete(row.id)}>
                  <Button type="link" size="small" danger>
                    Xóa
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Modal
        title={editing ? 'Sửa rạp' : 'Thêm rạp'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSave}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item name="code" label="Mã rạp" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="name" label="Tên rạp" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="address" label="Địa chỉ">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="intro" label="Giới thiệu">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
