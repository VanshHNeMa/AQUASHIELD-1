import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Col, Empty, Row, Select, Space, Statistic, Table, Tag, Typography, message } from "antd";
import { DownloadOutlined, ReloadOutlined } from "@ant-design/icons";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";
const { Title, Paragraph, Text } = Typography;

type Hotspot = { district: string; location: string; disease: string; count: number; severity: string };
type WaterRecord = { _id?: string; location?: string; district?: string; created_at?: string; ph?: number; turbidity?: number; tds?: number; chlorine?: number; fluoride?: number; nitrate?: number; coliform?: number; temperature?: number };

const Reports: React.FC = () => {
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [water, setWater] = useState<WaterRecord[]>([]);
  const [district, setDistrict] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [hotspotResponse, waterResponse] = await Promise.all([
        fetch(`${API_BASE}/api/hotspots?days=30&threshold=1&limit=500`),
        fetch(`${API_BASE}/water_reports?limit=500`),
      ]);
      if (!hotspotResponse.ok || !waterResponse.ok) throw new Error("The backend did not return report data.");
      const [hotspotData, waterData] = await Promise.all([hotspotResponse.json(), waterResponse.json()]);
      setHotspots(hotspotData.hotspots || []);
      setWater(Array.isArray(waterData) ? waterData : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to the report API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const districts = useMemo(() => Array.from(new Set([
    ...hotspots.map((item) => item.district),
    ...water.map((item) => item.district || ""),
  ].filter(Boolean))).sort(), [hotspots, water]);

  const filteredHotspots = useMemo(() => district === "all" ? hotspots : hotspots.filter((item) => item.district === district), [hotspots, district]);
  const filteredWater = useMemo(() => district === "all" ? water : water.filter((item) => item.district === district), [water, district]);
  const predictionCount = filteredHotspots.reduce((sum, item) => sum + Number(item.count || 0), 0);

  const downloadCsv = () => {
    const records = [
      ["record_type", "district", "location", "disease", "prediction_count", "created_at", "ph", "turbidity", "tds", "chlorine", "fluoride", "nitrate", "coliform", "temperature"],
      ...filteredHotspots.map((item) => ["prediction_cluster", item.district, item.location, item.disease, item.count, "", "", "", "", "", "", "", "", ""]),
      ...filteredWater.map((item) => ["water_quality_report", item.district || "", item.location || "", "", "", item.created_at || "", item.ph ?? "", item.turbidity ?? "", item.tds ?? "", item.chlorine ?? "", item.fluoride ?? "", item.nitrate ?? "", item.coliform ?? "", item.temperature ?? ""]),
    ];
    const csv = `\uFEFF${records.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n")}`;
    const file = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `aquashield-report-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    message.success("Report CSV downloaded");
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>Operational reports</Title>
          <Paragraph style={{ margin: 0 }}>Export live model clusters and submitted water quality records from the connected database.</Paragraph>
        </div>
        <Space wrap>
          <Select value={district} onChange={setDistrict} style={{ minWidth: 190 }} options={[{ value: "all", label: "All districts" }, ...districts.map((value) => ({ value, label: value }))]} />
          <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void refresh()}>Refresh</Button>
          <Button type="primary" icon={<DownloadOutlined />} disabled={!filteredHotspots.length && !filteredWater.length} onClick={downloadCsv}>Export CSV</Button>
        </Space>
      </div>
      {error && <Alert type="warning" showIcon message="Report data unavailable" description={error} style={{ marginBottom: 16 }} />}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}><Card><Statistic title="Predictions represented · 30 days" value={predictionCount} /></Card></Col>
        <Col xs={24} sm={8}><Card><Statistic title="Active site/disease clusters" value={filteredHotspots.length} /></Card></Col>
        <Col xs={24} sm={8}><Card><Statistic title="Saved water reports" value={filteredWater.length} /></Card></Col>
      </Row>
      <Alert type="info" showIcon message="Report scope" description="Prediction rows are grouped by district, location, and predicted disease for the last 30 days. Water reports come from the latest records returned by the backend. These are operational summaries, not clinical diagnoses or official surveillance totals." style={{ marginBottom: 16 }} />
      <Card title="Model prediction clusters" style={{ marginBottom: 16 }}>
        {!loading && !filteredHotspots.length ? <Empty description="No model predictions in this report window." /> : <Table<Hotspot>
          rowKey={(record) => `${record.district}-${record.location}-${record.disease}`}
          loading={loading}
          size="small"
          pagination={{ pageSize: 8 }}
          dataSource={filteredHotspots}
          columns={[
            { title: "District", dataIndex: "district", key: "district" },
            { title: "Location", dataIndex: "location", key: "location" },
            { title: "Predicted label", dataIndex: "disease", key: "disease" },
            { title: "Model rows", dataIndex: "count", key: "count" },
            { title: "Cluster status", key: "status", render: (_, row) => <Tag color={row.count >= 5 ? "red" : "blue"}>{row.count >= 5 ? "Alert threshold met" : "Below alert threshold"}</Tag> },
          ]}
        />}</Card>
      <Card title="Water quality records">
        {!loading && !filteredWater.length ? <Empty description="No water quality records were found." /> : <Table<WaterRecord>
          rowKey={(record, index) => record._id || `${record.location}-${record.created_at}-${index}`}
          loading={loading}
          size="small"
          pagination={{ pageSize: 8 }}
          dataSource={filteredWater}
          columns={[
            { title: "Date", dataIndex: "created_at", key: "created_at", render: (value?: string) => value ? new Date(value).toLocaleString() : "—" },
            { title: "District", dataIndex: "district", key: "district" },
            { title: "Location", dataIndex: "location", key: "location" },
            { title: "pH", dataIndex: "ph", key: "ph" },
            { title: "Turbidity", dataIndex: "turbidity", key: "turbidity" },
            { title: "TDS", dataIndex: "tds", key: "tds" },
            { title: "Coliform", dataIndex: "coliform", key: "coliform" },
          ]}
        />}</Card>
      <Text type="secondary">{loading ? "Loading records…" : "Report data loaded from the backend API."}</Text>
    </div>
  );
};

export default Reports;
