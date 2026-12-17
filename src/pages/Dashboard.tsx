// src/pages/Dashboard.tsx
import React from 'react';
import { Row, Col, Card, Statistic, Table, Tag, Progress, Timeline, List, Button, Empty } from 'antd';
import { 
  ArrowUpOutlined, 
  ArrowDownOutlined, 
  AlertOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  BellOutlined,
  FileTextOutlined,
  BookOutlined
} from '@ant-design/icons';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../components/ThemeProvider';
import { useAuth } from '../contexts/AuthContext';
import './Dashboard.css';

// Mock data (kept from your original file)
const weeklyData = [
  { day: 'Mon', cases: 12, recovered: 8, active: 4 },
  { day: 'Tue', cases: 19, recovered: 15, active: 4 },
  { day: 'Wed', cases: 8, recovered: 12, active: 0 },
  { day: 'Thu', cases: 15, recovered: 10, active: 5 },
  { day: 'Fri', cases: 22, recovered: 18, active: 4 },
  { day: 'Sat', cases: 18, recovered: 14, active: 4 },
  { day: 'Sun', cases: 25, recovered: 20, active: 5 },
];

const diseaseDistribution = [
  { name: 'Diarrhea', value: 45, color: '#8884d8' },
  { name: 'Cholera', value: 25, color: '#82ca9d' },
  { name: 'Typhoid', value: 20, color: '#ffc658' },
  { name: 'Hepatitis A', value: 10, color: '#ff7c7c' },
];

const waterQualityData = [
  { location: 'Village A', safe: 75, warning: 20, contaminated: 5 },
  { location: 'Village B', safe: 60, warning: 30, contaminated: 10 },
  { location: 'Village C', safe: 80, warning: 15, contaminated: 5 },
  { location: 'Village D', safe: 50, warning: 35, contaminated: 15 },
];

const recentAlerts = [
  {
    key: '1',
    type: 'Outbreak',
    location: 'Village A',
    severity: 'High',
    time: '2 hours ago',
    status: 'Active'
  },
  {
    key: '2',
    type: 'Water Contamination',
    location: 'Village B',
    severity: 'Medium',
    time: '5 hours ago',
    status: 'Investigating'
  },
  {
    key: '3',
    type: 'General Alert',
    location: 'Village C',
    severity: 'Low',
    time: '1 day ago',
    status: 'Resolved'
  }
];

const alertColumns = [
  { title: 'Type', dataIndex: 'type', key: 'type' },
  { title: 'Location', dataIndex: 'location', key: 'location' },
  { 
    title: 'Severity', 
    dataIndex: 'severity', 
    key: 'severity',
    render: (severity: string) => {
      // Use stronger, high-contrast colors (hex) so tags are clearly visible
      const map: Record<string, { bg: string; fg: string }> = {
        High: { bg: '#f5222d', fg: '#ffffff' },
        Medium: { bg: '#faad14', fg: '#000000' },
        Low: { bg: '#40a9ff', fg: '#ffffff' },
      };
      const c = map[severity] || { bg: '#d9d9d9', fg: '#000' };
      return <Tag style={{ backgroundColor: c.bg, color: c.fg, fontWeight: 600 }}>{severity}</Tag>;
    }
  },
  { title: 'Time', dataIndex: 'time', key: 'time' },
  { 
    title: 'Status', 
    dataIndex: 'status', 
    key: 'status',
    render: (status: string) => {
      const map: Record<string, { bg: string; fg: string }> = {
        Active: { bg: '#f5222d', fg: '#ffffff' },
        Investigating: { bg: '#faad14', fg: '#000000' },
        Resolved: { bg: '#52c41a', fg: '#ffffff' },
      };
      const c = map[status] || { bg: '#d9d9d9', fg: '#000' };
      return <Tag style={{ backgroundColor: c.bg, color: c.fg, fontWeight: 600 }}>{status}</Tag>;
    }
  }
];

// --- Small sub-views for role-specific dashboards ---

const AshaView: React.FC = () => {
  // For now we show a compact view using the same mock data.
  // You can replace these with real API calls later.
  const recentWater = waterQualityData.slice(0, 6);
  const recentPreds = diseaseDistribution.slice(0, 4);

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>ASHA Dashboard</h1>
        <p className="dashboard-sub">Overview of tests and local alerts</p>
      </div>

      <Row gutter={[16, 16]} className="stats-row">
        <Col xs={24} sm={12} md={8}>
          <Card className="chart-card">
            <Statistic title="Water tests" value={recentWater.length * 5} prefix={<FileTextOutlined />} />
            <div className="stat-sub">Your recent tests</div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card className="chart-card">
            <Statistic title="Distinct sites" value={recentWater.length} prefix={<CheckCircleOutlined />} />
            <div className="stat-sub">Unique water sources</div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card className="chart-card">
            <Statistic title="Alerts flagged" value={recentPreds.length} prefix={<ExclamationCircleOutlined />} />
            <div className="stat-sub">Potential issues</div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="charts-row">
        <Col xs={24} lg={14}>
          <Card className="chart-card" title="Recent Water Test Summary">
            <Table
              dataSource={recentWater.map((r, i) => ({ key: i, ...r }))}
              columns={[
                { title: 'Location', dataIndex: 'location', key: 'location' },
                { title: 'Safe %', dataIndex: 'safe', key: 'safe' },
                { title: 'Warning %', dataIndex: 'warning', key: 'warning' },
                { title: 'Contaminated %', dataIndex: 'contaminated', key: 'contaminated' }
              ]}
              pagination={{ pageSize: 5 }}
              size="small"
            />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card className="chart-card" title="Recent Alerts">
            <List
              dataSource={recentAlerts}
              renderItem={item => (
                <List.Item>
                  <List.Item.Meta
                    title={`${item.type} - ${item.location}`}
                    description={`${item.severity} | ${item.time}`}
                  />
                  <div>{item.status}</div>
                </List.Item>
              )}
            />
          </Card>

          <Card className="chart-card" style={{ marginTop: 16 }}>
            <h3 style={{ marginBottom: 8 }}>Quick Actions</h3>
            <Button type="primary" block style={{ marginBottom: 8 }}>Report Water Quality</Button>
            <Button block style={{ marginBottom: 8 }}>Report Symptoms</Button>
            <Button block>View My Submissions</Button>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

const CommunityView: React.FC = () => {
  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Community Dashboard</h1>
        <p className="dashboard-sub">Simple overview for community users</p>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={8}>
          <Card className="chart-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0 }}>Alerts</h3>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Active notifications</p>
              </div>
              <BellOutlined style={{ fontSize: 28, color: 'var(--primary-color)' }} />
            </div>
            <div style={{ marginTop: 12 }}>
              <Button type="primary" block>View Alerts</Button>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Card className="chart-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0 }}>Report</h3>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Report issues quickly</p>
              </div>
              <FileTextOutlined style={{ fontSize: 28, color: 'var(--primary-color)' }} />
            </div>
            <div style={{ marginTop: 12 }}>
              <Button block style={{ marginBottom: 8 }}>Report Symptoms</Button>
              <Button block>Report Water Quality</Button>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Card className="chart-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0 }}>Education</h3>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Helpful resources</p>
              </div>
              <BookOutlined style={{ fontSize: 28, color: 'var(--primary-color)' }} />
            </div>
            <div style={{ marginTop: 12 }}>
              <Button block>Open Education</Button>
            </div>
          </Card>
        </Col>
      </Row>

      <Row style={{ marginTop: 16 }}>
        <Col xs={24}>
          <Card className="chart-card" title="Community Resources">
            <List
              size="small"
              dataSource={[
                { title: 'How to treat water at home' },
                { title: 'Recognizing dehydration in children' },
                { title: 'When to visit a clinic' }
              ]}
              renderItem={item => <List.Item>{item.title}</List.Item>}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

// --- Original full dashboard (kept mostly unchanged) ---
const FullDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { isDark } = useTheme();

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>{t('dashboard.title')}</h1>
      </div>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} className="stats-row">
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('dashboard.totalCases')}
              value={1128}
              prefix={<AlertOutlined />}
              valueStyle={{ color: isDark ? '#1890ff' : '#31566F' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('dashboard.activeCases')}
              value={26}
              prefix={<ExclamationCircleOutlined />}
              valueStyle={{ color: '#f5222d' }}
              suffix={<ArrowUpOutlined style={{ color: '#f5222d' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('dashboard.resolvedCases')}
              value={1102}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: isDark ? '#52c41a' : '#31566F' }}
              suffix={<ArrowUpOutlined style={{ color: isDark ? '#52c41a' : '#31566F' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('dashboard.casesThisWeek')}
              value={119}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: isDark ? '#722ed1' : '#66849A' }}
              suffix={<ArrowDownOutlined style={{ color: isDark ? '#52c41a' : '#66849A' }} />}
            />
          </Card>
        </Col>
      </Row>

      {/* Charts Row */}
      <Row gutter={[16, 16]} className="charts-row">
        <Col xs={24} lg={16}>
          <Card title="Weekly Health Trends" className="chart-card">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={weeklyData}>
                <CartesianGrid 
                  strokeDasharray="3 3" 
                  stroke={isDark ? '#434343' : '#DCE4EA'} 
                />
                <XAxis 
                  dataKey="day" 
                  tick={{ fill: isDark ? '#f0f0f0' : '#667784' }}
                  axisLine={{ stroke: isDark ? '#434343' : '#DCE4EA' }}
                />
                <YAxis 
                  tick={{ fill: isDark ? '#f0f0f0' : '#667784' }}
                  axisLine={{ stroke: isDark ? '#434343' : '#DCE4EA' }}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: isDark ? '#1f1f1f' : '#FFFFFF',
                    border: `1px solid ${isDark ? '#434343' : '#DCE4EA'}`,
                    borderRadius: '6px',
                    color: isDark ? '#f0f0f0' : '#263746'
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="cases" stroke={isDark ? '#8884d8' : '#31566F'} strokeWidth={2} />
                <Line type="monotone" dataKey="recovered" stroke={isDark ? '#82ca9d' : '#66849A'} strokeWidth={2} />
                <Line type="monotone" dataKey="active" stroke={isDark ? '#ffc658' : '#667784'} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Disease Distribution" className="chart-card">
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={diseaseDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {diseaseDistribution.map((entry, index) => {
                    const lightPiePalette = ['#31566F', '#66849A', '#667784', '#263746'];
                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={isDark ? entry.color : lightPiePalette[index % lightPiePalette.length]}
                      />
                    );
                  })}
                </Pie>
                <Tooltip 
                  contentStyle={{
                    backgroundColor: isDark ? '#1f1f1f' : '#FFFFFF',
                    border: `1px solid ${isDark ? '#434343' : '#DCE4EA'}`,
                    borderRadius: '6px',
                    color: isDark ? '#f0f0f0' : '#263746'
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      {/* Water Quality and Recent Activity */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title="Water Quality Overview" className="chart-card">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={waterQualityData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? undefined : '#DCE4EA'} />
                <XAxis
                  dataKey="location"
                  tick={isDark ? undefined : { fill: '#667784' }}
                  axisLine={isDark ? undefined : { stroke: '#DCE4EA' }}
                />
                <YAxis
                  tick={isDark ? undefined : { fill: '#667784' }}
                  axisLine={isDark ? undefined : { stroke: '#DCE4EA' }}
                />
                <Tooltip
                  contentStyle={isDark ? undefined : {
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #DCE4EA',
                    borderRadius: '6px',
                    color: '#263746'
                  }}
                />
                <Legend />
                <Bar dataKey="safe" stackId="a" fill={isDark ? '#52c41a' : '#31566F'} />
                <Bar dataKey="warning" stackId="a" fill={isDark ? '#faad14' : '#66849A'} />
                <Bar dataKey="contaminated" stackId="a" fill={isDark ? '#f5222d' : '#263746'} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="Recent Activity">
            <Timeline>
              <Timeline.Item color="red">
                <p>Outbreak alert in Village A</p>
                <p className="timeline-time">2 hours ago</p>
              </Timeline.Item>
              <Timeline.Item color="orange">
                <p>Water contamination reported</p>
                <p className="timeline-time">5 hours ago</p>
              </Timeline.Item>
              <Timeline.Item color="green">
                <p>Alert resolved in Village C</p>
                <p className="timeline-time">1 day ago</p>
              </Timeline.Item>
              <Timeline.Item color="blue">
                <p>Weekly health report generated</p>
                <p className="timeline-time">2 days ago</p>
              </Timeline.Item>
            </Timeline>
          </Card>
        </Col>
      </Row>

      {/* Recent Alerts Table */}
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card title="Recent Alerts">
            <Table 
              columns={alertColumns} 
              dataSource={recentAlerts} 
              pagination={false}
              size="small"
            />
          </Card>
        </Col>
      </Row>

      {/* Hotspots / Water sources / Resources */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="Hotspots">
            <div className="hotspot-item">
              <div className="hotspot-header">
                <span className="hotspot-name">Village A</span>
                <Tag style={{ backgroundColor: '#f5222d', color: '#ffffff', fontWeight: 600 }}>Critical</Tag>
              </div>
              <Progress percent={85} status="exception" />
              <p className="hotspot-details">12 active cases, water contamination detected</p>
            </div>
            <div className="hotspot-item">
              <div className="hotspot-header">
                <span className="hotspot-name">Village B</span>
                <Tag style={{ backgroundColor: '#faad14', color: '#000000', fontWeight: 600 }}>High</Tag>
              </div>
              <Progress percent={65} />
              <p className="hotspot-details">8 active cases, monitoring ongoing</p>
            </div>
            <div className="hotspot-item">
              <div className="hotspot-header">
                <span className="hotspot-name">Village C</span>
                <Tag style={{ backgroundColor: '#40a9ff', color: '#ffffff', fontWeight: 600 }}>Medium</Tag>
              </div>
              <Progress percent={35} />
              <p className="hotspot-details">3 active cases, preventive measures active</p>
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Water Sources Status">
            <div className="water-source-item">
              <div className="source-header">
                <span>Main Well - Village A</span>
                <Tag style={{ backgroundColor: '#f5222d', color: '#ffffff', fontWeight: 600 }}>Contaminated</Tag>
              </div>
              <p>Last tested: 2 hours ago</p>
            </div>
            <div className="water-source-item">
              <div className="source-header">
                <span>Tube Well - Village B</span>
                <Tag style={{ backgroundColor: '#faad14', color: '#000000', fontWeight: 600 }}>Warning</Tag>
              </div>
              <p>Last tested: 5 hours ago</p>
            </div>
            <div className="water-source-item">
              <div className="source-header">
                <span>Hand Pump - Village C</span>
                <Tag style={{ backgroundColor: '#52c41a', color: '#ffffff', fontWeight: 600 }}>Safe</Tag>
              </div>
              <p>Last tested: 1 day ago</p>
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Resource Allocation">
            <div className="resource-item">
              <span>Medical Teams Deployed</span>
              <span className="resource-count">8/12</span>
            </div>
            <div className="resource-item">
              <span>Water Testing Kits</span>
              <span className="resource-count">15/20</span>
            </div>
            <div className="resource-item">
              <span>Emergency Supplies</span>
              <span className="resource-count">75%</span>
            </div>
            <div className="resource-item">
              <span>Ambulances Available</span>
              <span className="resource-count">6/8</span>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

// --- Main Dashboard component with role switch ---
const Dashboard: React.FC = () => {
  const { user } = useAuth();

  // not logged in (fallback)
  if (!user) {
    return (
      <div className="dashboard">
        <div className="dashboard-header">
          <h1>Dashboard</h1>
        </div>
        <Card>
          <Empty description="Please login to view the dashboard." />
        </Card>
      </div>
    );
  }

  // choose view by role (switch)
  switch (user.role) {
    case 'asha_worker':
      return <AshaView />;
    case 'community_user':
      return <CommunityView />;
    case 'admin':
    case 'healthcare_worker':
    case 'district_health_official':
    case 'government_body':
    default:
      return <FullDashboard />;
  }
};

export default Dashboard;