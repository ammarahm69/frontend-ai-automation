import { useEffect, useState } from 'react';
import { Card, Col, Empty, Row, Skeleton, Statistic, Typography, message } from 'antd';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getApiError } from '../lib/api.js';

const { Title, Text, Paragraph } = Typography;
const temperatureColors = { HOT: '#cb7250', WARM: '#d2a844', COLD: '#6f9ab4', UNSCORED: '#cbd3cd' };
const statusNames = { NEW: 'New', QUALIFIED: 'Qualified', CONTACTED: 'Contacted', CONVERTED: 'Converted', LOST: 'Lost' };

function MetricCard({ title, value, suffix, loading, helper }) {
  return (
    <Card className="analytics-metric" bordered={false}>
      {loading ? <Skeleton active paragraph={false} title={{ width: 90 }} /> : <Statistic title={title} value={value} suffix={suffix} />}
      <Text type="secondary">{helper}</Text>
    </Card>
  );
}

export default function AnalyticsView() {
  const [messageApi, contextHolder] = message.useMessage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/overview')
      .then(({ data: overview }) => setData(overview))
      .catch((error) => messageApi.error(getApiError(error, 'Could not load analytics.')))
      .finally(() => setLoading(false));
  }, []);

  const activity = data?.dailyActivity?.filter((_, index) => index % 3 === 0 || index === data.dailyActivity.length - 1).map((item) => ({
    ...item,
    label: new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${item.date}T00:00:00Z`)),
  })) ?? [];
  const statusData = data?.leadStatusBreakdown.map((item) => ({ ...item, label: statusNames[item.status] || item.status })) ?? [];
  const temperatureData = data?.temperatureBreakdown.filter((item) => item.count > 0).map((item) => ({ ...item, name: item.temperature === 'UNSCORED' ? 'Unscored' : item.temperature.charAt(0) + item.temperature.slice(1).toLowerCase() })) ?? [];
  const messagesLast30Days = data?.dailyActivity.reduce((sum, item) => sum + item.messages, 0) ?? 0;

  return (
    <div className="analytics-page">
      {contextHolder}
      <div className="page-heading">
        <div>
          <span className="eyebrow">PERFORMANCE OVERVIEW</span>
          <Title level={2}>Analytics</Title>
          <Paragraph>Track lead quality, pipeline movement, and customer engagement over time.</Paragraph>
        </div>
        <span className="analytics-range-label">Last 30 days activity</span>
      </div>

      <Row gutter={[16, 16]} className="analytics-metrics-row">
        <Col xs={12} xl={6}><MetricCard title="Total leads" value={data?.summary.totalLeads ?? 0} helper="All-time in your pipeline" loading={loading} /></Col>
        <Col xs={12} xl={6}><MetricCard title="Hot leads" value={data?.summary.hotLeads ?? 0} helper="Ready for a timely follow-up" loading={loading} /></Col>
        <Col xs={12} xl={6}><MetricCard title="Open conversations" value={data?.summary.openConversations ?? 0} helper={`${data?.summary.totalConversations ?? 0} total conversations`} loading={loading} /></Col>
        <Col xs={12} xl={6}><MetricCard title="Average lead score" value={data?.summary.averageLeadScore ?? 0} suffix="/ 100" helper="Across leads with a score" loading={loading} /></Col>
      </Row>

      <Row gutter={[16, 16]} className="analytics-chart-row">
        <Col xs={24} xl={14}>
          <Card className="analytics-chart-card" bordered={false}>
            <div className="analytics-chart-heading"><div><Title level={4}>Pipeline by status</Title><Text type="secondary">Where leads currently sit in the sales process.</Text></div></div>
            {loading ? <Skeleton active paragraph={{ rows: 6 }} /> : statusData.length ? (
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusData} margin={{ top: 12, right: 10, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="#edf1ed" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#85938a', fontSize: 10 }} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#9aa69e', fontSize: 9 }} />
                    <Tooltip cursor={{ fill: '#f6f8f6' }} contentStyle={{ border: '1px solid #e9eeea', borderRadius: 9, fontSize: 11 }} />
                    <Bar dataKey="count" name="Leads" fill="#4f8268" radius={[5, 5, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <Empty />}
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card className="analytics-chart-card" bordered={false}>
            <div className="analytics-chart-heading"><div><Title level={4}>Lead temperature</Title><Text type="secondary">Qualification mix across your leads.</Text></div></div>
            {loading ? <Skeleton active paragraph={{ rows: 6 }} /> : temperatureData.length ? (
              <div className="temperature-chart-layout">
                <div className="temperature-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={temperatureData} dataKey="count" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={3} stroke="none">
                        {temperatureData.map((item) => <Cell key={item.temperature} fill={temperatureColors[item.temperature]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ border: '1px solid #e9eeea', borderRadius: 9, fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="temperature-chart-total"><strong>{data.summary.totalLeads}</strong><small>Total leads</small></div>
                </div>
                <div className="temperature-legend">
                  {temperatureData.map((item) => (
                    <div className="temperature-legend-item" key={item.temperature}>
                      <span><i style={{ background: temperatureColors[item.temperature] }} />{item.name}</span>
                      <strong>{item.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : <Empty description="No leads to chart yet." />}
          </Card>
        </Col>
      </Row>

      <Card className="analytics-chart-card analytics-activity-card" bordered={false}>
        <div className="analytics-chart-heading">
          <div><Title level={4}>Activity over time</Title><Text type="secondary">New leads and conversations created each day.</Text></div>
          <span className="activity-total"><strong>{messagesLast30Days}</strong><small>messages in 30 days</small></span>
        </div>
        {loading ? <Skeleton active paragraph={{ rows: 7 }} /> : (
          <div className="activity-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activity} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="leadArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#4f8268" stopOpacity={0.18} /><stop offset="95%" stopColor="#4f8268" stopOpacity={0} /></linearGradient>
                  <linearGradient id="conversationArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#7ea6bd" stopOpacity={0.18} /><stop offset="95%" stopColor="#7ea6bd" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid stroke="#edf1ed" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#929e96', fontSize: 9 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#9aa69e', fontSize: 9 }} />
                <Tooltip contentStyle={{ border: '1px solid #e9eeea', borderRadius: 9, fontSize: 11 }} />
                <Area type="monotone" dataKey="leads" name="New leads" stroke="#4f8268" strokeWidth={2} fill="url(#leadArea)" />
                <Area type="monotone" dataKey="conversations" name="Conversations" stroke="#7ea6bd" strokeWidth={2} fill="url(#conversationArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
      <div className="analytics-note">Counts update from your current CRM records. Daily activity uses UTC dates.</div>
    </div>
  );
}
