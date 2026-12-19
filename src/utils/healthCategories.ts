export const DISEASE_CATEGORIES = [
  { name: "Cholera", color: "#66849A" },
  { name: "Diarrhea", color: "#31566F" },
  { name: "Typhoid", color: "#667784" },
  { name: "Hepatitis A", color: "#263746" },
  { name: "Other labels", color: "#9AA8B2" },
];

export function diseaseCategory(label: string): string {
  const normalized = String(label || "").trim().toLowerCase().replace(/[_-]+/g, " ");
  if (normalized.includes("cholera")) return "Cholera";
  if (normalized.includes("diarrh")) return "Diarrhea";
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
