import { useEffect, useState } from 'react';
import { Avatar, Button, Empty, Input, Pagination, Select, Skeleton, Tag, Typography, message } from 'antd';
import { CheckOutlined, SearchOutlined, StopOutlined, UserOutlined } from '@ant-design/icons';
import api, { getApiError } from '../lib/api.js';

const { Title, Text, Paragraph } = Typography;

function initials(value) {
  const name = value?.trim() || 'Guest';
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
}

function formatTime(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

export default function ConversationsView() {
  const [messageApi, contextHolder] = message.useMessage();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [status, setStatus] = useState('OPEN');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [conversation, setConversation] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    setLoadingList(true);
    api.get('/conversations', { params: { status: status === 'ALL' ? undefined : status, search: search || undefined, page, limit: 20 } })
      .then(({ data }) => {
        if (!active) return;
        setItems(data.data);
        setMeta(data.meta);
        setSelectedId(data.data[0]?.id ?? null);
      })
      .catch((error) => { if (active) messageApi.error(getApiError(error, 'Could not load conversations.')); })
      .finally(() => { if (active) setLoadingList(false); });
    return () => { active = false; };
  }, [status, search, page]);

  useEffect(() => {
    let active = true;
    if (!selectedId) { setConversation(null); return () => { active = false; }; }
    setLoadingDetail(true);
    api.get(`/conversations/${selectedId}`)
      .then(({ data }) => { if (active) setConversation(data); })
      .catch((error) => { if (active) messageApi.error(getApiError(error, 'Could not load this conversation.')); })
      .finally(() => { if (active) setLoadingDetail(false); });
    return () => { active = false; };
  }, [selectedId]);

  async function changeStatus() {
    if (!conversation) return;
    const nextStatus = conversation.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    setUpdating(true);
    try {
      await api.patch(`/conversations/${conversation.id}/status`, { status: nextStatus });
      messageApi.success(nextStatus === 'CLOSED' ? 'Conversation closed.' : 'Conversation reopened.');
      setStatus(nextStatus);
      setPage(1);
    } catch (error) {
      messageApi.error(getApiError(error, 'Could not update conversation status.'));
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="conversations-page">
      {contextHolder}
      <div className="page-heading conversation-page-heading">
        <div>
          <span className="eyebrow">CUSTOMER MESSAGES</span>
          <Title level={2}>Conversations</Title>
          <Paragraph>Read customer chats, review linked leads, and close conversations when they are complete.</Paragraph>
        </div>
      </div>

      <section className="conversation-workspace">
        <aside className="conversation-list-pane">
          <div className="conversation-list-header">
            <Title level={4}>Inbox</Title>
            <Tag>{meta.total}</Tag>
          </div>
          <Input
            className="conversation-search"
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search chats or customers"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Select
            className="conversation-status-filter"
            value={status}
            onChange={(value) => { setStatus(value); setPage(1); }}
            options={[{ value: 'OPEN', label: 'Open conversations' }, { value: 'CLOSED', label: 'Closed conversations' }, { value: 'ALL', label: 'All conversations' }]}
          />
          <div className="conversation-list-items">
            {loadingList ? <div className="conversation-list-skeleton"><Skeleton active avatar paragraph={{ rows: 2 }} /><Skeleton active avatar paragraph={{ rows: 2 }} /></div> : items.length ? items.map((item) => {
              const lastMessage = item.messages[0];
              const label = item.lead?.name || item.lead?.email || 'Website visitor';
              return (
                <button
                  className={`conversation-list-item ${selectedId === item.id ? 'conversation-list-item-selected' : ''}`}
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                >
                  <Avatar className="conversation-avatar">{initials(label)}</Avatar>
                  <span className="conversation-list-copy">
                    <span className="conversation-list-title"><strong>{label}</strong><time>{formatTime(lastMessage?.createdAt || item.updatedAt)}</time></span>
                    <span className="conversation-list-preview">{lastMessage?.content || 'No messages yet'}</span>
                    <span className="conversation-list-meta"><small>{item._count.messages} messages</small>{item.lead?.temperature && <Tag color={{ HOT: 'volcano', WARM: 'gold', COLD: 'blue' }[item.lead.temperature]}>{item.lead.temperature}</Tag>}</span>
                  </span>
                </button>
              );
            }) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No conversations found." />}
          </div>
          {meta.total > meta.limit && <div className="conversation-pagination"><Pagination size="small" current={page} pageSize={meta.limit} total={meta.total} showSizeChanger={false} onChange={setPage} /></div>}
        </aside>

        <section className="conversation-detail-pane">
          {loadingDetail ? <div className="conversation-detail-loading"><Skeleton active avatar paragraph={{ rows: 5 }} /></div> : conversation ? (
            <>
              <header className="conversation-detail-header">
                <div className="conversation-contact">
                  <Avatar className="conversation-avatar conversation-avatar-large">{initials(conversation.lead?.name || conversation.lead?.email)}</Avatar>
                  <div><strong>{conversation.lead?.name || conversation.lead?.email || 'Website visitor'}</strong><Text type="secondary">Started {formatTime(conversation.createdAt)}</Text></div>
                </div>
                <div className="conversation-header-actions">
                  <Tag color={conversation.status === 'OPEN' ? 'green' : 'default'}>{conversation.status === 'OPEN' ? 'Open' : 'Closed'}</Tag>
                  <Button
                    size="small"
                    icon={conversation.status === 'OPEN' ? <StopOutlined /> : <CheckOutlined />}
                    loading={updating}
                    onClick={changeStatus}
                  >{conversation.status === 'OPEN' ? 'Close chat' : 'Reopen'}</Button>
                </div>
              </header>
              {conversation.lead && (
                <div className="conversation-linked-lead">
                  <UserOutlined />
                  <span>Linked lead</span>
                  <strong>{conversation.lead.name || conversation.lead.email || 'Lead'}</strong>
                  {conversation.lead.score != null && <Tag color="green">Score {conversation.lead.score}</Tag>}
                  <Tag color={{ HOT: 'volcano', WARM: 'gold', COLD: 'blue' }[conversation.lead.temperature]}>{conversation.lead.temperature || 'Unscored'}</Tag>
                </div>
              )}
              <div className="conversation-messages">
                {conversation.messages.length ? conversation.messages.map((item) => (
                  <div className={`message-row message-row-${item.role.toLowerCase()}`} key={item.id}>
                    <div className="message-bubble">
                      <div className="message-author">{item.role === 'CUSTOMER' ? (conversation.lead?.name || 'Customer') : item.role === 'ADMIN' ? 'Team member' : 'AI assistant'}</div>
                      <Paragraph>{item.content}</Paragraph>
                      <time>{formatTime(item.createdAt)}</time>
                    </div>
                  </div>
                )) : <Empty description="This conversation has no messages." />}
              </div>
              <footer className="conversation-detail-footer"><Text type="secondary">{conversation.status === 'OPEN' ? 'Customer replies are handled by the AI assistant.' : `Closed ${formatTime(conversation.closedAt)}. Reopen to return it to the inbox.`}</Text></footer>
            </>
          ) : (
            <div className="conversation-empty-state"><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Select a conversation to read the messages." /></div>
          )}
        </section>
      </section>
    </div>
  );
}
