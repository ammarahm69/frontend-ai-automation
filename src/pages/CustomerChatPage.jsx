import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Button, Input, Spin, Typography, message } from 'antd';
import {
  ArrowUpOutlined,
  CheckCircleOutlined,
  CommentOutlined,
  ReloadOutlined,
  RiseOutlined,
  UserOutlined,
} from '@ant-design/icons';
import api, { getApiError } from '../lib/api.js';

const { Title, Text, Paragraph } = Typography;

const starterPrompts = [
  'I need a website for my restaurant',
  'I want help with digital marketing',
];

export default function CustomerChatPage() {
  const [messageApi, contextHolder] = message.useMessage();
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: "Hi! I'm the sales assistant. Tell me a little about your project, and I'll help you figure out a good next step.",
    },
  ]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  async function sendMessage(text = draft) {
    const content = text.trim();
    if (!content || sending) return;

    setDraft('');
    setSending(true);
    setMessages((items) => [...items, { id: `customer-${Date.now()}`, role: 'customer', content }]);
    try {
      const { data } = await api.post('/chat/messages', {
        message: content,
        ...(conversationId ? { conversationId } : {}),
      }, { timeout: 60000 });
      setConversationId(data.conversationId);
      setMessages((items) => [...items, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
      }]);
    } catch (error) {
      const explanation = getApiError(error, 'The assistant could not reply right now. Please try again.');
      messageApi.error(explanation);
      setMessages((items) => [...items, {
        id: `error-${Date.now()}`,
        role: 'error',
        content: 'I could not send that message. Please check that the backend is running and try again.',
      }]);
    } finally {
      setSending(false);
    }
  }

  function startNewConversation() {
    setConversationId(null);
    setDraft('');
    setMessages([{
      id: `welcome-${Date.now()}`,
      role: 'assistant',
      content: "Hi! I'm the sales assistant. Tell me a little about your project, and I'll help you figure out a good next step.",
    }]);
  }

  return (
    <main className="customer-page">
      {contextHolder}
      <header className="customer-header">
        <Link to="/" className="brand-lockup customer-brand" aria-label="Northstar home">
          <span className="brand-mark"><RiseOutlined /></span>
          <span>Northstar<span className="brand-soft"> Studio</span></span>
        </Link>
        <div className="customer-header-right">
          <span className="customer-header-note"><i /> Sales team online</span>
          <Link to="/admin/login" className="admin-link">Admin sign in</Link>
        </div>
      </header>

      <section className="customer-main">
        <div className="customer-intro">
          <span className="eyebrow">A BETTER WAY TO GET STARTED</span>
          <Title>Let’s talk about what you’re building.</Title>
          <Paragraph>
            Tell us what you have in mind. We’ll learn about your goals and help you find a clear next step.
          </Paragraph>
          <div className="customer-benefits">
            <div><span><CommentOutlined /></span><div><strong>Start with your idea</strong><small>Describe what you need in your own words.</small></div></div>
            <div><span><CheckCircleOutlined /></span><div><strong>Get a helpful response</strong><small>We’ll ask a few questions to understand your goals.</small></div></div>
            <div><span><UserOutlined /></span><div><strong>Choose your next step</strong><small>Share contact details if you’d like a follow-up.</small></div></div>
          </div>
          <Text className="customer-demo-note"><CheckCircleOutlined /> Demo site — please use sample information while exploring.</Text>
        </div>

        <section className="customer-chat-card" aria-label="Sales inquiry chat">
          <div className="customer-chat-header">
            <Avatar className="customer-assistant-avatar" icon={<RiseOutlined />} />
            <div className="customer-chat-title"><strong>Project assistant</strong><span><i /> Usually replies right away</span></div>
            <Button type="text" icon={<ReloadOutlined />} onClick={startNewConversation} aria-label="Start a new conversation" title="Start a new conversation" />
          </div>

          <div className="customer-chat-messages" aria-live="polite">
            <div className="customer-chat-date">TODAY</div>
            {messages.map((item) => (
              <div key={item.id} className={`customer-chat-row customer-chat-row-${item.role}`}>
                {item.role === 'assistant' && <Avatar size={28} className="customer-message-avatar" icon={<RiseOutlined />} />}
                <div className="customer-chat-bubble">
                  {item.content}
                  {item.role === 'error' && <Button type="link" size="small" onClick={() => sendMessage(messages.at(-2)?.content || '')}>Try again</Button>}
                </div>
              </div>
            ))}
            {sending && <div className="customer-chat-row customer-chat-row-assistant"><Avatar size={28} className="customer-message-avatar" icon={<RiseOutlined />} /><div className="customer-chat-bubble customer-thinking"><Spin size="small" /><span>Thinking…</span></div></div>}
            {messages.length === 1 && !sending && <div className="customer-starter-prompts"><span>TRY A TOPIC</span>{starterPrompts.map((prompt) => <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>{prompt}</button>)}</div>}
            <div ref={messagesEndRef} />
          </div>

          <div className="customer-composer">
            <Input.TextArea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Tell us what you are working on…"
              autoSize={{ minRows: 1, maxRows: 4 }}
              maxLength={4000}
              disabled={sending}
              aria-label="Your message"
            />
            <Button type="primary" shape="circle" icon={<ArrowUpOutlined />} loading={sending} disabled={!draft.trim()} onClick={() => sendMessage()} aria-label="Send message" />
            <small>Press Enter to send · Shift + Enter for a new line</small>
          </div>
        </section>
      </section>

      <footer className="customer-footer">Northstar Studio <span>·</span> A friendly first step for your next project</footer>
    </main>
  );
}
