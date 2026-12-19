import React, { useState } from 'react';
import { Alert, Button, Card, Col, Form, Input, InputNumber, Progress, Row, Select, Space, Statistic, Table, Tag, Typography, message } from 'antd';
import { AlertOutlined, ArrowRightOutlined, DatabaseOutlined, EnvironmentOutlined, PlayCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import './LiveMLLab.css';

const { Title, Text, Paragraph } = Typography;
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000';

type PredictionRow = {
  time: string;
  disease: string;
  location: string;
  district: string;
  category: string;
};

type QueryCategory = "Cluster builder" | "Routine baseline" | "Turbidity variation" | "Coliform variation" | "Measurement variation" | "Symptom variation";
const QUERY_CATEGORIES: QueryCategory[] = ["Cluster builder", "Routine baseline", "Turbidity variation", "Coliform variation", "Measurement variation", "Symptom variation"];

type DemoSample = {
  id: string;
  scenario: string;
  category: QueryCategory;
  location: string;
  district: string;
  latitude: number;
  longitude: number;
  ph: number;
  turbidity: number;
  tds: number;
  chlorine: number;
  fluoride: number;
  nitrate: number;
  coliform: number;
  temperature: number;
  symptoms: string[];
  purpose: string;
};

const baseline: Omit<DemoSample, 'id' | 'scenario' | 'purpose' | 'category'> = {
  location: 'AquaShield Demo Well', district: 'Cachar', latitude: 24.82, longitude: 92.78,
  ph: 7.1, turbidity: 10, tds: 150, chlorine: 0.5, fluoride: 0.5,
  nitrate: 5, coliform: 2, temperature: 28, symptoms: ['fever', 'diarrhea'],
};

// Fictional input examples. The five identical baseline rows are intentional:
// they make it easy to demonstrate how repeated predictions build a location cluster.
const DEMO_SAMPLES: DemoSample[] = [
  ...Array.from({ length: 5 }, (_, index) => ({
    ...baseline,
    id: `QS-${String(index + 1).padStart(2, '0')}`,
    scenario: `Repeated baseline ${index + 1}/5`,
    category: 'Cluster builder' as const,
    purpose: 'Same fictional site and measurements; useful for demonstrating cluster counts.',
  })),
  { id: 'QS-06', scenario: 'Turbid hand pump', category: 'Turbidity variation', location: 'Demo Hand Pump', district: 'Kamrup Metro', latitude: 26.15, longitude: 91.74, ph: 6.8, turbidity: 48, tds: 410, chlorine: 0.1, fluoride: 0.8, nitrate: 18, coliform: 35, temperature: 29, symptoms: ['diarrhea', 'vomiting'], purpose: 'Higher turbidity and coliform readings.' },
  { id: 'QS-07', scenario: 'Routine tap sample', category: 'Routine baseline', location: 'Demo Tap North', district: 'Kamrup Metro', latitude: 26.17, longitude: 91.76, ph: 7.4, turbidity: 2, tds: 120, chlorine: 0.7, fluoride: 0.4, nitrate: 3, coliform: 0, temperature: 25, symptoms: [], purpose: 'Low readings and no reported symptoms.' },
  { id: 'QS-08', scenario: 'Well after rainfall', category: 'Turbidity variation', location: 'Demo Rainfall Well', district: 'Dibrugarh', latitude: 27.48, longitude: 94.91, ph: 6.4, turbidity: 62, tds: 520, chlorine: 0.1, fluoride: 0.6, nitrate: 22, coliform: 55, temperature: 27, symptoms: ['diarrhea', 'fever'], purpose: 'Rainfall scenario with elevated readings.' },
  { id: 'QS-09', scenario: 'Community tap check', category: 'Symptom variation', location: 'Demo Central Tap', district: 'Dibrugarh', latitude: 27.47, longitude: 94.92, ph: 7.2, turbidity: 8, tds: 190, chlorine: 0.4, fluoride: 0.5, nitrate: 8, coliform: 4, temperature: 26, symptoms: ['headache'], purpose: 'Moderate water readings with one symptom.' },
  { id: 'QS-10', scenario: 'High TDS sample', category: 'Measurement variation', location: 'Demo Market Well', district: 'Jorhat', latitude: 26.75, longitude: 94.20, ph: 7.8, turbidity: 15, tds: 680, chlorine: 0.2, fluoride: 1.1, nitrate: 28, coliform: 12, temperature: 30, symptoms: ['abdominal pain'], purpose: 'Elevated dissolved solids and nitrate.' },
  { id: 'QS-11', scenario: 'Treated water sample', category: 'Routine baseline', location: 'Demo Clinic Tap', district: 'Jorhat', latitude: 26.76, longitude: 94.22, ph: 7.0, turbidity: 3, tds: 160, chlorine: 0.8, fluoride: 0.5, nitrate: 4, coliform: 0, temperature: 24, symptoms: [], purpose: 'Treated water scenario.' },
  { id: 'QS-12', scenario: 'Shallow well sample', category: 'Coliform variation', location: 'Demo Shallow Well', district: 'Sonitpur', latitude: 26.63, longitude: 92.78, ph: 6.6, turbidity: 36, tds: 340, chlorine: 0.15, fluoride: 0.7, nitrate: 16, coliform: 28, temperature: 29, symptoms: ['vomiting', 'dehydration'], purpose: 'Shallow source with several elevated readings.' },
  { id: 'QS-13', scenario: 'Household storage', category: 'Symptom variation', location: 'Demo Storage Tank', district: 'Sonitpur', latitude: 26.62, longitude: 92.80, ph: 7.3, turbidity: 12, tds: 210, chlorine: 0.3, fluoride: 0.6, nitrate: 7, coliform: 9, temperature: 31, symptoms: ['fever'], purpose: 'Household storage check.' },
  { id: 'QS-14', scenario: 'River-side source', category: 'Coliform variation', location: 'Demo River Source', district: 'Cachar', latitude: 24.84, longitude: 92.79, ph: 6.2, turbidity: 72, tds: 590, chlorine: 0, fluoride: 0.9, nitrate: 32, coliform: 84, temperature: 30, symptoms: ['diarrhea', 'vomiting', 'fever'], purpose: 'Untreated surface-water scenario.' },
  { id: 'QS-15', scenario: 'Community borewell', category: 'Measurement variation', location: 'Demo Borewell East', district: 'Cachar', latitude: 24.80, longitude: 92.81, ph: 7.6, turbidity: 6, tds: 260, chlorine: 0.25, fluoride: 1.4, nitrate: 12, coliform: 1, temperature: 27, symptoms: ['headache'], purpose: 'Low coliform with higher fluoride.' },
  { id: 'QS-16', scenario: 'School water point', category: 'Symptom variation', location: 'Demo School Tap', district: 'Kamrup Metro', latitude: 26.14, longitude: 91.72, ph: 7.0, turbidity: 5, tds: 180, chlorine: 0.55, fluoride: 0.45, nitrate: 6, coliform: 2, temperature: 26, symptoms: ['abdominal pain'], purpose: 'Routine school-site screening.' },
  { id: 'QS-17', scenario: 'Post-cleaning sample', category: 'Routine baseline', location: 'Demo Cleaned Well', district: 'Dibrugarh', latitude: 27.46, longitude: 94.90, ph: 7.1, turbidity: 7, tds: 205, chlorine: 0.65, fluoride: 0.55, nitrate: 9, coliform: 3, temperature: 25, symptoms: [], purpose: 'Example sample after source cleaning.' },
  { id: 'QS-18', scenario: 'High coliform reading', category: 'Coliform variation', location: 'Demo South Pump', district: 'Jorhat', latitude: 26.73, longitude: 94.18, ph: 6.9, turbidity: 29, tds: 370, chlorine: 0.05, fluoride: 0.7, nitrate: 19, coliform: 71, temperature: 30, symptoms: ['diarrhea', 'dehydration'], purpose: 'Elevated coliform and low chlorine.' },
  { id: 'QS-19', scenario: 'Household tap follow-up', category: 'Symptom variation', location: 'Demo South Tap', district: 'Sonitpur', latitude: 26.65, longitude: 92.76, ph: 7.5, turbidity: 4, tds: 145, chlorine: 0.6, fluoride: 0.5, nitrate: 5, coliform: 0, temperature: 24, symptoms: ['fever'], purpose: 'Follow-up sample with low readings.' },
  { id: 'QS-20', scenario: 'Mixed symptom report', category: 'Symptom variation', location: 'Demo Lakeside Well', district: 'Cachar', latitude: 24.79, longitude: 92.75, ph: 6.7, turbidity: 42, tds: 455, chlorine: 0.1, fluoride: 0.8, nitrate: 21, coliform: 47, temperature: 29, symptoms: ['diarrhea', 'vomiting', 'abdominal pain', 'fever'], purpose: 'Multiple symptoms with elevated readings.' },
];

const LiveMLLab: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);
  const [latestQueryCategory, setLatestQueryCategory] = useState("Manual input");
  const [rows, setRows] = useState<PredictionRow[]>([]);
  const [matchingHotspotCount, setMatchingHotspotCount] = useState(0);
  const [districtDiseaseCount, setDistrictDiseaseCount] = useState(0);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchTotal, setBatchTotal] = useState(DEMO_SAMPLES.length);
  const [batchRunning, setBatchRunning] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<QueryCategory | 'All scenarios'>('All scenarios');

  const filteredSamples = selectedCategory === 'All scenarios'
    ? DEMO_SAMPLES
    : DEMO_SAMPLES.filter((sample) => sample.category === selectedCategory);

  const refreshAnalysis = async (location: string, district: string, disease: string) => {
    setAnalysisLoading(true);
    try {
      const qs = new URLSearchParams({ days: '7', threshold: '1', limit: '100' });
      const [hotspotRes, districtRes] = await Promise.all([
        fetch(`${API_BASE}/api/hotspots?${qs.toString()}`),
        fetch(`${API_BASE}/api/district-disease-stats?district=${encodeURIComponent(district)}`),
      ]);
      if (!hotspotRes.ok || !districtRes.ok) throw new Error('Could not load live prediction summaries');

      const hotspotData = await hotspotRes.json();
      const districtData = await districtRes.json();
      const matchingGroup = (hotspotData.hotspots || []).find((item: any) =>
        String(item.location || '').trim().toLowerCase() === location.trim().toLowerCase() &&
        String(item.district || '').trim().toLowerCase() === district.trim().toLowerCase() &&
        String(item.disease || '').trim().toLowerCase() === disease.trim().toLowerCase()
      );
      const diseaseGroup = (districtData.diseases || []).find((item: any) =>
        String(item.name || '').trim().toLowerCase() === disease.trim().toLowerCase()
      );
      setMatchingHotspotCount(Number(matchingGroup?.count || 0));
      setDistrictDiseaseCount(Number(diseaseGroup?.count || 0));
    } catch (error) {
      console.error('Live prediction summary refresh failed:', error);
      message.warning('Prediction saved, but the live summary could not be refreshed.');
    } finally {
      setAnalysisLoading(false);
    }
  };

  const submitPrediction = async (values: any, category = 'Manual input') => {
    setSubmitting(true);
    try {
      const payload = {
        location: values.location,
        district: values.district,
        latitude: values.latitude,
        longitude: values.longitude,
        ph: values.ph,
        turbidity: values.turbidity,
        tds: values.tds,
        chlorine: values.chlorine,
        fluoride: values.fluoride,
        nitrate: values.nitrate,
        coliform: values.coliform,
        temperature: values.temperature,
        symptoms: values.symptoms || [],
      };

      const res = await fetch(`${API_BASE}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await res.text());

      const data = await res.json();
      const result = data.prediction;
      setPrediction(result);
      setLatestQueryCategory(category);
      setRows((previous) => [{
        time: new Date(result.predicted_at).toLocaleTimeString(),
        disease: result.predicted_disease,
        location: values.location,
        district: values.district,
        category,
      }, ...previous]);
      message.success(`Live model prediction saved: ${result.predicted_disease}`);
      await refreshAnalysis(values.location, values.district, result.predicted_disease);
    } catch (error: any) {
      console.error('Prediction request failed:', error);
      message.error(error.message || 'Could not reach the prediction API');
    } finally {
      setSubmitting(false);
    }
  };

  const sampleToPayload = (sample: DemoSample) => ({
    location: sample.location, district: sample.district,
    latitude: sample.latitude, longitude: sample.longitude,
    ph: sample.ph, turbidity: sample.turbidity, tds: sample.tds,
    chlorine: sample.chlorine, fluoride: sample.fluoride,
    nitrate: sample.nitrate, coliform: sample.coliform,
    temperature: sample.temperature, symptoms: sample.symptoms,
  });

  const runSample = async (sample: DemoSample) => {
    form.setFieldsValue(sampleToPayload(sample));
    await submitPrediction(sampleToPayload(sample), sample.category);
  };

  const runSampleBatch = async (samples: DemoSample[]) => {
    if (samples.length === 0 || batchRunning) return;
    setBatchRunning(true);
    setSubmitting(true);
    setBatchProgress(0);
    setBatchTotal(samples.length);
    let latest: any = null;
    let latestSample: DemoSample | null = null;
    let completed = 0;
    try {
      for (let index = 0; index < samples.length; index += 1) {
        const sample = samples[index];
        const response = await fetch(`${API_BASE}/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sampleToPayload(sample)),
        });
        if (!response.ok) throw new Error(`Sample ${sample.id} failed: ${await response.text()}`);
        const data = await response.json();
        const predictionForRow = data.prediction;
        latest = predictionForRow;
        latestSample = sample;
        const sampleForRow = sample;
        setPrediction(predictionForRow);
        setLatestQueryCategory(sampleForRow.category);
        setRows((previous) => [{ time: new Date(predictionForRow.predicted_at).toLocaleTimeString(), disease: predictionForRow.predicted_disease, location: sampleForRow.location, district: sampleForRow.district, category: sampleForRow.category }, ...previous]);
        completed = index + 1;
        setBatchProgress(completed);
      }
      message.success(`All ${samples.length} synthetic predictions were saved to the connected backend.`);
      if (latest && latestSample) await refreshAnalysis(latestSample.location, latestSample.district, latest.predicted_disease);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'The batch stopped because a prediction request failed.';
      message.error(`${detail} ${completed} completed rows remain saved.`);
    } finally {
      setBatchRunning(false);
      setSubmitting(false);
    }
  };

  const runAllSamples = () => runSampleBatch(DEMO_SAMPLES);
  const runSelectedCategory = () => runSampleBatch(filteredSamples);

  const latestInput = prediction?.feature_vector;
  const currentLocation = latestInput?.location || 'Cachar Demo Site';
  const currentDistrict = latestInput?.district || 'Cachar';
  const currentDisease = prediction?.predicted_disease || '';

  return (
    <div className="live-ml-lab">
      <div className="live-ml-header">
        <Title level={2}>Live ML Lab</Title>
        <Paragraph>
          Submit one test case at a time. Each submission calls the running CatBoost model and saves a prediction in MongoDB Atlas. Enter latitude and longitude to put the hotspot at the exact test point on the map.
        </Paragraph>
      </div>

      <Alert
        type="warning"
        showIcon
        message="Use fictional test data only"
        description="Every click on Run Prediction creates a real record in your Atlas prediction_reports collection. These demo submissions are not actual disease cases."
      />

      <Card className="ml-pipeline-card" style={{ marginTop: 16 }}>
        <div className="ml-pipeline-heading"><div><Text strong>What happens when you run a case</Text><Text type="secondary">Every case below uses the live backend. No prediction labels are mocked in this page.</Text></div><Tag color="green">LIVE PIPELINE</Tag></div>
        <div className="ml-pipeline-steps">
          <div><span>01</span><strong>Submit water + symptoms</strong><small>Location, coordinates, measurements, symptoms</small></div>
          <ArrowRightOutlined className="ml-pipeline-arrow" />
          <div><span>02</span><strong>CatBoost inference</strong><small>Backend model generates a disease label</small></div>
          <ArrowRightOutlined className="ml-pipeline-arrow" />
          <div><span>03</span><strong>Save prediction</strong><small>Raw input and prediction go to MongoDB</small></div>
          <ArrowRightOutlined className="ml-pipeline-arrow" />
          <div><span>04</span><strong>Refresh operations views</strong><small>Hotspots feed alerts and map summaries</small></div>
        </div>
      </Card>

      <Card
        title={<Space><DatabaseOutlined />20 synthetic test queries</Space>}
        style={{ marginTop: 16 }}
      >
        <Alert type="info" showIcon message="Categories describe the input scenario, not the model’s answer" description="The model chooses every predicted disease label. Filter these 20 fictional queries by the water or symptom change being tested, then compare the model outputs. The first five are identical repeat submissions to build a same-site cluster; they are not five separate patients." />
        <div className="ml-sample-toolbar">
          <Select
            value={selectedCategory}
            onChange={setSelectedCategory}
            style={{ minWidth: 230 }}
            options={[{ value: 'All scenarios', label: `All scenarios (${DEMO_SAMPLES.length})` }, ...QUERY_CATEGORIES.map((category) => ({ value: category, label: `${category} (${DEMO_SAMPLES.filter((sample) => sample.category === category).length})` }))]}
            aria-label="Filter sample queries by input category"
          />
          <Space wrap>
            {selectedCategory !== 'All scenarios' && <Button icon={<PlayCircleOutlined />} onClick={() => void runSelectedCategory()} loading={batchRunning} disabled={submitting}>{batchRunning ? `Saving ${batchProgress}/${batchTotal}` : `Run ${filteredSamples.length} in category`}</Button>}
            <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => void runAllSamples()} loading={batchRunning} disabled={submitting}>{batchRunning ? `Saving ${batchProgress}/${batchTotal}` : `Run all ${DEMO_SAMPLES.length}`}</Button>
          </Space>
        </div>
        <Space wrap className="ml-category-legend">
          {QUERY_CATEGORIES.map((category) => <Tag key={category} color={category === 'Cluster builder' ? 'blue' : 'default'}>{category}: {DEMO_SAMPLES.filter((sample) => sample.category === category).length}</Tag>)}
        </Space>
        {batchRunning && <Progress percent={Math.round(batchProgress / Math.max(batchTotal, 1) * 100)} status="active" style={{ marginTop: 12 }} />}
        <Table<DemoSample>
          style={{ marginTop: 12 }}
          size="small"
          rowKey="id"
          pagination={{ pageSize: 10 }}
          dataSource={filteredSamples}
          columns={[
            { title: "Query", dataIndex: "id", key: "id", width: 90 },
            { title: "Input category", dataIndex: "category", key: "category", width: 170, render: (category: QueryCategory) => <Tag color={category === 'Cluster builder' ? 'blue' : 'default'}>{category}</Tag> },
            { title: "Scenario", dataIndex: "scenario", key: "scenario", width: 190 },
            { title: "Test location", key: "site", render: (_, item) => `${item.location}, ${item.district}` },
            { title: "Input profile", key: "profile", render: (_, item) => `pH ${item.ph} · turbidity ${item.turbidity} · coliform ${item.coliform} · ${item.symptoms.length} symptoms` },
            { title: "Purpose", dataIndex: "purpose", key: "purpose" },
            { title: "Action", key: "action", render: (_, item) => <Button size="small" onClick={() => void runSample(item)} disabled={submitting}>Load & run</Button> },
          ]}
        />
      </Card>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={14}>
          <Card title="Model input">
            <Form
              form={form}
              layout="vertical"
              initialValues={{
                location: 'Cachar Demo Site', district: 'Cachar',
                latitude: 24.82, longitude: 92.78,
                ph: 7.1, turbidity: 10, tds: 150, chlorine: 0.5,
                fluoride: 0.5, nitrate: 5, coliform: 2, temperature: 28,
                symptoms: ['fever', 'diarrhea'],
              }}
              onFinish={submitPrediction}
            >
              <Row gutter={12}>
                <Col xs={24} md={12}>
                  <Form.Item name="location" label="Location (reuse it to build a test alert)" rules={[{ required: true }]}>
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item name="district" label="District" rules={[{ required: true }]}>
                    <Select options={['Kamrup Metro', 'Dibrugarh', 'Cachar', 'Jorhat', 'Sonitpur'].map((value) => ({ value, label: value }))} />
                  </Form.Item>
                </Col>
                <Col xs={12} md={6}>
                  <Form.Item name="latitude" label="Map latitude" rules={[{ required: true }]}>
                    <InputNumber min={21.5} max={29.5} step={0.0001} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col xs={12} md={6}>
                  <Form.Item name="longitude" label="Map longitude" rules={[{ required: true }]}>
                    <InputNumber min={88} max={98} step={0.0001} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                {[
                  ['ph', 'pH'], ['turbidity', 'Turbidity'], ['tds', 'TDS'],
                  ['chlorine', 'Chlorine'], ['fluoride', 'Fluoride'],
                  ['nitrate', 'Nitrate'], ['coliform', 'Coliform'], ['temperature', 'Temperature'],
                ].map(([name, label]) => (
                  <Col xs={12} md={6} key={String(name)}>
                    <Form.Item name={String(name)} label={String(label)} rules={[{ required: true }]}>
                      <InputNumber style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                ))}
                <Col span={24}>
                  <Form.Item name="symptoms" label="Symptoms">
                    <Select mode="multiple" options={[
                      { value: 'diarrhea', label: 'Diarrhea' },
                      { value: 'vomiting', label: 'Vomiting' },
                      { value: 'fever', label: 'Fever' },
                      { value: 'abdominal pain', label: 'Abdominal pain' },
                      { value: 'dehydration', label: 'Dehydration' },
                      { value: 'headache', label: 'Headache' },
                    ]} />
                  </Form.Item>
                </Col>
              </Row>
              <Button type="primary" htmlType="submit" icon={<PlayCircleOutlined />} loading={submitting}>
                Run one live prediction
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} xl={10}>
          <Card title="How many submissions do I need?" className="ml-threshold-card">
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <div><Tag color="blue">1</Tag><Text>One POST /predict = one saved prediction.</Text></div>
              <div><Tag color="orange">5 matching</Tag><Text>Hotspot/alert group: same location + district + predicted disease within 7 days.</Text></div>
              <div><Tag color="red">20 matching</Tag><Text>District outbreak flag: same district + predicted disease within 7 days.</Text></div>
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                Reuse the same location and inputs for each manual submission. The prediction is deterministic for identical inputs, so it should build the same disease group. Repeated submissions are synthetic test records, not separate patients.
              </Paragraph>
            </Space>
          </Card>

          <Card title="Live analysis for latest prediction" style={{ marginTop: 16 }}>
            {prediction ? (
              <>
                <Tag color={latestQueryCategory === 'Cluster builder' ? 'blue' : 'default'}>{latestQueryCategory} input</Tag>
                <Title level={3}>{prediction.predicted_disease}</Title>
                <Text type="secondary">{currentLocation}, {currentDistrict}</Text>
                <Row gutter={12} style={{ marginTop: 16 }}>
                  <Col span={12}><Statistic title="Matching hotspot predictions" value={matchingHotspotCount} suffix="/ 5 for alert" /></Col>
                  <Col span={12}><Statistic title="District disease predictions" value={districtDiseaseCount} suffix="/ 20 for outbreak flag" /></Col>
                </Row>
                <Button icon={<ReloadOutlined />} onClick={() => refreshAnalysis(currentLocation, currentDistrict, currentDisease)} loading={analysisLoading} style={{ marginTop: 16 }}>
                  Refresh live counts
                </Button>
                <Space wrap style={{ marginTop: 16 }}>
                  <Button icon={<AlertOutlined />} onClick={() => navigate('/alerts')}>Open alerts</Button>
                  <Button icon={<EnvironmentOutlined />} onClick={() => navigate('/disease-mapping')}>Open disease map</Button>
                  <Button icon={<DatabaseOutlined />} onClick={() => navigate('/water-quality')}>View water records</Button>
                </Space>
                <details className="ml-features-details">
                  <summary>Show features sent to the model</summary>
                  <pre>{JSON.stringify(latestInput, null, 2)}</pre>
                </details>
              </>
            ) : <Text type="secondary">Run a prediction to see its output and live aggregate counts.</Text>}
          </Card>
        </Col>
      </Row>

      <Card title={`Predictions submitted in this browser session (${rows.length})`} style={{ marginTop: 16 }}>
        {rows.length ? (
          <div className="ml-prediction-history">
            {rows.map((row, index) => (
              <div className="ml-history-row" key={`${row.time}-${index}`}>
                <span><Tag color={row.category === 'Cluster builder' ? 'blue' : 'default'}>{row.category}</Tag><Text strong>{row.disease}</Text></span>
                <Text>{row.location}, {row.district}</Text>
                <Text type="secondary">{row.time}</Text>
              </div>
            ))}
          </div>
        ) : <Text type="secondary">No predictions submitted from this page yet.</Text>}
      </Card>
    </div>
  );
};

export default LiveMLLab;
