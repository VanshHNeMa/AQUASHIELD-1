import React, { useEffect, useMemo, useState } from "react";
import "./Alerts.css";

// ----------------------------
// Types
// ----------------------------
type Priority = "critical" | "high" | "medium" | "low";
type Status = "active" | "monitoring" | "resolved";

interface Hotspot {
  location: string;
  district: string;
  disease: string;
  count: number;
  severity: "low" | "medium" | "high";
  samples: any[];
  center?: [number, number] | null;
}

interface Alert {
  id: string;
  title: string;
  priority: Priority;
  location: string;
  time: string;
  description: string;
  affected: string;
  status: Status;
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
  "active",
  "monitoring",
  "resolved",
] as const;

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

// ----------------------------
// Component
// ----------------------------
const Alerts: React.FC = () => {
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [loading, setLoading] = useState<boolean>(true);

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
        setHotspots(data.hotspots || []);
      } catch (err) {
        console.error("Failed to load hotspots", err);
      } finally {
        setLoading(false);
      }
    };

    fetchHotspots();
    const interval = setInterval(fetchHotspots, 30000); // auto-refresh every 30s
    return () => clearInterval(interval);
  }, []);

  // ----------------------------
  // Convert hotspots → alerts
  // ----------------------------
  const alerts: Alert[] = useMemo(() => {
    return hotspots.map((h, index) => {
      const priority = severityToPriority[h.severity] || "medium";

      return {
        id: String(index),
        title: `Outbreak Detected: ${h.disease}`,
        priority,
        location: `${h.location}, ${h.district}`,
        time: `${h.count} confirmed cases`,
        description: `Outbreak cluster detected for ${h.disease} at ${h.location}. AI detected ${h.count} cases in the last 7 days.`,
        affected: `${h.count}+ individuals`,
        status: "active" as Status,
      };
    });
  }, [hotspots]);

  // ----------------------------
  // Alerts filtering
  // ----------------------------
  const filtered = useMemo(() => {
    if (activeFilter === "all") return alerts;
    return alerts.filter(
      (a) =>
        a.priority === activeFilter ||
        a.status === activeFilter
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
          <h2 className="section-title">Detected Outbreaks</h2>

          {loading && <p>Loading alerts...</p>}

          {!loading && filtered.length === 0 && (
            <p>No alerts match the selected filter.</p>
          )}

          <div className="alerts-list">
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
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};

export default Alerts;
