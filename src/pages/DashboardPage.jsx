import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Avatar,
  Button,
  Card,
  Col,
  Drawer,
  Dropdown,
  Empty,
  Form,
  Input,
  Layout,
  Menu,
  Modal,
  Pagination,
  Progress,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  AppstoreOutlined,
  ArrowUpOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  EditOutlined,
  EllipsisOutlined,
  FilterOutlined,
  FireOutlined,
  LogoutOutlined,
  MailOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MessageOutlined,
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
  StarOutlined,
  LineChartOutlined,
  UserAddOutlined,
  UserOutlined,
} from '@ant-design/icons';
import api, { getApiError } from '../lib/api.js';
import { useAuth } from '../auth/AuthProvider.jsx';

const ConversationsView = lazy(() => import('./ConversationsView.jsx'));
const AnalyticsView = lazy(() => import('./AnalyticsView.jsx'));
const FollowupsView = lazy(() => import('./FollowupsView.jsx'));

const { Header, Sider, Content } = Layout;
const { Title, Text, Paragraph } = Typography;

const statusOptions = [
  { value: 'NEW', label: 'New' },
  { value: 'QUALIFIED', label: 'Qualified' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'CONVERTED', label: 'Converted' },
  { value: 'LOST', label: 'Lost' },
];

const temperatureColors = { HOT: 'volcano', WARM: 'gold', COLD: 'blue' };
const statusColors = { NEW: 'default', QUALIFIED: 'green', CONTACTED: 'cyan', CONVERTED: 'purple', LOST: 'red' };

function prettyLabel(value) {
  if (!value) return '—';
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

function initials(name, email) {
  const source = name?.trim() || email?.trim() || 'L';
  return source.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
}

function SummaryCard({ label, value, hint, icon, tone, loading }) {
  return (
    <Card className="summary-card" bordered={false}>
      <div className="summary-card-top">
        <span className={`summary-icon summary-icon-${tone}`}>{icon}</span>
        <span className="summary-hint"><ArrowUpOutlined /> {hint}</span>
      </div>
      {loading ? <Skeleton active paragraph={false} title={{ width: 80 }} /> : <Statistic title={label} value={value} />}
    </Card>
  );
}

export default function DashboardPage() {
  const { admin, logout } = useAuth();
  const [messageApi, contextHolder] = message.useMessage();
  const [collapsed, setCollapsed] = useState(false);
  const [activePage, setActivePage] = useState('leads');
  const [leads, setLeads] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0 });
  const [stats, setStats] = useState({ total: 0, hot: 0, warm: 0, qualified: 0 });
  const [statsLoading, setStatsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [temperature, setTemperature] = useState();
  const [status, setStatus] = useState();
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [detailLead, setDetailLead] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/leads', {
      params: { search: search || undefined, temperature, status, page, limit: 10 },
    })
      .then(({ data }) => {
        if (!active) return;
        setLeads(data.data);
        setMeta(data.meta);
      })
      .catch((error) => {
        if (active) messageApi.error(getApiError(error, 'Could not load leads.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, temperature, status, page]);

  useEffect(() => {
    let active = true;
    setStatsLoading(true);
    Promise.all([
      api.get('/leads', { params: { limit: 1 } }),
      api.get('/leads', { params: { temperature: 'HOT', limit: 1 } }),
      api.get('/leads', { params: { temperature: 'WARM', limit: 1 } }),
      api.get('/leads', { params: { status: 'QUALIFIED', limit: 1 } }),
    ])
      .then(([all, hot, warm, qualified]) => {
        if (!active) return;
        setStats({
          total: all.data.meta.total,
          hot: hot.data.meta.total,
          warm: warm.data.meta.total,
          qualified: qualified.data.meta.total,
        });
      })
      .catch((error) => { if (active) messageApi.error(getApiError(error, 'Could not load dashboard totals.')); })
      .finally(() => { if (active) setStatsLoading(false); });
    return () => { active = false; };
  }, []);

  const visibleRange = useMemo(() => {
    if (meta.total === 0) return 'No leads to show';
    const start = (page - 1) * meta.limit + 1;
    return `Showing ${start}–${Math.min(page * meta.limit, meta.total)} of ${meta.total} leads`;
  }, [page, meta]);

  function openCreate() {
    setEditingLead(null);
    form.resetFields();
    setModalOpen(true);
  }

  function openEdit(lead) {
    setEditingLead(lead);
    form.setFieldsValue({
      name: lead.name || '',
      email: lead.email || '',
      phone: lead.phone || '',
      requirements: lead.requirements || '',
      status: lead.status,
      internalNotes: lead.internalNotes || '',
    });
    setModalOpen(true);
  }

  async function openDetails(lead) {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailLead(lead);
    try {
      const { data } = await api.get(`/leads/${lead.id}`);
      setDetailLead(data);
    } catch (error) {
      messageApi.error(getApiError(error, 'Could not load lead details.'));
    } finally {
      setDetailLoading(false);
    }
  }

  async function submitLead(values) {
    setSaving(true);
    const payload = Object.fromEntries(
      Object.entries(values).filter(([key, value]) => {
        if (key === 'email' && !value?.trim()) return false;
        return value !== undefined;
      }),
    );
    try {
      if (editingLead) {
        await api.patch(`/leads/${editingLead.id}`, payload);
        messageApi.success('Lead updated.');
      } else {
        const hasDetail = ['name', 'email', 'phone', 'requirements'].some((key) => payload[key]?.trim());
        if (!hasDetail) {
          messageApi.warning('Add at least one lead detail before saving.');
          setSaving(false);
          return;
        }
        await api.post('/leads', payload);
        messageApi.success('Lead created.');
      }
      setModalOpen(false);
      form.resetFields();
      setPage(1);
      await refreshData();
      if (detailLead && editingLead?.id === detailLead.id) {
        const { data } = await api.get(`/leads/${detailLead.id}`);
        setDetailLead(data);
      }
    } catch (error) {
      messageApi.error(getApiError(error, 'Could not save the lead.'));
    } finally {
      setSaving(false);
    }
  }

  async function refreshData() {
    const [list, all, hot, warm, qualified] = await Promise.all([
      api.get('/leads', { params: { search: search || undefined, temperature, status, page: 1, limit: 10 } }),
      api.get('/leads', { params: { limit: 1 } }),
      api.get('/leads', { params: { temperature: 'HOT', limit: 1 } }),
      api.get('/leads', { params: { temperature: 'WARM', limit: 1 } }),
      api.get('/leads', { params: { status: 'QUALIFIED', limit: 1 } }),
    ]);
    setLeads(list.data.data);
    setMeta(list.data.meta);
    setStats({ total: all.data.meta.total, hot: hot.data.meta.total, warm: warm.data.meta.total, qualified: qualified.data.meta.total });
  }

  const columns = [
    {
      title: 'LEAD',
      key: 'lead',
      width: 235,
      render: (_, lead) => (
        <button className="lead-identity" onClick={() => openDetails(lead)} type="button">
          <Avatar className="lead-avatar">{initials(lead.name, lead.email)}</Avatar>
          <span className="lead-identity-copy">
            <strong>{lead.name || 'Unnamed lead'}</strong>
            <small>{lead.email || lead.phone || 'Contact details not added'}</small>
          </span>
        </button>
      ),
    },
    {
      title: 'REQUIREMENT',
      dataIndex: 'requirements',
      key: 'requirements',
      ellipsis: true,
      render: (value) => <span className="requirement-cell" title={value}>{value || '—'}</span>,
    },
    {
      title: 'SCORE',
      dataIndex: 'score',
      key: 'score',
      width: 145,
      render: (value) => value == null ? <Text type="secondary">—</Text> : (
        <div className="score-cell"><Progress percent={value} showInfo={false} size="small" /><strong>{value}</strong></div>
      ),
    },
    {
      title: 'TEMPERATURE',
      dataIndex: 'temperature',
      key: 'temperature',
      width: 126,
      render: (value) => value ? <Tag color={temperatureColors[value]} className="temperature-tag">{prettyLabel(value)}</Tag> : <Text type="secondary">Unscored</Text>,
    },
    {
      title: 'STATUS',
      dataIndex: 'status',
      key: 'status',
      width: 125,
      render: (value) => <Tag color={statusColors[value]} className="status-tag">{prettyLabel(value)}</Tag>,
    },
    {
      title: 'ADDED',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 125,
      render: (value) => <span className="date-cell">{formatDate(value)}</span>,
    },
    {
      title: '',
      key: 'actions',
      width: 58,
      align: 'right',
      render: (_, lead) => (
        <Dropdown
          trigger={['click']}
          menu={{ items: [
            { key: 'view', label: 'View details', icon: <UserOutlined />, onClick: () => openDetails(lead) },
            { key: 'edit', label: 'Edit lead', icon: <EditOutlined />, onClick: () => openEdit(lead) },
          ] }}
        >
          <Button type="text" aria-label={`Actions for ${lead.name || 'lead'}`} icon={<MoreOutlined />} />
        </Dropdown>
      ),
    },
  ];

  const accountMenu = [
    { key: 'email', label: admin?.email || 'Admin', disabled: true, icon: <MailOutlined /> },
    { type: 'divider' },
    { key: 'logout', label: 'Sign out', icon: <LogoutOutlined />, onClick: logout },
  ];

  return (
    <Layout className="dashboard-layout">
      {contextHolder}
      <Sider
        className="dashboard-sider"
        width={244}
        collapsedWidth={76}
        collapsed={collapsed}
        trigger={null}
        breakpoint="lg"
        onBreakpoint={(broken) => setCollapsed(broken)}
      >
        <div className={`brand-lockup sidebar-brand ${collapsed ? 'sidebar-brand-collapsed' : ''}`}>
          <span className="brand-mark"><AppstoreOutlined /></span>
          {!collapsed && <span>Northstar<span className="brand-soft"> CRM</span></span>}
        </div>
        <div className="sidebar-caption">WORKSPACE</div>
        <Menu
          className="sidebar-menu"
          mode="inline"
          selectedKeys={[activePage]}
          onClick={({ key }) => setActivePage(key)}
          items={[
            { key: 'leads', icon: <UserOutlined />, label: 'Leads' },
            { key: 'conversations', icon: <MessageOutlined />, label: 'Conversations' },
            { key: 'followups', icon: <MailOutlined />, label: 'Email approvals' },
            { key: 'analytics', icon: <LineChartOutlined />, label: 'Analytics' },
          ]}
        />
        {!collapsed && (
          <div className="sidebar-bottom-card">
            <span className="sidebar-spark"><StarOutlined /></span>
            <strong>AI lead insights</strong>
            <p>New leads are scored from the details they share in chat.</p>
            <span className="sidebar-live"><i /> Live qualification</span>
          </div>
        )}
        <div className="sidebar-footer">
          <Avatar size={34} className="sidebar-avatar">{initials(admin?.email)}</Avatar>
          {!collapsed && <span className="sidebar-user"><strong>Workspace admin</strong><small>{admin?.email}</small></span>}
          <Dropdown trigger={['click']} menu={{ items: accountMenu }} placement="topRight">
            <Button type="text" className="sidebar-user-menu" aria-label="Account menu" icon={<EllipsisOutlined />} />
          </Dropdown>
        </div>
      </Sider>

      <Layout className="dashboard-main">
        <Header className="dashboard-header">
          <div className="header-left">
            <Button
              className="collapse-button"
              type="text"
              aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((value) => !value)}
            />
            <span className="breadcrumb-root">Workspace</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{activePage === 'leads' ? 'Leads' : activePage === 'conversations' ? 'Conversations' : activePage === 'followups' ? 'Email approvals' : 'Analytics'}</strong>
          </div>
          <div className="header-right">
            <span className="header-date">{new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}</span>
            <Dropdown trigger={['click']} menu={{ items: accountMenu }} placement="bottomRight">
              <Button className="header-account" type="text">
                <Avatar size={30} className="header-avatar">{initials(admin?.email)}</Avatar>
                <span>{admin?.email}</span>
                <EllipsisOutlined />
              </Button>
            </Dropdown>
          </div>
        </Header>

        <Content className="dashboard-content">
          {activePage === 'leads' ? (
          <>
          <div className="page-heading">
            <div>
              <span className="eyebrow">YOUR SALES PIPELINE</span>
              <Title level={2}>Leads</Title>
              <Paragraph>See who is ready for a conversation and keep every opportunity moving.</Paragraph>
            </div>
            <Space className="heading-actions">
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>Add lead</Button>
            </Space>
          </div>

          <Row gutter={[16, 16]} className="summary-row">
            <Col xs={12} xl={6}><SummaryCard label="Total leads" value={stats.total} hint="in pipeline" icon={<UserAddOutlined />} tone="green" loading={statsLoading} /></Col>
            <Col xs={12} xl={6}><SummaryCard label="Hot leads" value={stats.hot} hint="ready to engage" icon={<FireOutlined />} tone="orange" loading={statsLoading} /></Col>
            <Col xs={12} xl={6}><SummaryCard label="Warm leads" value={stats.warm} hint="keep nurturing" icon={<StarOutlined />} tone="yellow" loading={statsLoading} /></Col>
            <Col xs={12} xl={6}><SummaryCard label="Qualified" value={stats.qualified} hint="high intent" icon={<CheckCircleOutlined />} tone="blue" loading={statsLoading} /></Col>
          </Row>

          <Card className="leads-card" bordered={false}>
            <div className="leads-card-heading">
              <div>
                <Title level={4}>All leads</Title>
                <Text type="secondary">Review, prioritize, and update your customer pipeline.</Text>
              </div>
              <span className="leads-count-pill"><span /> {stats.total} total</span>
            </div>
            <div className="table-toolbar">
              <Input
                allowClear
                className="lead-search"
                prefix={<SearchOutlined />}
                placeholder="Search name, email, phone, or need..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <Select
                allowClear
                className="filter-select"
                placeholder={<><FilterOutlined /> Temperature</>}
                value={temperature}
                onChange={(value) => { setTemperature(value); setPage(1); }}
                options={['HOT', 'WARM', 'COLD'].map((value) => ({ value, label: prettyLabel(value) }))}
              />
              <Select
                allowClear
                className="filter-select"
                placeholder="Pipeline status"
                value={status}
                onChange={(value) => { setStatus(value); setPage(1); }}
                options={statusOptions}
              />
              {(searchInput || temperature || status) && (
                <Button type="text" className="clear-filters" icon={<CloseOutlined />} onClick={() => {
                  setSearchInput(''); setSearch(''); setTemperature(undefined); setStatus(undefined); setPage(1);
                }}>Clear</Button>
              )}
            </div>

            <Table
              className="leads-table"
              rowKey="id"
              columns={columns}
              dataSource={leads}
              loading={loading}
              pagination={false}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={search || temperature || status ? 'No leads match these filters.' : 'No leads yet. Add your first lead to get started.'} /> }}
              scroll={{ x: 980 }}
            />
            <div className="table-footer">
              <Text type="secondary">{visibleRange}</Text>
              <Pagination
                current={page}
                pageSize={10}
                total={meta.total}
                showSizeChanger={false}
                onChange={setPage}
                size="small"
              />
            </div>
          </Card>

          <div className="page-footer-note">Northstar CRM <span>·</span> AI-assisted sales workspace</div>
          </>
          ) : activePage === 'conversations' ? (
            <Suspense fallback={<div className="section-loading"><span>Loading conversations…</span></div>}><ConversationsView /></Suspense>
          ) : activePage === 'followups' ? (
            <Suspense fallback={<div className="section-loading"><span>Loading email approvals…</span></div>}><FollowupsView /></Suspense>
          ) : (
            <Suspense fallback={<div className="section-loading"><span>Loading analytics…</span></div>}><AnalyticsView /></Suspense>
          )}
        </Content>
      </Layout>

      <Modal
        title={editingLead ? 'Edit lead' : 'Add a new lead'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); form.resetFields(); }}
        onOk={() => form.submit()}
        okText={editingLead ? 'Save changes' : 'Create lead'}
        confirmLoading={saving}
        destroyOnHidden
        className="lead-modal"
      >
        <Paragraph className="modal-intro">
          {editingLead ? 'Update contact details and move this opportunity through your pipeline.' : 'Add a customer or opportunity to your sales pipeline.'}
        </Paragraph>
        <Form form={form} layout="vertical" requiredMark={false} onFinish={submitLead} preserve={false}>
          <Row gutter={14}>
            <Col span={12}><Form.Item label="Name" name="name"><Input placeholder="Customer name" maxLength={200} /></Form.Item></Col>
            <Col span={12}><Form.Item label="Email" name="email" rules={[{ type: 'email', message: 'Enter a valid email address.' }]}><Input placeholder="name@company.com" maxLength={320} /></Form.Item></Col>
            <Col span={12}><Form.Item label="Phone" name="phone"><Input placeholder="Phone number" maxLength={40} /></Form.Item></Col>
            {editingLead && <Col span={12}><Form.Item label="Pipeline status" name="status"><Select options={statusOptions} /></Form.Item></Col>}
            <Col span={24}><Form.Item label="Requirements" name="requirements"><Input.TextArea placeholder="What does the customer need?" rows={3} maxLength={10000} showCount /></Form.Item></Col>
            {editingLead && <Col span={24}><Form.Item label="Internal notes" name="internalNotes"><Input.TextArea placeholder="Private notes for your team" rows={3} maxLength={10000} showCount /></Form.Item></Col>}
          </Row>
        </Form>
      </Modal>

      <Drawer
        title="Lead details"
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        width={480}
        extra={detailLead && <Button icon={<EditOutlined />} onClick={() => { setDetailOpen(false); openEdit(detailLead); }}>Edit lead</Button>}
        className="lead-drawer"
      >
        {detailLoading || !detailLead ? <Skeleton active /> : (
          <div className="lead-detail-content">
            <div className="detail-profile">
              <Avatar size={58} className="detail-avatar">{initials(detailLead.name, detailLead.email)}</Avatar>
              <div><Title level={4}>{detailLead.name || 'Unnamed lead'}</Title><Text type="secondary">Added {formatDate(detailLead.createdAt)}</Text></div>
            </div>
            <div className="detail-tags">
              {detailLead.temperature && <Tag color={temperatureColors[detailLead.temperature]}>{prettyLabel(detailLead.temperature)} temperature</Tag>}
              <Tag color={statusColors[detailLead.status]}>{prettyLabel(detailLead.status)}</Tag>
            </div>
            <div className="detail-score-box">
              <div className="detail-score-heading"><strong>Qualification score</strong><span>{detailLead.score ?? 0}<small> / 100</small></span></div>
              <Progress percent={detailLead.score ?? 0} showInfo={false} strokeColor="#366b57" />
              <Text type="secondary">{detailLead.qualificationReason || 'No qualification details recorded yet.'}</Text>
            </div>
            <div className="detail-section">
              <span className="eyebrow">CONTACT</span>
              <DetailLine label="Email" value={detailLead.email} />
              <DetailLine label="Phone" value={detailLead.phone} />
            </div>
            <div className="detail-section">
              <span className="eyebrow">OPPORTUNITY</span>
              <DetailLine label="Requirements" value={detailLead.requirements} multiline />
              <DetailLine label="Budget" value={detailLead.estimatedBudget != null ? `${detailLead.budgetCurrency || ''} ${Number(detailLead.estimatedBudget).toLocaleString()}`.trim() : null} />
              <DetailLine label="Buying timeline" value={detailLead.buyingTimeline} />
            </div>
            <div className="detail-section">
              <span className="eyebrow">TEAM NOTES</span>
              <Paragraph className="detail-notes">{detailLead.internalNotes || 'No internal notes yet.'}</Paragraph>
            </div>
          </div>
        )}
      </Drawer>
    </Layout>
  );
}

function DetailLine({ label, value, multiline = false }) {
  return (
    <div className={`detail-line ${multiline ? 'detail-line-multiline' : ''}`}>
      <span>{label}</span>
      <strong>{value || '—'}</strong>
    </div>
  );
}
