import { useEffect, useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Popconfirm, Space, Table, Typography, message } from 'antd';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { fetchAll } from '@/store/slices/cinemaSlice';
import type { Movie } from '@/store/slices/cinemaSlice';
import api from '@/services/api';

export default function AdminMoviesPage() {
  const dispatch = useAppDispatch();
  const { movies, loading } = useAppSelector((s) => s.cinema);
  const user = useAppSelector((s) => s.auth.user);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Movie | null>(null);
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
    form.setFieldsValue({ year: new Date().getFullYear(), durationMinutes: 120 });
    setModalOpen(true);
  };

  const openEdit = (row: Movie) => {
    setEditing(row);
    form.setFieldsValue(row);
    setModalOpen(true);
  };

  const onSave = async () => {
    const v = await form.validateFields();
    try {
      if (editing) {
        await api.put(`/movies/${editing.id}`, v);
        message.success('Đã cập nhật phim');
      } else {
        await api.post('/movies', v);
        message.success('Đã thêm phim');
      }
      setModalOpen(false);
      dispatch(fetchAll());
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { error?: string } } };
      message.error(ax.response?.data?.error || 'Lỗi lưu dữ liệu');
    }
  };

  const onDelete = async (id: string) => {
    try {
      await api.delete(`/movies/${id}`);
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
          Quản lý phim
        </Typography.Title>
        <Button type="primary" onClick={openCreate}>
          Thêm phim
        </Button>
      </Space>
      <Table<Movie>
        rowKey="id"
        loading={loading}
        dataSource={movies}
        pagination={{ pageSize: 8 }}
        columns={[
          { title: 'ID', dataIndex: 'id', width: 140, ellipsis: true },
          { title: 'Tên phim', dataIndex: 'title' },
          { title: 'Thể loại', dataIndex: 'genre', width: 160, ellipsis: true },
          { title: 'Năm', dataIndex: 'year', width: 72 },
          { title: 'Phút', dataIndex: 'durationMinutes', width: 72 },
          {
            title: '',
            key: 'act',
            width: 160,
            render: (_, row) => (
              <Space>
                <Button type="link" size="small" onClick={() => openEdit(row)}>
                  Sửa
                </Button>
                <Popconfirm title="Xóa phim này?" onConfirm={() => onDelete(row.id)}>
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
        title={editing ? 'Sửa phim' : 'Thêm phim'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSave}
        width={560}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item name="title" label="Tên phim" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="genre" label="Thể loại">
            <Input />
          </Form.Item>
          <Form.Item name="year" label="Năm sản xuất">
            <InputNumber min={1900} max={2100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="durationMinutes" label="Thời lượng (phút)">
            <InputNumber min={30} max={400} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
