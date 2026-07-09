// src/api/hotspots.ts

export const getHotspots = async (params: any) => {
  const qs = new URLSearchParams();

  if (params.days) qs.set("days", params.days);
  if (params.threshold) qs.set("threshold", params.threshold);
  if (params.disease) qs.set("disease", params.disease);

  const url = `/api/hotspots?${qs.toString()}`;

  const res = await fetch(url, {
    method: "GET",
    headers: { "Content-Type": "application/json" }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch hotspots: ${res.status}`);
  }

  return res.json();
};
