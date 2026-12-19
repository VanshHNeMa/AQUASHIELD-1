export const DISEASE_CATEGORIES = [
  { name: "Diarrhea", color: "#174A78" },
  { name: "Cholera", color: "#4DA3E8" },
  { name: "Gastroenteritis", color: "#69CFC8" },
  { name: "Typhoid", color: "#B9A7F5" },
  { name: "Hepatitis A", color: "#36B77A" },
  { name: "Other labels", color: "#718096" },
];

export function diseaseCategory(label: string): string {
  const normalized = String(label || "").trim().toLowerCase().replace(/[_-]+/g, " ");
  if (normalized.includes("cholera")) return "Cholera";
  if (normalized.includes("diarrh")) return "Diarrhea";
  if (normalized.includes("gastro")) return "Gastroenteritis";
  if (normalized.includes("typhoid") || normalized.includes("enteric fever")) return "Typhoid";
  if (normalized.includes("hepatitis a") || normalized === "hepatitis") return "Hepatitis A";
  return "Other labels";
}

export function groupDiseaseCategories(rows: { name: string; value: number }[]) {
  const counts = new Map(DISEASE_CATEGORIES.map((category) => [category.name, 0]));
  rows.forEach((row) => {
    const category = diseaseCategory(row.name);
    counts.set(category, (counts.get(category) || 0) + Number(row.value || 0));
  });
  return DISEASE_CATEGORIES.map((category) => ({
    ...category,
    value: counts.get(category.name) || 0,
  }));
}

export function waterReadingCategory(report: { coliform?: number; turbidity?: number }) {
  if (report.coliform == null && report.turbidity == null) {
    return { label: "Insufficient readings", color: "default" };
  }
  const coliform = Number(report.coliform || 0);
  const turbidity = Number(report.turbidity || 0);
  if (coliform > 50 || turbidity > 40) return { label: "Elevated readings", color: "red" };
  if (coliform > 20 || turbidity > 20) return { label: "Needs review", color: "orange" };
  return { label: "Routine range", color: "blue" };
}

export function groupWaterCategories(reports: { coliform?: number; turbidity?: number }[]) {
  const counts: Record<string, number> = {
    "Routine range": 0,
    "Needs review": 0,
    "Elevated readings": 0,
    "Insufficient readings": 0,
  };
  reports.forEach((r) => {
    const cat = waterReadingCategory(r).label;
    counts[cat] = (counts[cat] || 0) + 1;
  });
  return [
    { name: "Routine range", value: counts["Routine range"], color: "#36B77A" },
    { name: "Needs review", value: counts["Needs review"], color: "#F4C66A" },
    { name: "Elevated readings", value: counts["Elevated readings"], color: "#F17C85" },
    { name: "Insufficient readings", value: counts["Insufficient readings"], color: "#718096" },
  ];
}
