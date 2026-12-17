// src/pages/Register.tsx
import React, { useState } from 'react';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  Space,
  message,
  Divider,
} from 'antd';
import {
  UserOutlined,
  LockOutlined,
  MailOutlined,
  PhoneOutlined,
  HomeOutlined,
  TeamOutlined,
  ArrowLeftOutlined,
  GoogleOutlined,
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../components/ThemeProvider';
import './Register.css';

const { Title, Text } = Typography;

interface RegisterFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  organization?: string;
  location?: string;
  phone?: string;
}

const Register: React.FC = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const { register, socialLogin } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const handleGoogleRegister = async () => {
    setLoading(true);
    try {
      const ok = await socialLogin('google');
      if (ok) {
        message.success('Signed up with Google!');
        navigate('/community', { replace: true });
      }
    } finally {
      setLoading(false);
    }
  };

  const onFinish = async (values: RegisterFormData) => {
    if (values.password !== values.confirmPassword) {
      message.error('Passwords do not match!');
      return;
    }

    setLoading(true);
    try {
      const success = await register({
        name: values.name,
        email: values.email,
        password: values.password,
        // 🔐 ROLE IS FIXED HERE – user cannot pick it
        role: 'community_user',
        organization: values.organization,
        location: values.location,
        phone: values.phone,
      });

      if (success) {
        navigate('/dashboard');
      }
    } catch (error) {
      message.error('Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`register-page ${isDark ? 'dark' : 'light'}`}>
      {/* Animated Background */}
      <div className="register-background" />
      <div className="register-background-overlay" />

      <div className="register-container">
        <div className="register-split-card">
          {/* Left Panel: Brand + Other Options */}
          <aside className="auth-left-panel">
            <div className="auth-left-top">
              <Button
                type="text"
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate('/')}
                className="back-button-left"
              >
                Back to Home
              </Button>

              <div className="auth-brand-block">
                <div className="logo-icon-badge">🌊</div>
                <Title level={2} className="auth-brand-title">
                  AquaShield
                </Title>
                <Text className="auth-brand-subtitle">
                  Join thousands of citizens & health workers protecting water safety.
                </Text>
              </div>
            </div>

            <div className="auth-left-options">
              <Button
                icon={<GoogleOutlined />}
                className="social-button-left google"
                onClick={handleGoogleRegister}
                loading={loading}
                block
                size="large"
              >
                Continue with Google
              </Button>

              <div className="auth-switch-box">
                <Text className="auth-switch-text">Already have an account?</Text>
                <Link to="/login" className="auth-switch-link">
                  Sign in here →
                </Link>
              </div>
            </div>
          </aside>

          {/* Right Panel: Compact 2-Column Registration Form */}
          <main className="auth-right-panel">
            <div className="register-header-right">
              <Title level={2} className="register-title">
                Create Account
              </Title>
              <Text className="register-subtitle">
                Fill in your details below — no scrolling required
              </Text>
            </div>

            <Form
              form={form}
              name="register"
              size="middle"
              onFinish={onFinish}
              autoComplete="off"
              layout="vertical"
              className="register-form"
              requiredMark={false}
            >
              <div className="register-grid-2">
                <Form.Item
                  label="Full Name"
                  name="name"
                  rules={[
                    { required: true, message: 'Please input your full name!' },
                    { min: 2, message: 'Name must be at least 2 characters!' },
                  ]}
                >
                  <Input
                    prefix={<UserOutlined className="input-icon" />}
                    placeholder="Enter your full name"
                    className="register-input"
                  />
                </Form.Item>

                <Form.Item
                  label="Email Address"
                  name="email"
                  rules={[
                    { required: true, message: 'Please input your email!' },
                    { type: 'email', message: 'Please enter a valid email!' },
                  ]}
                >
                  <Input
                    prefix={<MailOutlined className="input-icon" />}
                    placeholder="Enter your email"
                    className="register-input"
                  />
                </Form.Item>

                <Form.Item
                  label="Password"
                  name="password"
                  rules={[
                    { required: true, message: 'Please input your password!' },
                    { min: 6, message: 'At least 6 characters!' },
                    {
                      pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
                      message: 'Needs uppercase, lowercase & number!',
                    },
                  ]}
                >
                  <Input.Password
                    prefix={<LockOutlined className="input-icon" />}
                    placeholder="Enter password"
                    className="register-input"
                  />
                </Form.Item>

                <Form.Item
                  label="Confirm Password"
                  name="confirmPassword"
                  dependencies={['password']}
                  rules={[
                    { required: true, message: 'Please confirm your password!' },
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (!value || getFieldValue('password') === value) {
                          return Promise.resolve();
                        }
                        return Promise.reject(new Error('Passwords do not match!'));
                      },
                    }),
                  ]}
                >
                  <Input.Password
                    prefix={<LockOutlined className="input-icon" />}
                    placeholder="Confirm password"
                    className="register-input"
                  />
                </Form.Item>

                <Form.Item label="Organization (Optional)" name="organization">
                  <Input
                    prefix={<TeamOutlined className="input-icon" />}
                    placeholder="Organization"
                    className="register-input"
                  />
                </Form.Item>

                <Form.Item label="Location (Optional)" name="location">
                  <Input
                    prefix={<HomeOutlined className="input-icon" />}
                    placeholder="City, State"
                    className="register-input"
                  />
                </Form.Item>
              </div>

              <Form.Item label="Phone (Optional)" name="phone" style={{ marginBottom: 14 }}>
                <Input
                  prefix={<PhoneOutlined className="input-icon" />}
                  placeholder="+91-XXXXXXXXXX"
                  className="register-input"
                />
              </Form.Item>

              <Form.Item style={{ marginBottom: 0 }}>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={loading}
                  className="register-button"
                  block
                  size="large"
                >
                  {loading ? 'Creating Account...' : 'Create Account'}
                </Button>
              </Form.Item>
            </Form>
          </main>
        </div>
      </div>
    </div>
  );
};

export default Register;
