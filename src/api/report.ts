// src/api/report.ts

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

export async function postReport(payload: any) {
  const res = await fetch(`${API_BASE}/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error("Failed to save report: " + text);
  }

  return res.json();
}
