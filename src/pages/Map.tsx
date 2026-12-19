import React, { useState, useEffect, useCallback } from 'react';
import { Card, Row, Col, Select, Button, Space, Modal, Slider, Switch, Statistic, Tooltip, Divider, Tag, Typography } from 'antd';
import { 
  PlayCircleOutlined,
  PauseOutlined,
  GlobalOutlined,
  CloudOutlined,
  ThunderboltOutlined,
  CompassOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../components/ThemeProvider';
import 'leaflet/dist/leaflet.css';
import './Map.css';

// Fix Leaflet default markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const { Option } = Select;
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000';
const DEFAULT_MAP_CENTER: [number, number] = [25.5788, 91.8933];

// Custom marker icons for different location types and statuses
const createCustomIcon = (type: string, status: string): L.DivIcon => {
  const getColor = (status: string): string => {
    switch (status) {
      case 'safe': return '#52c41a';
      case 'warning': return '#faad14';
      case 'danger': return '#ff7a45';
      case 'critical': return '#ff4d4f';
      default: return '#666';
    }
  };

  const getSymbol = (type: string): string => {
    switch (type) {
      case 'water_source': return '💧';
      case 'health_facility': return '🏥';
      case 'outbreak': return '⚠️';
      case 'safe_zone': return '✅';
      case 'monitoring_station': return '📊';
      case 'treatment_plant': return '🏭';
      default: return '📍';
    }
  };

  const color = getColor(status);
  const symbol = getSymbol(type);
  
  return L.divIcon({
    html: `<div style="
      background-color: ${color};
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 3px solid white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    ">${symbol}</div>`,
    className: 'custom-marker',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
};

// Component to update map view
const MapController: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  
  useEffect(() => {
    map.setView(center, zoom);
  }, [map, center, zoom]);
  
  return null;
};

interface MapLocation {
  id: string;
  name: string;
  coordinates: [number, number];
  type: 'water_source' | 'health_facility' | 'outbreak' | 'safe_zone' | 'monitoring_station' | 'treatment_plant';
  status: 'safe' | 'warning' | 'danger' | 'critical';
  source?: 'live' | 'demo';
  details: {
    description: string;
    lastUpdated: string;
    cases?: number;
    waterQuality?: string;
    phLevel?: number;
    turbidity?: number;
    contamination?: string[];
    population?: number;
    weatherCondition?: string;
    temperature?: number;
    humidity?: number;
    audioGuide?: string;
    category?: string;
    district?: string;
    diseaseCounts?: Record<string, number>;
  };
}

interface HotspotApiRecord {
  location?: string;
  district?: string;
  disease?: string;
  count?: number;
  severity?: 'high' | 'medium' | 'low';
  center?: [number, number] | null;
  samples?: Array<{ predicted_at?: string }>;
}

interface HotspotGroup {
  name: string;
  district: string;
  coordinates: [number, number];
  status: MapLocation['status'];
  cases: number;
  diseaseCounts: Record<string, number>;
  lastUpdated: string;
}

const hotspotStatusRank: Record<MapLocation['status'], number> = {
  safe: 0,
  warning: 1,
  danger: 2,
  critical: 3,
};

function mapHotspotsToLocations(records: HotspotApiRecord[]): MapLocation[] {
  const groups = new globalThis.Map<string, HotspotGroup>();
  const statusForSeverity: Record<string, MapLocation['status']> = {
    high: 'critical',
    medium: 'danger',
    low: 'warning',
  };

  records.forEach((record) => {
    const lat = Number(record.center?.[0]);
    const lng = Number(record.center?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const name = record.location || record.district || 'Unknown location';
    const district = record.district || '';
    const key = `${name.toLowerCase()}|${district.toLowerCase()}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
    const severity: MapLocation['status'] = statusForSeverity[record.severity || 'low'] || 'warning';
    const disease = record.disease || 'Unspecified disease';
    const count = Math.max(0, Number(record.count) || 0);
    const latestSample = (record.samples || [])
      .map((sample) => sample.predicted_at || '')
      .filter(Boolean)
      .sort()
      .pop();
    const previous = groups.get(key);

    if (previous) {
      previous.cases += count;
      previous.diseaseCounts[disease] = (previous.diseaseCounts[disease] || 0) + count;
      if (hotspotStatusRank[severity] > hotspotStatusRank[previous.status]) {
        previous.status = severity;
      }
      if (latestSample && latestSample > previous.lastUpdated) previous.lastUpdated = latestSample;
      return;
    }

    groups.set(key, {
      name,
      district,
      coordinates: [lat, lng],
      status: severity,
      cases: count,
      diseaseCounts: { [disease]: count },
      lastUpdated: latestSample || '',
    });
  });

  return Array.from(groups.entries()).map(([key, group]) => {
    const diseaseSummary = Object.entries(group.diseaseCounts)
      .map(([disease, count]) => `${disease}: ${count}`)
      .join(', ');
    return {
      id: `live-${key}`,
      name: group.name,
      coordinates: group.coordinates,
      type: 'outbreak',
      status: group.status,
      source: 'live',
      details: {
        description: `${group.cases} active prediction${group.cases === 1 ? '' : 's'}${diseaseSummary ? ` — ${diseaseSummary}` : ''}`,
        lastUpdated: group.lastUpdated || new Date().toISOString(),
        cases: group.cases,
        category: 'Live predictions',
        district: group.district,
        diseaseCounts: group.diseaseCounts,
      },
    };
  });
}

interface WeatherData {
  temperature: number;
  humidity: number;
  condition: string;
  windSpeed: number;
  description: string;
}

// Comprehensive data for Northeast India water monitoring and health surveillance
const mockLocations: MapLocation[] = [
  // Assam Locations
  {
    id: '1',
    name: 'Guwahati Water Treatment Plant',
    coordinates: [26.1445, 91.7362],
    type: 'treatment_plant',
    status: 'safe',
    details: {
      description: 'Primary water treatment facility serving Guwahati metropolitan area with advanced filtration systems',
      lastUpdated: '2024-01-15T10:30:00Z',
      waterQuality: 'Excellent',
      phLevel: 7.2,
      turbidity: 0.5,
      contamination: [],
      population: 1200000,
      category: 'Critical Infrastructure'
    }
  },
  {
    id: '2',
    name: 'Brahmaputra River Monitoring Station',
    coordinates: [26.1833, 91.7500],
    type: 'monitoring_station',
    status: 'warning',
    details: {
      description: 'Real-time water quality monitoring station on Brahmaputra River',
      lastUpdated: '2024-01-15T11:45:00Z',
      waterQuality: 'Fair',
      phLevel: 6.8,
      turbidity: 12.5,
      contamination: ['Industrial runoff', 'Agricultural pesticides'],
      category: 'Environmental Monitoring'
    }
  },
  {
    id: '3',
    name: 'Dispur Medical College Hospital',
    coordinates: [26.1433, 91.7898],
    type: 'health_facility',
    status: 'safe',
    details: {
      description: 'State medical college hospital with specialized water-borne disease treatment unit',
      lastUpdated: '2024-01-15T08:15:00Z',
      cases: 5,
      category: 'Healthcare'
    }
  },
  {
    id: '4',
    name: 'Chandmari Village Cholera Outbreak',
    coordinates: [26.1875, 91.7467],
    type: 'outbreak',
    status: 'critical',
    details: {
      description: 'Active cholera outbreak due to contaminated tube well water',
      lastUpdated: '2024-01-14T16:45:00Z',
      cases: 24,
      contamination: ['E. coli', 'Vibrio cholerae'],
      population: 850,
      category: 'Public Health Emergency'
    }
  },
  // Meghalaya Locations
  {
    id: '5',
    name: 'Shillong Water Supply Station',
    coordinates: [25.5788, 91.8933],
    type: 'water_source',
    status: 'safe',
    details: {
      description: 'Natural spring water source serving Shillong city with minimal treatment required',
      lastUpdated: '2024-01-15T09:20:00Z',
      waterQuality: 'Excellent',
      phLevel: 7.5,
      turbidity: 0.3,
      contamination: [],
      population: 400000,
      category: 'Natural Water Source'
    }
  },
  {
    id: '6',
    name: 'East Khasi Hills Health Center',
    coordinates: [25.5623, 91.8808],
    type: 'health_facility',
    status: 'safe',
    details: {
      description: 'District health center with water quality testing laboratory',
      lastUpdated: '2024-01-15T07:30:00Z',
      cases: 2,
      category: 'Healthcare'
    }
  },
  // Manipur Locations
  {
    id: '7',
    name: 'Loktak Lake Monitoring Station',
    coordinates: [24.5595, 93.7996],
    type: 'monitoring_station',
    status: 'warning',
    details: {
      description: 'Crucial freshwater lake monitoring for pollution and biodiversity',
      lastUpdated: '2024-01-15T12:00:00Z',
      waterQuality: 'Fair',
      phLevel: 6.5,
      turbidity: 8.2,
      contamination: ['Phumdis decay', 'Agricultural runoff'],
      category: 'Environmental Conservation'
    }
  },
  {
    id: '8',
    name: 'Imphal Regional Institute of Medical Sciences',
    coordinates: [24.8170, 93.9368],
    type: 'health_facility',
    status: 'safe',
    details: {
      description: 'Premier medical institute with advanced diagnostic facilities',
      lastUpdated: '2024-01-15T14:20:00Z',
      cases: 1,
      category: 'Healthcare'
    }
  },
  // Mizoram Locations
  {
    id: '9',
    name: 'Aizawl Water Treatment Center',
    coordinates: [23.7271, 92.7176],
    type: 'treatment_plant',
    status: 'safe',
    details: {
      description: 'Hill-station water treatment facility with gravity-fed distribution',
      lastUpdated: '2024-01-15T13:15:00Z',
      waterQuality: 'Good',
      phLevel: 7.0,
      turbidity: 2.1,
      contamination: [],
      population: 320000,
      category: 'Municipal Infrastructure'
    }
  },
  // Nagaland Locations
  {
    id: '10',
    name: 'Kohima District Hospital',
    coordinates: [25.6751, 94.1086],
    type: 'health_facility',
    status: 'safe',
    details: {
      description: 'District hospital with emergency response unit for epidemic outbreaks',
      lastUpdated: '2024-01-15T11:00:00Z',
      cases: 0,
      category: 'Healthcare'
    }
  },
  // Tripura Locations
  {
    id: '11',
    name: 'Agartala Safe Water Zone',
    coordinates: [23.8315, 91.2868],
    type: 'safe_zone',
    status: 'safe',
    details: {
      description: 'Designated safe zone with purified water distribution during emergencies',
      lastUpdated: '2024-01-15T10:45:00Z',
      waterQuality: 'Excellent',
      population: 15000,
      category: 'Emergency Response'
    }
  },
  // Arunachal Pradesh Locations
  {
    id: '12',
    name: 'Itanagar Monitoring Station',
    coordinates: [27.0844, 93.6053],
    type: 'monitoring_station',
    status: 'safe',
    details: {
      description: 'High-altitude water quality monitoring for mountain streams',
      lastUpdated: '2024-01-15T15:30:00Z',
      waterQuality: 'Excellent',
      phLevel: 7.8,
      turbidity: 0.2,
      contamination: [],
      category: 'Mountain Water Systems'
    }
  },
  // Sikkim Location
  {
    id: '13',
    name: 'Gangtok Water Quality Lab',
    coordinates: [27.3314, 88.6138],
    type: 'monitoring_station',
    status: 'safe',
    details: {
      description: 'State-of-the-art water testing laboratory for Himalayan water sources',
      lastUpdated: '2024-01-15T16:00:00Z',
      waterQuality: 'Excellent',
      phLevel: 7.6,
      turbidity: 0.1,
      contamination: [],
      category: 'Research & Testing'
    }
  }
];

const Map: React.FC = () => {
  const { currentLanguage } = useLanguage();
  const { isDark } = useTheme();
  const [selectedLocation, setSelectedLocation] = useState<MapLocation | null>(null);
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [isDirectionsModalVisible, setIsDirectionsModalVisible] = useState(false);
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(7);
  const [liveLocations, setLiveLocations] = useState<MapLocation[]>([]);
  const [showSampleLocations, setShowSampleLocations] = useState(false);
  const [loadingLiveData, setLoadingLiveData] = useState(true);
  const [liveDataError, setLiveDataError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const loadLiveLocations = useCallback(async (signal?: AbortSignal) => {
    setLoadingLiveData(true);
    try {
      const response = await fetch(`${API_BASE}/api/hotspots?days=7&threshold=1&limit=100`, { signal });
      if (!response.ok) throw new Error(`Hotspot request failed (${response.status})`);
      const payload = await response.json();
      if (!Array.isArray(payload.hotspots)) throw new Error('The hotspot response has an unexpected format');
      setLiveLocations(mapHotspotsToLocations(payload.hotspots));
      setLiveDataError(null);
      setLastSyncedAt(new Date());
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      console.error('Could not load public map hotspots:', error);
      setLiveDataError('Live predictions are unavailable. Check that the backend and database are running.');
    } finally {
      if (!signal?.aborted) setLoadingLiveData(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadLiveLocations(controller.signal);
    const intervalId = window.setInterval(() => void loadLiveLocations(), 30_000);
    const handleFocus = () => void loadLiveLocations();
    window.addEventListener('focus', handleFocus);
    return () => {
      controller.abort();
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadLiveLocations]);

  useEffect(() => {
    if (showSampleLocations) {
      setWeatherData({
        temperature: 24,
        humidity: 78,
        condition: 'Partly Cloudy',
        windSpeed: 12,
        description: 'Illustrative demo weather, not a live weather feed',
      });
    } else {
      setWeatherData(null);
    }
  }, [showSampleLocations]);

  // Live saved predictions are the default. Sample places appear only when explicitly enabled.
  const locations = showSampleLocations
    ? [...liveLocations, ...mockLocations.map((location) => ({ ...location, source: 'demo' as const }))]
    : liveLocations;

  const filteredLocations = locations.filter(location => {
    const typeMatch = filterType === 'all' || location.type === filterType;
    const statusMatch = filterStatus === 'all' || location.status === filterStatus;
    return typeMatch && statusMatch;
  });

  const mapCenter: [number, number] =
    filteredLocations.find((location) => location.source === 'live')?.coordinates ||
    filteredLocations[0]?.coordinates ||
    DEFAULT_MAP_CENTER;

  // Get status color
  const getStatusColor = useCallback((status: string): string => {
    const colors = {
      safe: '#52c41a',
      warning: '#faad14',
      danger: '#ff7a45',
      critical: '#ff4d4f'
    };
    return colors[status as keyof typeof colors] || '#666';
  }, []);

  // Play audio guide
  const playAudioGuide = useCallback((location: MapLocation) => {
    if (!audioEnabled) return;
    
    setIsAudioPlaying(true);
    const utterance = new SpeechSynthesisUtterance(
      `${location.name}. ${location.details.description}. Current status: ${location.status}.`
    );
    utterance.lang = currentLanguage.code === 'hi' ? 'hi-IN' : 'en-US';
    utterance.onend = () => setIsAudioPlaying(false);
    speechSynthesis.speak(utterance);
  }, [audioEnabled, currentLanguage]);

  // Handle marker click
  const handleMarkerClick = useCallback((location: MapLocation) => {
    setSelectedLocation(location);
    if (audioEnabled) {
      playAudioGuide(location);
    }
  }, [audioEnabled, playAudioGuide]);

  // Calculate route (simplified for Leaflet)
  const calculateRoute = (destination: MapLocation) => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;
        const destLat = destination.coordinates[0];
        const destLng = destination.coordinates[1];
        
        // Calculate simple distance
        const distance = Math.sqrt(
          Math.pow(destLat - userLat, 2) + Math.pow(destLng - userLng, 2)
        ) * 111; // Rough conversion to km
        
        alert(`Approximate distance to ${destination.name}: ${distance.toFixed(1)} km`);
      });
    }
  };

  return (
    <div className={`map-container ${isDark ? 'map-dark' : ''}`} style={{ 
      height: '100vh', 
      background: isDark ? '#001529' : '#F5F7F9' 
    }}>
      {/* Header Controls */}
      <div className="map-header" style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        background: isDark ? 'rgba(0, 21, 41, 0.9)' : 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(10px)',
        padding: '15px 20px',
        borderBottom: `1px solid ${isDark ? '#1f1f1f' : '#DCE4EA'}`
      }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={6} md={4}>
            <h2 style={{ 
              margin: 0, 
              color: isDark ? '#fff' : '#263746',
              fontSize: '18px'
            }}>
              Live Health Map
            </h2>
          </Col>
          
          <Col xs={12} sm={6} md={4}>
            <Select
              value={filterType}
              onChange={setFilterType}
              style={{ width: '100%' }}
              placeholder="Filter by Type"
            >
              <Option value="all">{showSampleLocations ? 'All Types' : 'All Live Hotspots'}</Option>
              {showSampleLocations ? (
                <>
                  <Option value="water_source">Water Source</Option>
                  <Option value="health_facility">Health Facility</Option>
                  <Option value="outbreak">Outbreak</Option>
                  <Option value="safe_zone">Safe Zone</Option>
                  <Option value="monitoring_station">Monitoring Station</Option>
                  <Option value="treatment_plant">Treatment Plant</Option>
                </>
              ) : (
                <Option value="outbreak">Predicted Disease Cluster</Option>
              )}
            </Select>
          </Col>
          
          <Col xs={12} sm={6} md={4}>
            <Select
              value={filterStatus}
              onChange={setFilterStatus}
              style={{ width: '100%' }}
              placeholder="Filter by Status"
            >
              <Option value="all">{showSampleLocations ? 'All Statuses' : 'All Risk Levels'}</Option>
              {showSampleLocations ? (
                <>
                  <Option value="safe">Safe</Option>
                  <Option value="warning">Warning</Option>
                  <Option value="danger">Danger</Option>
                  <Option value="critical">Critical</Option>
                </>
              ) : (
                <>
                  <Option value="warning">Low Risk</Option>
                  <Option value="danger">Medium Risk</Option>
                  <Option value="critical">High Risk</Option>
                </>
              )}
            </Select>
          </Col>
          
          <Col xs={24} sm={6} md={4}>
            <Space>
              <Tooltip title="Zoom Level">
                <Slider
                  min={5}
                  max={15}
                  value={zoomLevel}
                  onChange={setZoomLevel}
                  style={{ width: 100 }}
                />
              </Tooltip>
              <Switch
                checked={audioEnabled}
                onChange={setAudioEnabled}
                checkedChildren={<GlobalOutlined />}
                unCheckedChildren={<GlobalOutlined />}
              />
            </Space>
          </Col>
          
          <Col xs={24} sm={24} md={8}>
            <Space wrap>
              <Button 
                icon={<CompassOutlined />} 
                onClick={() => setIsDirectionsModalVisible(true)}
                disabled={!selectedLocation}
                type="primary"
              >
                Get Directions
              </Button>
              {isAudioPlaying ? (
                <Button icon={<PauseOutlined />} onClick={() => speechSynthesis.cancel()}>
                  Stop Audio
                </Button>
              ) : (
                <Button 
                  icon={<PlayCircleOutlined />} 
                  onClick={() => selectedLocation && playAudioGuide(selectedLocation)}
                  disabled={!selectedLocation}
                >
                  Play Audio
                </Button>
              )}
            </Space>
          </Col>
        </Row>
        <Row gutter={[12, 8]} align="middle" justify="space-between" style={{ marginTop: 10 }}>
          <Col xs={24} md={13}>
            <Space wrap size={[8, 4]}>
              <Tag color={liveDataError ? 'red' : lastSyncedAt ? 'green' : 'blue'}>
                {liveDataError ? 'Backend unavailable' : lastSyncedAt ? 'Live predictions' : 'Connecting'}
              </Tag>
              <Typography.Text type="secondary">
                {lastSyncedAt ? `Synced ${lastSyncedAt.toLocaleTimeString()}` : 'Reading active predictions from the administrator map'}
              </Typography.Text>
              {liveDataError && <Typography.Text type="danger">{liveDataError}</Typography.Text>}
            </Space>
          </Col>
          <Col xs={24} md={11}>
            <Space wrap>
              <Typography.Text>Show demo locations</Typography.Text>
              <Switch
                checked={showSampleLocations}
                onChange={(checked) => {
                  setShowSampleLocations(checked);
                  setFilterType('all');
                  setFilterStatus('all');
                }}
              />
              <Button
                size="small"
                icon={<ReloadOutlined spin={loadingLiveData} />}
                onClick={() => void loadLiveLocations()}
                loading={loadingLiveData}
              >
                Refresh
              </Button>
            </Space>
          </Col>
        </Row>
      </div>

      {/* Weather Widget */}
      {weatherData && (
        <Card
          size="small"
          style={{
            position: 'absolute',
            top: '165px',
            right: '20px',
            zIndex: 1000,
            width: 250,
            background: isDark ? 'rgba(0, 21, 41, 0.9)' : 'rgba(255, 255, 255, 0.95)',
            backdropFilter: 'blur(10px)',
            border: `1px solid ${isDark ? '#1f1f1f' : '#DCE4EA'}`
          }}
          title={
            <Space>
              <CloudOutlined style={{ color: isDark ? '#1890ff' : '#31566F' }} />
              Sample weather (demo)
            </Space>
          }
        >
          <div style={{ color: isDark ? '#fff' : '#263746' }}>
            <p style={{ margin: '5px 0' }}>
              <ThunderboltOutlined /> {weatherData.temperature}°C
            </p>
            <p style={{ margin: '5px 0' }}>
              💧 Humidity: {weatherData.humidity}%
            </p>
            <p style={{ margin: '5px 0' }}>
              🌪️ Wind: {weatherData.windSpeed} km/h
            </p>
            <p style={{ margin: '5px 0', fontSize: '12px' }}>
              {weatherData.description}
            </p>
          </div>
        </Card>
      )}

      {/* Statistics Panel */}
      <Card
        size="small"
        style={{
          position: 'absolute',
          bottom: '20px',
          left: '20px',
          zIndex: 1000,
          width: 300,
          background: isDark ? 'rgba(0, 21, 41, 0.9)' : 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          border: `1px solid ${isDark ? '#1f1f1f' : '#DCE4EA'}`
        }}
        title={showSampleLocations ? 'Map Statistics · includes demo data' : 'Live Prediction Statistics'}
      >
        <Row gutter={[16, 8]}>
          <Col span={12}>
            <Statistic
              title="Map Locations"
              value={filteredLocations.length}
              valueStyle={{ color: isDark ? '#1890ff' : '#31566F', fontSize: '16px' }}
            />
          </Col>
          <Col span={12}>
            <Statistic
              title="High Risk"
              value={filteredLocations.filter(l => l.status === 'critical').length}
              valueStyle={{ color: '#ff4d4f', fontSize: '16px' }}
            />
          </Col>
          <Col span={12}>
            <Statistic
              title="Active Reports"
              value={filteredLocations.reduce((total, location) => total + (location.details.cases || 0), 0)}
              valueStyle={{ color: isDark ? '#52c41a' : '#66849A', fontSize: '16px' }}
            />
          </Col>
          <Col span={12}>
            <Statistic
              title="Live Clusters"
              value={filteredLocations.filter(l => l.source === 'live').length}
              valueStyle={{ color: '#faad14', fontSize: '16px' }}
            />
          </Col>
        </Row>
      </Card>

      {!loadingLiveData && !liveDataError && liveLocations.length === 0 && !showSampleLocations && (
        <Card
          size="small"
          style={{ position: 'absolute', top: 165, left: 20, zIndex: 900, maxWidth: 360 }}
        >
          No active predictions were found in the last 7 days. New predictions saved by the backend will appear here automatically.
        </Card>
      )}

      {/* Leaflet Map */}
      <div style={{ height: '100%', marginTop: '145px' }}>
        <MapContainer
          center={mapCenter}
          zoom={zoomLevel}
          style={{ height: '100%', width: '100%' }}
        >
          <MapController center={mapCenter} zoom={zoomLevel} />
          
          {/* Tile Layer - OpenStreetMap (dark mode styled via CSS on .leaflet-tile-pane) */}
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />

          {/* Markers for all filtered locations */}
          {filteredLocations.map((location) => (
            <Marker
              key={location.id}
              position={[location.coordinates[0], location.coordinates[1]]}
              icon={createCustomIcon(location.type, location.status)}
              eventHandlers={{
                click: () => handleMarkerClick(location)
              }}
            >
              <Popup>
                <div style={{ maxWidth: '250px', padding: '10px' }}>
                  <h3 style={{ margin: '0 0 10px 0', color: isDark ? '#1890ff' : '#31566F' }}>{location.name}</h3>
                  {location.source === 'demo' && <Tag color="default">Demo sample</Tag>}
                  {location.details.district && <p style={{ margin: '5px 0' }}><strong>District:</strong> {location.details.district}</p>}
                  <p style={{ margin: '5px 0' }}>
                    <strong>Type:</strong> {location.type.replace('_', ' ').toUpperCase()}
                  </p>
                  <p style={{ margin: '5px 0' }}>
                    <strong>Status:</strong> 
                    <span style={{ color: getStatusColor(location.status) }}>
                      {location.status.toUpperCase()}
                    </span>
                  </p>
                  <p style={{ margin: '5px 0' }}>{location.details.description}</p>
                  {location.details.waterQuality && (
                    <p style={{ margin: '5px 0' }}>
                      <strong>Water Quality:</strong> {location.details.waterQuality}
                    </p>
                  )}
                  {location.details.cases && (
                    <p style={{ margin: '5px 0' }}>
                      <strong>{location.source === 'live' ? 'Active predictions:' : 'Cases:'}</strong> {location.details.cases}
                    </p>
                  )}
                  {location.details.diseaseCounts && (
                    <p style={{ margin: '5px 0' }}>
                      <strong>Diseases:</strong> {Object.entries(location.details.diseaseCounts).map(([disease, count]) => `${disease} (${count})`).join(', ')}
                    </p>
                  )}
                  {location.details.phLevel && (
                    <p style={{ margin: '5px 0' }}>
                      <strong>pH Level:</strong> {location.details.phLevel}
                    </p>
                  )}
                  <p style={{ margin: '5px 0', fontSize: '12px', color: isDark ? '#666' : '#667784' }}>
                    <strong>Last Updated:</strong> {new Date(location.details.lastUpdated).toLocaleString()}
                  </p>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Directions Modal */}
      <Modal
        title={`Directions to ${selectedLocation?.name}`}
        visible={isDirectionsModalVisible}
        onCancel={() => setIsDirectionsModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setIsDirectionsModalVisible(false)}>
            Close
          </Button>,
          <Button 
            key="navigate" 
            type="primary" 
            onClick={() => selectedLocation && calculateRoute(selectedLocation)}
          >
            Calculate Route
          </Button>
        ]}
      >
        {selectedLocation && (
          <div>
            <p><strong>Destination:</strong> {selectedLocation.name}</p>
            <p><strong>Coordinates:</strong> {selectedLocation.coordinates.join(', ')}</p>
            <Divider />
            <p><strong>Description:</strong> {selectedLocation.details.description}</p>
            {selectedLocation.details.waterQuality && (
              <p><strong>Water Quality:</strong> {selectedLocation.details.waterQuality}</p>
            )}
            {selectedLocation.details.cases && (
              <p><strong>Reported Cases:</strong> {selectedLocation.details.cases}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Map;
