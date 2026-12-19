import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import "./Alerts.css";

// ----------------------------
// Types
// ----------------------------
type Priority = "critical" | "high" | "medium" | "low";
interface Hotspot {
  location: string;
  district: string;
  disease: string;
  count: number;
  severity: "low" | "medium" | "high";
  samples: any[];
  center?: [number, number] | null;
}

interface Resolution {
  _id: string;
  district: string;
  location: string;
  disease: string;
  resolved_at: string;
  resolved_by_name: string;
  resolved_by_role: string;
  affected_predictions: number;
  note?: string;
}

interface Alert {
  id: string;
  title: string;
  priority: Priority;
  location: string;
  time: string;
  description: string;
  affected: string;
}

// ----------------------------
// Priority Mapping
// ----------------------------
const severityToPriority = {
  high: "critical",
  medium: "high",
  low: "medium",
} as Record<string, Priority>;

// ----------------------------
// Filters
// ----------------------------
const FILTERS = [
  "all",
  "critical",
  "high",
  "medium",
  "low",
] as const;

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

// ----------------------------
// Component
// ----------------------------
const Alerts: React.FC = () => {
  const { user, authHeaders } = useAuth();
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [resolutions, setResolutions] = useState<Resolution[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [loading, setLoading] = useState<boolean>(true);
  const [historyView, setHistoryView] = useState(false);
  const [resolvingKey, setResolvingKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const canResolve = ["admin", "government_body", "district_health_official", "healthcare_worker"].includes(user?.role || "");

  const fetchResolutions = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/hotspot-resolutions?days=3650&limit=200`);
      if (!res.ok) throw new Error("Could not load resolution history");
      const data = await res.json();
      setResolutions(data.resolutions || []);
    } catch (err) {
      console.error("Failed to load resolution history", err);
    }
  };

  // ----------------------------
  // Fetch real hotspots
  // ----------------------------
  useEffect(() => {
    const fetchHotspots = async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `${API_BASE}/api/hotspots?threshold=5`
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Could not load alerts");
        setHotspots(data.hotspots || []);
      } catch (err) {
        console.error("Failed to load hotspots", err);
      } finally {
        setLoading(false);
      }
    };

    fetchHotspots();
    fetchResolutions();
    const interval = setInterval(fetchHotspots, 30000); // auto-refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const resolveAlert = async (hotspot: Hotspot) => {
    const note = window.prompt(`Optional resolution note for ${hotspot.location}, ${hotspot.district}:`, "");
    if (note === null) return;
    const key = `${hotspot.district}|${hotspot.location}|${hotspot.disease}`;
    setResolvingKey(key);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/hotspots/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          district: hotspot.district,
          location: hotspot.location,
          disease: hotspot.disease,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Could not resolve this alert");
      await Promise.all([
        fetch(`${API_BASE}/api/hotspots?threshold=5`).then((r) => r.json()).then((d) => setHotspots(d.hotspots || [])),
        fetchResolutions(),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resolve this alert");
    } finally {
      setResolvingKey(null);
    }
  };

  const unresolveAlert = async (item: Resolution) => {
    const key = `${item.district}|${item.location}|${item.disease}`;
    setResolvingKey(key);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/hotspots/unresolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          district: item.district,
          location: item.location,
          disease: item.disease,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Could not reopen this alert");
      await Promise.all([
        fetch(`${API_BASE}/api/hotspots?threshold=5`).then((r) => r.json()).then((d) => setHotspots(d.hotspots || [])),
        fetchResolutions(),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reopen this alert");
    } finally {
      setResolvingKey(null);
    }
  };

  // ----------------------------
  // Convert hotspots → alerts
  // ----------------------------
  const alerts: Alert[] = useMemo(() => {
    return hotspots.map((h) => {
      const priority = severityToPriority[h.severity] || "medium";

      return {
        id: `${h.district}|${h.location}|${h.disease}`,
        title: `Outbreak Detected: ${h.disease}`,
        priority,
        location: `${h.location}, ${h.district}`,
        time: `${h.count} confirmed cases`,
        description: `Outbreak cluster detected for ${h.disease} at ${h.location}. AI detected ${h.count} cases in the last 7 days.`,
        affected: `${h.count}+ individuals`,
      };
    });
  }, [hotspots]);

  // ----------------------------
  // Alerts filtering
  // ----------------------------
  const filtered = useMemo(() => {
    if (activeFilter === "all") return alerts;
    return alerts.filter(
      (a) => a.priority === activeFilter
    );
  }, [activeFilter, alerts]);

  // ----------------------------
  // Stats section (dynamic)
  // ----------------------------
  const stats = [
    {
      label: "Active Outbreaks",
      value: alerts.length,
      note: "AI detected clusters",
    },
    {
      label: "High Severity",
      value: alerts.filter((a) => a.priority === "critical").length,
      note: "requires attention",
    },
    {
      label: "Moderate Alerts",
      value: alerts.filter((a) => a.priority === "high").length,
      note: "monitoring",
    },
    {
      label: "System Health",
      value: "OK",
      note: "AI operational",
    },
  ];

  // ----------------------------
  // Render
  // ----------------------------
  return (
    <div className="alerts-page">
      <header className="alerts-hero">
        <div className="container hero-inner">
          <div className="brand">AquaShield</div>
          <div className="hero-title-block">
            <h1 className="hero-title">Real-Time Outbreak Alerts</h1>
            <p className="hero-subtitle">
              Powered by AI — Automatically detect hotspots, clusters, and waterborne disease outbreaks.
            </p>
          </div>
        </div>
      </header>

      <main className="container page-body">
        {/* Stats */}
        <section className="alerts-stats-section">
          <div className="alerts-stats-grid">
            {stats.map((s, i) => (
              <div key={i} className="alert-stat-card">
                <div className="stat-number">{s.value}</div>
                <div className="stat-label">{s.label}</div>
                <div className="stat-note">{s.note}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Filters */}
        <section className="filter-section">
          <div className="filter-card">
            <div className="filter-title">Filters</div>
            <div className="filter-group">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  className={`filter-button ${activeFilter === f ? "active" : ""}`}
                  onClick={() => setActiveFilter(f)}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Alerts */}
        <section className="alerts-list-section">
          <div className="alerts-view-toggle">
            <h2 className="section-title">{historyView ? "Resolution History" : "Detected Outbreaks"}</h2>
            <button className="btn-outline" onClick={() => setHistoryView((value) => !value)}>
              {historyView ? "View active alerts" : `View resolution history (${resolutions.length})`}
            </button>
          </div>

          {error && <p className="alerts-error" role="alert">{error}</p>}

          {!historyView && loading && <p>Loading alerts...</p>}

          {!historyView && !loading && filtered.length === 0 && (
            <p>No alerts match the selected filter.</p>
          )}

          {!historyView && <div className="alerts-list">
            {filtered.map((a) => (
              <article
                key={a.id}
                className={`alert-card ${a.priority}`}
              >
                <div className="alert-header">
                  <h3 className="alert-title">{a.title}</h3>

                  <div className={`priority-chip ${a.priority}`}>
                    {a.priority.toUpperCase()}
                  </div>
                </div>

                <p className="alert-description">{a.description}</p>

                <div className="alert-footer">
                  <span><strong>Location:</strong> {a.location}</span>
                  <span><strong>Affected:</strong> {a.affected}</span>
                  <span><strong>Cases:</strong> {a.time}</span>
                </div>
                {canResolve && (
                  <div className="alert-actions">
                    <button
                      className="btn-primary"
                      disabled={resolvingKey === a.id}
                      onClick={() => {
                        const hotspot = hotspots.find((h) => `${h.district}|${h.location}|${h.disease}` === a.id);
                        if (hotspot) void resolveAlert(hotspot);
                      }}
                    >
                      {resolvingKey === a.id ? "Saving…" : "Mark as resolved"}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>}

          {historyView && resolutions.length === 0 && <p>No resolved alerts recorded yet.</p>}
          {historyView && resolutions.length > 0 && <div className="alerts-list">
            {resolutions.map((item) => (
              <article key={item._id} className="alert-card resolved">
                <div className="alert-header">
                  <h3 className="alert-title">Resolved: {item.disease}</h3>
                  <span className="resolution-status">RESOLVED</span>
                </div>
                <p className="alert-description">{item.location}, {item.district}</p>
                <div className="alert-footer">
                  <span><strong>Predictions closed:</strong> {item.affected_predictions}</span>
                  <span><strong>Resolved by:</strong> {item.resolved_by_name} ({item.resolved_by_role.split("_").join(" ")})</span>
                  <span><strong>When:</strong> {new Date(item.resolved_at).toLocaleString()}</span>
                </div>
                {item.note && <p className="resolution-note"><strong>Note:</strong> {item.note}</p>}
                {canResolve && (
                  <button
                    type="button"
                    className="filter-button"
                    disabled={resolvingKey === `${item.district}|${item.location}|${item.disease}`}
                    onClick={() => void unresolveAlert(item)}
                    style={{ alignSelf: "flex-start" }}
                  >
                    {resolvingKey === `${item.district}|${item.location}|${item.disease}` ? "Reopening…" : "Unresolve / Reopen Alert"}
                  </button>
                )}
              </article>
            ))}
          </div>}
        </section>
      </main>
    </div>
  );
};

export default Alerts;
