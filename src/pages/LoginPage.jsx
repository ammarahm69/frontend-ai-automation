import { useState } from 'react';
import { Button, Form, Input, Typography, message } from 'antd';
import { LockOutlined, MailOutlined, RiseOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import { getApiError } from '../lib/api.js';

const { Title, Text, Paragraph } = Typography;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleLogin(values) {
    setLoading(true);
    try {
      await login(values.email, values.password);
      navigate('/admin', { replace: true });
    } catch (error) {
      message.error(getApiError(error, 'Sign in failed. Check your email and password.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-story">
        <div className="brand-lockup brand-lockup-light">
          <span className="brand-mark"><RiseOutlined /></span>
          <span>Northstar<span className="brand-soft"> CRM</span></span>
        </div>
        <div className="login-story-copy">
          <span className="eyebrow eyebrow-light">A clearer view of every opportunity</span>
          <Title>Build better customer relationships.</Title>
          <Paragraph>
            Keep every new lead, conversation, and next step moving in the same direction.
          </Paragraph>
        </div>
        <div className="login-story-foot">
          <span className="story-orbit orbit-one" />
          <span className="story-orbit orbit-two" />
          <span className="story-caption">Thoughtful sales, from first hello to signed deal.</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card-wrap">
          <div className="brand-lockup brand-lockup-dark mobile-brand">
            <span className="brand-mark"><RiseOutlined /></span>
            <span>Northstar<span className="brand-soft"> CRM</span></span>
          </div>
          <span className="eyebrow">ADMIN WORKSPACE</span>
          <Title level={2}>Welcome back</Title>
          <Paragraph className="login-intro">Sign in to manage your leads and sales pipeline.</Paragraph>

          <Form layout="vertical" requiredMark={false} onFinish={handleLogin} size="large">
            <Form.Item
              label="Email address"
              name="email"
              rules={[{ required: true, message: 'Enter your admin email.' }, { type: 'email', message: 'Enter a valid email.' }]}
            >
              <Input autoComplete="username" prefix={<MailOutlined />} placeholder="you@company.com" />
            </Form.Item>
            <Form.Item
              label="Password"
              name="password"
              rules={[{ required: true, message: 'Enter your password.' }]}
            >
              <Input.Password autoComplete="current-password" prefix={<LockOutlined />} placeholder="Your password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={loading} className="login-submit">
              Sign in to dashboard
            </Button>
          </Form>
          <Text className="login-footnote">Admin access only · Your session ends when this tab closes</Text>
        </div>
      </section>
    </main>
  );
}
