import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Modal,
  Pagination,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { CheckOutlined, CloseOutlined, EyeOutlined, MailOutlined, ReloadOutlined, SaveOutlined } from '@ant-design/icons';
import api, { getApiError } from '../lib/api.js';

const { Title, Text, Paragraph } = Typography;
const statusColors = {
  PENDING_APPROVAL: 'gold',
  APPROVED: 'blue',
  SENDING: 'processing',
  SENT: 'green',
  FAILED: 'red',
  CANCELLED: 'default',
};
const statusOptions = [
  'PENDING_APPROVAL', 'APPROVED', 'SENDING', 'SENT', 'FAILED', 'CANCELLED',
].map((value) => ({ value, label: value.replaceAll('_', ' ') }));

function formatDate(value) {
  return value ? new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
}

export default function FollowupsView() {
  const [messageApi, contextHolder] = message.useMessage();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [status, setStatus] = useState('PENDING_APPROVAL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testMode, setTestMode] = useState(true);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const loadFollowups = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/follow-ups', {
        params: { status: status || undefined, page, limit: 20 },
      });
      setItems(data.data);
      setMeta(data.meta);
    } catch (error) {
      messageApi.error(getApiError(error, 'Could not load follow-ups.'));
    } finally {
      setLoading(false);
    }
  }, [messageApi, page, status]);

  useEffect(() => { loadFollowups(); }, [loadFollowups]);

  function openDetails(item) {
    setSelected(item);
    setSubject(item.subject);
    setBody(item.body);
    setTestMode(item.testMode ?? true);
    setDrawerOpen(true);
  }

  async function saveDraft() {
    if (!selected) return;
    setSaving(true);
    try {
      const { data } = await api.patch(`/follow-ups/${selected.id}`, { subject, body });
      setSelected(data);
      messageApi.success('Draft saved.');
      await loadFollowups();
    } catch (error) {
      messageApi.error(getApiError(error, 'Could not save this draft.'));
    } finally {
      setSaving(false);
    }
  }

  function approve(item = selected) {
    if (!item) return;
    const useTestMode = item.id === selected?.id ? testMode : item.testMode;
    Modal.confirm({
      title: useTestMode ? 'Approve and send a test email?' : 'Approve and email this lead?',
      content: useTestMode
        ? 'The email will go to EMAIL_TEST_TO configured in the backend, not to the lead.'
        : `This sends the approved email to ${item.lead.email}. This cannot be undone.`,
      okText: useTestMode ? 'Approve & send test' : 'Approve & send',
      okButtonProps: { danger: !useTestMode },
      onOk: async () => {
        try {
          if (item.id === selected?.id && (subject !== item.subject || body !== item.body)) {
            await api.patch(`/follow-ups/${item.id}`, { subject, body });
          }
          const { data } = await api.post(`/follow-ups/${item.id}/approve`, { testMode: useTestMode });
          messageApi.success(data.status === 'SENT' ? 'Email sent.' : `Follow-up status: ${data.status}.`);
          setDrawerOpen(false);
          await loadFollowups();
        } catch (error) {
          messageApi.error(getApiError(error, 'Could not send this follow-up.'));
          await loadFollowups();
        }
      },
    });
  }

  function reject(item) {
    Modal.confirm({
      title: 'Reject this follow-up?',
      content: 'The draft will be cancelled and will not be sent.',
      okText: 'Reject draft',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await api.post(`/follow-ups/${item.id}/reject`);
          messageApi.success('Follow-up rejected.');
          if (selected?.id === item.id) setDrawerOpen(false);
          await loadFollowups();
        } catch (error) {
          messageApi.error(getApiError(error, 'Could not reject this follow-up.'));
        }
      },
    });
  }

  function retry(item) {
    Modal.confirm({
      title: 'Retry this failed email?',
      content: `It will use the same ${item.testMode ? 'test recipient' : 'lead recipient'} and Resend duplicate-protection key.`,
      okText: 'Retry send',
      onOk: async () => {
        try {
          const { data } = await api.post(`/follow-ups/${item.id}/retry`);
          messageApi.success(data.status === 'SENT' ? 'Email sent.' : `Follow-up status: ${data.status}.`);
          await loadFollowups();
        } catch (error) {
          messageApi.error(getApiError(error, 'Could not retry this follow-up.'));
          await loadFollowups();
        }
      },
    });
  }

  const columns = [
    {
      title: 'Lead',
      key: 'lead',
      render: (_, item) => <div><Text strong>{item.lead.name || 'Unnamed lead'}</Text><br /><Text type="secondary">{item.lead.email}</Text></div>,
    },
    { title: 'Subject', dataIndex: 'subject', key: 'subject', ellipsis: true },
    {
      title: 'Status', dataIndex: 'status', key: 'status',
      render: (value) => <Tag color={statusColors[value]}>{value.replaceAll('_', ' ')}</Tag>,
    },
    {
      title: 'Delivery', dataIndex: 'testMode', key: 'delivery',
      render: (value) => <Tag color={value ? 'blue' : 'volcano'}>{value ? 'TEST' : 'LIVE'}</Tag>,
    },
    { title: 'Created', dataIndex: 'createdAt', key: 'createdAt', render: formatDate },
    {
      title: 'Actions', key: 'actions',
      render: (_, item) => <Space wrap>
        <Button size="small" icon={<EyeOutlined />} onClick={() => openDetails(item)}>Review</Button>
        {item.status === 'PENDING_APPROVAL' && <>
          <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => approve(item)}>Approve</Button>
          <Button size="small" danger icon={<CloseOutlined />} onClick={() => reject(item)}>Reject</Button>
        </>}
        {item.status === 'FAILED' && <Button size="small" icon={<ReloadOutlined />} onClick={() => retry(item)}>Retry</Button>}
      </Space>,
    },
  ];

  return (
    <>
      {contextHolder}
      <div className="page-heading">
        <div>
          <span className="eyebrow">CUSTOMER FOLLOW-UP</span>
          <Title level={2}>Email approvals</Title>
          <Paragraph>Review each qualified-lead email draft. Nothing is sent until an admin approves it.</Paragraph>
        </div>
        <Space>
          <Select allowClear placeholder="All statuses" value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={statusOptions} style={{ width: 190 }} />
          <Button icon={<ReloadOutlined />} onClick={loadFollowups}>Refresh</Button>
        </Space>
      </div>

      <Alert
        type="info"
        showIcon
        icon={<MailOutlined />}
        message="Test delivery is the default"
        description="Test mode redirects to EMAIL_TEST_TO in backend/.env. Switch to live delivery only after checking the draft and configuring a verified Resend sender."
        style={{ marginBottom: 18 }}
      />

      <Card bordered={false} className="leads-card">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          pagination={false}
          scroll={{ x: 920 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No follow-ups in this view." /> }}
        />
        {meta.total > meta.limit && <div className="table-footer"><Text type="secondary">{meta.total} follow-ups</Text><Pagination current={page} pageSize={meta.limit} total={meta.total} onChange={setPage} size="small" /></div>}
      </Card>

      <Drawer
        title="Review email draft"
        width={560}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={selected?.status === 'PENDING_APPROVAL' && <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={saveDraft}>Save draft</Button>}
      >
        {selected && <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label="Lead">{selected.lead.name || 'Unnamed lead'} ({selected.lead.email || 'no email'})</Descriptions.Item>
            <Descriptions.Item label="Status"><Tag color={statusColors[selected.status]}>{selected.status.replaceAll('_', ' ')}</Tag></Descriptions.Item>
            <Descriptions.Item label="Created">{formatDate(selected.createdAt)}</Descriptions.Item>
            {selected.sentAt && <Descriptions.Item label="Sent">{formatDate(selected.sentAt)}</Descriptions.Item>}
          </Descriptions>
          {selected.status === 'PENDING_APPROVAL' ? <>
            <label htmlFor="followup-subject"><Text strong>Subject</Text></label>
            <Input id="followup-subject" maxLength={300} value={subject} onChange={(event) => setSubject(event.target.value)} />
            <label htmlFor="followup-body"><Text strong>Message</Text></label>
            <Input.TextArea id="followup-body" rows={12} maxLength={20000} value={body} onChange={(event) => setBody(event.target.value)} />
            <Space>
              <Switch checked={testMode} onChange={setTestMode} checkedChildren="TEST" unCheckedChildren="LIVE" />
              <Text>{testMode ? 'Send to backend EMAIL_TEST_TO' : `Send to lead at ${selected.lead.email || 'missing email'}`}</Text>
            </Space>
            {selected.lastError && <Alert type="error" message={selected.lastError} />}
            <Space wrap>
              <Button type="primary" icon={<CheckOutlined />} onClick={() => approve()}>Approve & send</Button>
              <Button danger icon={<CloseOutlined />} onClick={() => reject(selected)}>Reject</Button>
            </Space>
          </> : <>
            <Title level={5}>{selected.subject}</Title>
            <Paragraph style={{ whiteSpace: 'pre-wrap' }}>{selected.body}</Paragraph>
            {selected.lastError && <Alert type="error" message={selected.lastError} />}
            {selected.status === 'FAILED' && <Button icon={<ReloadOutlined />} onClick={() => retry(selected)}>Retry send</Button>}
          </>}
        </Space>}
      </Drawer>
    </>
  );
}
