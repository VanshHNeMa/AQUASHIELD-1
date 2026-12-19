import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Col, Empty, Progress, Row, Space, Spin, Statistic, Switch, Table, Tag, Tooltip, Typography } from "antd";
import { AlertOutlined, CheckCircleOutlined, ClockCircleOutlined, DatabaseOutlined, EnvironmentOutlined, ExperimentOutlined, EyeOutlined, FileTextOutlined, HeartOutlined, ReloadOutlined, RobotOutlined, SafetyCertificateOutlined } from "@ant-design/icons";
import { CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from "recharts";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { groupDiseaseCategories, groupWaterCategories, waterReadingCategory } from "../utils/healthCategories";
import "./Dashboard.css";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";
const { Title, Text, Paragraph } = Typography;
type Mode = "demo" | "live";

interface Hotspot {
  district: string;
  location: string;
  disease: string;
  count: number;
  severity: string;
  last_seen?: string;
}

interface WaterReport {
  location?: string;
  district?: string;
  created_at?: string;
  ph?: number;
  turbidity?: number;
  tds?: number;
  chlorine?: number;
  coliform?: number;
}

interface DashboardSummary {
  metrics: {
    total_predictions: number;
    active_alert_clusters: number;
    resolved_predictions: number;
    water_reports: number;
    districts_at_outbreak_threshold: number;
  };
  weekly_trend: { date: string; day: string; predictions: number; resolved: number; active: number }[];
  disease_distribution: { name: string; value: number }[];
  active_clusters: Hotspot[];
  water_reports_data: WaterReport[];
  resource_tracking_available: boolean;
  generated_at: string;
};

interface AlertRow {
  key: string;
  type: string;
  location: string;
  severity: string;
  time: string;
  status: string;
  occurredAt?: string;
}

const roleLabels: Record<string, string> = {
  admin: "System Administrator",
  asha_worker: "ASHA Worker",
  healthcare_worker: "Healthcare Professional",
  district_health_official: "District Health Official",
  government_body: "Government Official",
  volunteer: "Community Volunteer",
  community_user: "Community User",
};

const DEMO_WEEKLY = [
  { day: "Mon", cases: 12, recovered: 8, active: 4 },
  { day: "Tue", cases: 19, recovered: 15, active: 4 },
  { day: "Wed", cases: 8, recovered: 12, active: 0 },
  { day: "Thu", cases: 15, recovered: 10, active: 5 },
  { day: "Fri", cases: 22, recovered: 18, active: 4 },
  { day: "Sat", cases: 18, recovered: 14, active: 4 },
  { day: "Sun", cases: 25, recovered: 20, active: 5 },
];

const DEMO_DISEASES = [
  { name: "Diarrhea", value: 42, color: "#174A78" },
  { name: "Cholera", value: 24, color: "#4DA3E8" },
  { name: "Gastroenteritis", value: 14, color: "#69CFC8" },
  { name: "Typhoid", value: 14, color: "#B9A7F5" },
  { name: "Hepatitis A", value: 6, color: "#36B77A" },
];

const DEMO_ALERTS: AlertRow[] = [
  { key: "demo-alert-1", type: "Outbreak", location: "Village A", severity: "High", time: "2 hours ago", status: "Active" },
  { key: "demo-alert-2", type: "Water Contamination", location: "Village B", severity: "Medium", time: "5 hours ago", status: "Investigating" },
  { key: "demo-alert-3", type: "General Alert", location: "Village C", severity: "Low", time: "1 day ago", status: "Resolved" },
];

const DEMO_HOTSPOTS: Hotspot[] = [
  { district: "Demo district", location: "Village A", disease: "Diarrhea", count: 12, severity: "critical" },
  { district: "Demo district", location: "Village B", disease: "Cholera", count: 8, severity: "high" },
  { district: "Demo district", location: "Village C", disease: "Typhoid", count: 3, severity: "medium" },
];

const DEMO_WATER: WaterReport[] = [
  { location: "Main Well - Village A", district: "Demo district", turbidity: 46, coliform: 65, created_at: new Date(Date.now() - 2 * 3600000).toISOString() },
  { location: "Tube Well - Village B", district: "Demo district", turbidity: 24, coliform: 25, created_at: new Date(Date.now() - 5 * 3600000).toISOString() },
  { location: "Hand Pump - Village C", district: "Demo district", turbidity: 5, coliform: 1, created_at: new Date(Date.now() - 24 * 3600000).toISOString() },
];

const DEMO_RESOURCES = [
  { name: "Medical Teams Deployed", value: "8/12" },
  { name: "Water Testing Kits", value: "15/20" },
  { name: "Emergency Supplies", value: "75%" },
  { name: "Ambulances Available", value: "6/8" },
];

const parseBackendDate = (value?: string) => {
  if (!value) return null;
  // Mongo/Python datetimes are UTC but may arrive without a timezone suffix.
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const parsed = new Date(hasTimezone ? value : `${value}Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatRelative = (value?: string, now = Date.now()) => {
  const date = parseBackendDate(value);
  if (!date) return "Time unavailable";
  const deltaSeconds = Math.round((date.getTime() - now) / 1000);
  const direction = deltaSeconds < 0 ? "ago" : "from now";
  const seconds = Math.abs(deltaSeconds);
  if (seconds < 60) return deltaSeconds < 0 ? "Just now" : "In a moment";
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes} min ${direction}`;
  }
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    return `${hours} hr ${direction}`;
  }
  if (seconds < 7 * 86400) {
    const days = Math.floor(seconds / 86400);
    return `${days} day${days === 1 ? "" : "s"} ${direction}`;
  }
  return date.toLocaleDateString();
};

const formatAbsolute = (value?: string) => {
  const date = parseBackendDate(value);
  return date ? date.toLocaleString() : "Timestamp unavailable";
};

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const role = user?.role || "community_user";
  const [mode, setMode] = useState<Mode>("demo");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [clock, setClock] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/api/dashboard/summary?days=7`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Dashboard data could not be loaded.");
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to the live dashboard API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (mode !== "live") return;
    const timer = window.setInterval(() => setClock(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [mode]);

  const demo = mode === "demo";
  const metrics = demo ? {
    total: 1128,
    active: 26,
    resolved: 1102,
    weekly: 119,
  } : {
    total: summary?.metrics.total_predictions || 0,
    active: summary?.metrics.active_alert_clusters || 0,
    resolved: summary?.metrics.resolved_predictions || 0,
    weekly: summary?.metrics.water_reports || 0,
  };

  const weeklyTrend = demo
    ? DEMO_WEEKLY
    : (summary?.weekly_trend || []).map((row) => ({ day: row.day, cases: row.predictions, recovered: row.resolved, active: row.active }));

  const diseaseDistribution = groupDiseaseCategories(
    demo ? DEMO_DISEASES : summary?.disease_distribution || []
  );

  const hotspots = useMemo(() => demo ? DEMO_HOTSPOTS : summary?.active_clusters || [], [demo, summary]);
  const waterReports = useMemo(() => demo ? DEMO_WATER : summary?.water_reports_data || [], [demo, summary]);

  const recentAlerts = useMemo<AlertRow[]>(() => {
    if (demo) return DEMO_ALERTS;
    const clusterAlerts = (summary?.active_clusters || []).filter((item) => item.count >= 5).map((item, index) => ({
      key: `cluster-${item.district}-${item.location}-${item.disease}-${index}`,
      type: `Outbreak · ${item.disease}`,
      location: `${item.location}, ${item.district}`,
      severity: item.count >= 10 ? "High" : "Medium",
      time: "",
      status: "Active",
      occurredAt: item.last_seen,
    }));
    const waterAlerts = (summary?.water_reports_data || []).filter((item) => Number(item.coliform || 0) > 20 || Number(item.turbidity || 0) > 20).slice(0, 5).map((item, index) => ({
      key: `water-${item.district}-${item.location}-${index}`,
      type: "Water reading review",
      location: `${item.location}, ${item.district}`,
      severity: Number(item.coliform || 0) > 50 || Number(item.turbidity || 0) > 40 ? "High" : "Medium",
      time: "",
      status: "Investigating",
      occurredAt: item.created_at,
    }));
    return [...clusterAlerts, ...waterAlerts].slice(0, 8);
  }, [demo, summary]);

  const waterSources = useMemo(() => {
    if (demo) return DEMO_WATER;
    const latestByLocation = new Map<string, WaterReport>();
    waterReports.forEach((report) => {
      const key = `${report.district || ""}|${report.location || ""}`;
      if (!latestByLocation.has(key)) latestByLocation.set(key, report);
    });
    return Array.from(latestByLocation.values()).slice(0, 5);
  }, [demo, waterReports]);

  const districtSummary = useMemo(() => {
    const districtCounts = new Map<string, number>();
    hotspots.forEach((item) => districtCounts.set(item.district, (districtCounts.get(item.district) || 0) + item.count));
    return Array.from(districtCounts, ([district, cases]) => ({ district, cases })).sort((a, b) => b.cases - a.cases).slice(0, 5);
  }, [hotspots]);

  const actionsByRole: Record<string, { label: string; path: string; icon: React.ReactNode }[]> = {
    admin: [
      { label: "Open live ML lab", path: "/ml-demo", icon: <RobotOutlined /> },
      { label: "Review active alerts", path: "/alerts", icon: <AlertOutlined /> },
      { label: "Explore disease map", path: "/disease-mapping", icon: <EnvironmentOutlined /> },
      { label: "Manage accounts", path: "/government/manage-accounts", icon: <SafetyCertificateOutlined /> },
      { label: "Build a report", path: "/reports", icon: <FileTextOutlined /> },
    ],
    asha_worker: [
      { label: "Report water quality", path: "/ai-prediction", icon: <ExperimentOutlined /> },
      { label: "Report symptoms", path: "/report-symptoms", icon: <HeartOutlined /> },
      { label: "ASHA communication", path: "/asha-communication", icon: <FileTextOutlined /> },
      { label: "View local alerts", path: "/alerts", icon: <AlertOutlined /> },
      { label: "Open disease map", path: "/disease-mapping", icon: <EnvironmentOutlined /> },
    ],
    healthcare_worker: [
      { label: "Review health data", path: "/health", icon: <HeartOutlined /> },
      { label: "Review active alerts", path: "/alerts", icon: <AlertOutlined /> },
      { label: "Explore disease map", path: "/disease-mapping", icon: <EnvironmentOutlined /> },
    ],
    district_health_official: [
      { label: "Review district data", path: "/health", icon: <HeartOutlined /> },
      { label: "Review active alerts", path: "/alerts", icon: <AlertOutlined /> },
      { label: "Explore disease map", path: "/disease-mapping", icon: <EnvironmentOutlined /> },
      { label: "Build a report", path: "/reports", icon: <FileTextOutlined /> },
    ],
    government_body: [
      { label: "Review district data", path: "/health", icon: <HeartOutlined /> },
      { label: "Review active alerts", path: "/alerts", icon: <AlertOutlined /> },
      { label: "Manage accounts", path: "/government/manage-accounts", icon: <SafetyCertificateOutlined /> },
      { label: "Build a report", path: "/reports", icon: <FileTextOutlined /> },
    ],
    volunteer: [
      { label: "Report symptoms", path: "/report-symptoms", icon: <HeartOutlined /> },
      { label: "Review active alerts", path: "/alerts", icon: <AlertOutlined /> },
      { label: "Community", path: "/community", icon: <EnvironmentOutlined /> },
    ],
    community_user: [
      { label: "Submit a self report", path: "/self-report", icon: <HeartOutlined /> },
      { label: "Review active alerts", path: "/alerts", icon: <AlertOutlined /> },
      { label: "Browse education", path: "/education", icon: <FileTextOutlined /> },
    ],
  };
  const actions = actionsByRole[role] || actionsByRole.community_user;
  const isAsha = role === "asha_worker";
  const isAdmin = role === "admin";

  const alertColumns = [
    { title: "Type", dataIndex: "type", key: "type" },
    { title: "Location", dataIndex: "location", key: "location" },
    { title: "Severity", dataIndex: "severity", key: "severity", render: (severity: string) => <Tag color={severity === "High" ? "red" : severity === "Medium" ? "orange" : "blue"}>{severity}</Tag> },
    { title: "Time", dataIndex: "time", key: "time", width: 150, render: (value: string, row: AlertRow) => row.occurredAt ? <Tooltip title={formatAbsolute(row.occurredAt)}><span className="dashboard-alert-time">{formatRelative(row.occurredAt, clock)}</span></Tooltip> : value },
    { title: "Status", dataIndex: "status", key: "status", render: (status: string) => <Tag color={status === "Resolved" ? "green" : status === "Investigating" ? "orange" : "red"}>{status}</Tag> },
  ];

  return (
    <div className="dashboard">
      <div className="dashboard-header dashboard-hero-row">
        <div>
          <Text type="secondary">{roleLabels[role] || "AquaShield"}</Text>
          <Title level={2} style={{ margin: "4px 0" }}>{isAsha ? "ASHA Field Dashboard" : isAdmin ? "AquaShield Health Surveillance Dashboard" : "Health Operations Dashboard"}</Title>
          <Paragraph style={{ margin: 0 }}>{isAsha ? "Field reports, water readings, and community health signals." : "A shared view of health signals, water quality, and response activity."}</Paragraph>
        </div>
        <Space wrap className="dashboard-mode-toggle">
          <Text type="secondary">Data source</Text>
          <Space size={8}>
            <EyeOutlined aria-hidden="true" />
            <Switch
              checked={mode === "live"}
              checkedChildren="Live"
              unCheckedChildren="Demo"
              onChange={(checked) => setMode(checked ? "live" : "demo")}
              aria-label="Switch between demo preview and live database data"
            />
            <DatabaseOutlined aria-hidden="true" />
          </Space>
          <Button icon={<ReloadOutlined />} onClick={() => void refresh()} loading={loading}>Refresh</Button>
        </Space>
      </div>

      {demo ? (
        <Alert showIcon type="info" message="Demo preview · fictional sample data" description="This view restores the exhibition dashboard with sample charts, alerts, hotspots, water sources, and resource figures. It is separate from MongoDB. Switch to Live database to see only saved project records." style={{ marginBottom: 16 }} />
      ) : (
        <Alert showIcon type={error ? "warning" : "success"} message={error ? "Live dashboard data is unavailable" : "Live database view"} description={error || "Charts and operational records below are aggregated from saved ML predictions and water quality reports. Resource inventory is not connected to the database."} action={error ? <Button size="small" onClick={() => void refresh()}>Retry</Button> : null} style={{ marginBottom: 16 }} />
      )}

      {isAsha && !demo && <Alert type="info" showIcon message="Shared district data" description="The current API does not associate report records with a signed-in ASHA account, so live totals are district-wide rather than personal submission counts." style={{ marginBottom: 16 }} />}

      <Row gutter={[16, 16]} className="stats-row">
        <Col xs={24} sm={12} lg={6}><Card><Statistic title={demo ? "Total Cases" : "Model Predictions · 7 days"} value={demo ? metrics.total : loading ? "—" : metrics.total} prefix={<AlertOutlined />} /></Card></Col>
        <Col xs={24} sm={12} lg={6}><Card><Statistic title={demo ? "Active Cases" : "Active Alert Clusters"} value={demo ? metrics.active : loading ? "—" : metrics.active} prefix={<AlertOutlined />} valueStyle={{ color: "#d9485f" }} /></Card></Col>
        <Col xs={24} sm={12} lg={6}><Card><Statistic title={demo ? "Resolved Cases" : "Resolved Predictions · 7 days"} value={demo ? metrics.resolved : loading ? "—" : metrics.resolved} prefix={<CheckCircleOutlined />} /></Card></Col>
        <Col xs={24} sm={12} lg={6}><Card><Statistic title={demo ? "Cases This Week" : "Water Reports · 7 days"} value={demo ? metrics.weekly : loading ? "—" : metrics.weekly} prefix={<ClockCircleOutlined />} /></Card></Col>
      </Row>

      <Row gutter={[16, 16]} className="charts-row">
        <Col xs={24} lg={16}>
          <Card title={demo ? "Weekly Health Trends" : "Weekly Prediction Trends"} className="chart-card">
            {loading && !demo ? <Spin /> : weeklyTrend.some((item) => item.cases > 0) ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={weeklyTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" />
                  <YAxis allowDecimals={false} />
                  <ChartTooltip />
                  <Legend />
                  <Line type="monotone" dataKey="cases" name={demo ? "Cases" : "Predictions"} stroke="#174A78" strokeWidth={2.5} activeDot={{ r: 5 }} />
                  <Line type="monotone" dataKey="recovered" name={demo ? "Recovered" : "Resolved records"} stroke="#36B77A" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="active" name={demo ? "Active" : "Unresolved predictions"} stroke="#4DA3E8" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            ) : <Empty description="No prediction records are available for this period." />}
            <Text type="secondary">{demo ? "Fictional weekly figures for presentation layout." : "Counts are computed from prediction timestamps and resolution status in the last 7 days."}</Text>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title={demo ? "Disease Distribution" : "Predicted Disease Distribution"} className="chart-card">
            {loading && !demo ? <Spin /> : diseaseDistribution.length ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={diseaseDistribution} cx="50%" cy="45%" innerRadius={55} outerRadius={92} paddingAngle={4} dataKey="value" nameKey="name">
                    {diseaseDistribution.map((entry, index) => <Cell key={entry.name} fill={entry.color || DEMO_DISEASES[index % DEMO_DISEASES.length].color} />)}
                  </Pie>
                  <ChartTooltip />
                  <Legend verticalAlign="bottom" />
                </PieChart>
              </ResponsiveContainer>
            ) : <Empty description="No disease predictions are available." />}
            <Text type="secondary">{demo ? "Sample distribution, not a real case count." : "Known model labels use the same disease categories as Demo. Unmatched labels are included under Other labels. This is not a clinical diagnosis."}</Text>
          </Card>
        </Col>
      </Row>

      <Card title={demo ? "Recent Alerts · sample" : "Recent Alerts · live records"} className="dashboard-section-card">
        {loading && !demo ? <Spin /> : <Table<AlertRow> rowKey="key" dataSource={recentAlerts} columns={alertColumns} pagination={false} size="middle" locale={{ emptyText: "No active prediction clusters or elevated water readings found." }} />}
      </Card>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={8}>
          <Card title={demo ? "Hotspots · sample" : "Active Hotspots"} className="dashboard-section-card">
            {loading && !demo ? <Spin /> : hotspots.length ? hotspots.slice(0, 5).map((item) => {
              const level = item.count >= 10 ? "Critical" : item.count >= 5 ? "High" : item.count >= 2 ? "Medium" : "Low";
              const percent = Math.min(100, Math.round((item.count / (demo ? 12 : 10)) * 100));
              return <div className="dashboard-hotspot-card" key={`${item.district}-${item.location}-${item.disease}`}>
                <div className="dashboard-hotspot-heading"><Text strong>{item.location}</Text><Tag color={level === "Critical" ? "red" : level === "High" ? "orange" : level === "Medium" ? "blue" : "green"}>{level}</Tag></div>
                <Progress percent={percent} showInfo={false} status={level === "Critical" ? "exception" : "normal"} />
                <Text type="secondary">{item.count} {demo ? "sample cases" : "model predictions"} · {item.disease} · {item.district}</Text>
              </div>;
            }) : <Empty description="No prediction clusters in the live data." />}
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title={demo ? "Water Sources Status · sample" : "Latest Water Source Readings"} className="dashboard-section-card">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
              {groupWaterCategories(waterReports).map((cat) => (
                <Tag key={cat.name} color={cat.name === "Elevated readings" ? "red" : cat.name === "Needs review" ? "orange" : cat.name === "Routine range" ? "green" : "default"}>
                  {cat.name}: {cat.value}
                </Tag>
              ))}
            </div>
            {loading && !demo ? <Spin /> : waterSources.length ? waterSources.map((source, index) => {
              const category = waterReadingCategory(source);
              return <div className="dashboard-water-source" key={`${source.district}-${source.location}-${index}`}>
                <div className="dashboard-hotspot-heading"><Text strong>{source.location || "Unspecified location"}</Text><Tag color={category.color}>{category.label}</Tag></div>
                <Text type="secondary">{source.district} · Turbidity {source.turbidity ?? "—"} · Coliform {source.coliform ?? "—"}</Text>
                <div><Text type="secondary">Last reported: {formatRelative(source.created_at, clock)}</Text>{source.created_at && <Tooltip title={formatAbsolute(source.created_at)}><Text className="dashboard-time-info" type="secondary"> ⓘ</Text></Tooltip>}</div>
              </div>;
            }) : <Empty description="No live water reports in the last 7 days." />}
            <Text type="secondary">Reading categories use the same thresholds in demo and live mode. These are triage cues, not an official water safety determination.</Text>
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title={demo ? "Resource Allocation · sample" : "Resource Allocation"} className="dashboard-section-card">
            {demo ? DEMO_RESOURCES.map((item) => <div className="dashboard-resource-row" key={item.name}><Text>{item.name}</Text><Text strong>{item.value}</Text></div>) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Live staff and supply inventory is not connected to this project database." />
            )}
          </Card>
          <Card title="Role shortcuts" className="dashboard-section-card" style={{ marginTop: 16 }}>
            <Space direction="vertical" style={{ width: "100%" }}>
              {actions.map((action) => <Button key={action.path} block icon={action.icon} onClick={() => navigate(action.path)}>{action.label}</Button>)}
            </Space>
          </Card>
        </Col>
      </Row>

      <Card title={demo ? "Sample District Summary" : "Predictions by District"} style={{ marginTop: 16 }} extra={<Button type="link" onClick={() => navigate("/disease-mapping")}>Open disease map</Button>}>
        {loading && !demo ? <Spin /> : districtSummary.length ? districtSummary.map((row) => (
          <div className="dashboard-district-row" key={row.district}><div><Text strong>{row.district}</Text><br /><Text type="secondary">{row.cases} model predictions</Text></div><Progress type="circle" percent={Math.min(100, Math.round(row.cases / Math.max(metrics.total, 1) * 100))} size={46} format={() => String(row.cases)} /></div>
        )) : <Empty description="No district prediction data is available." />}
      </Card>
    </div>
  );
};

export default Dashboard;
