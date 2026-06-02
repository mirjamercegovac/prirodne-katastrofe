function normalizeMapData(mapData) {
  let geoData = mapData;

  if (mapData?.type === "Topology") {
    if (!window.topojson) {
      throw new Error("TopoJSON biblioteka nije učitana.");
    }

    geoData = topojson.feature(mapData, mapData.objects.countries);
  }

  return removeAntarctica(geoData);
}


function removeAntarctica(geoData) {
  if (!geoData?.features) return geoData;

  return {
    ...geoData,
    features: geoData.features.filter(feature => !isAntarcticaFeature(feature))
  };
}


function isAntarcticaFeature(feature) {
  const id = feature.id == null ? "" : String(feature.id).padStart(3, "0");
  const iso = feature.properties?.iso_a3 || isoNumericToAlpha3[id] || "";
  const name = String(feature.properties?.name || feature.properties?.name_en || "").toLowerCase();

  return id === "010" || iso === "ATA" || name.includes("antarctica") || name.includes("antarktika");
}


function normalizeRecord(d) {
  d.year = Number(d.year);
  d.affected = toNumberOrNull(d.affected);
  d.deaths = toNumberOrNull(d.deaths);
  d.damage = toNumberOrNull(d.damage);
}


function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}


function getFilteredData() {
  const yearFrom = Math.min(state.yearFrom, state.yearTo);
  const yearTo = Math.max(state.yearFrom, state.yearTo);

  return disasters.filter(d => {
    const byType = state.disasterType === "all" || d.disaster_type === state.disasterType;
    const byRegion = state.region === "all" || d.region === state.region;
    const byYear = state.animateByYear
      ? d.year === state.currentYear
      : d.year >= yearFrom && d.year <= yearTo;
    return byType && byRegion && byYear;
  });
}


function getRegionalComparisonData(region) {
  const yearFrom = Math.min(state.yearFrom, state.yearTo);
  const yearTo = Math.max(state.yearFrom, state.yearTo);

  return disasters.filter(d => {
    const byType = state.disasterType === "all" || d.disaster_type === state.disasterType;
    const byRegion = !region || d.region === region;
    const byYear = state.animateByYear
      ? d.year === state.currentYear
      : d.year >= yearFrom && d.year <= yearTo;
    return byType && byRegion && byYear;
  });
}


function getCountryRegion(iso, rows = []) {
  return rows.find(d => d.region)?.region || disasters.find(d => d.iso === iso && d.region)?.region || "";
}


function groupedCount(rows, accessor) {
  return d3.rollups(
    rows,
    values => values.length,
    accessor
  )
    .map(([key, value]) => ({ key: key || "Nepoznato", label: key || "Nepoznato", value }))
    .filter(d => d.value > 0)
    .sort((a, b) => d3.descending(a.value, b.value));
}


function groupedSum(rows, accessor, key) {
  return d3.rollups(
    rows,
    values => sumKnown(values, key),
    accessor
  )
    .map(([groupKey, value]) => ({ key: groupKey || "Nepoznato", label: groupKey || "Nepoznato", value }))
    .filter(d => d.value > 0)
    .sort((a, b) => d3.descending(a.value, b.value));
}


function groupByMetric(rows, accessor, metric) {
  return metric === "count"
    ? groupedCount(rows, accessor)
    : groupedSum(rows, accessor, metric);
}


function sumKnown(rows, key) {
  return d3.sum(rows, d => d[key] == null ? 0 : d[key]);
}


function topValue(rows, accessor, labels) {
  if (!rows.length) return "-";

  const counts = d3.rollups(rows, values => values.length, accessor)
    .sort((a, b) => d3.descending(a[1], b[1]));

  const key = counts[0]?.[0];
  return labels?.[key] || key || "-";
}


function formatShort(value) {
  if (value >= 1000000) return `${trimDecimal(value / 1000000)}M`;
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return String(value);
}


function formatAxisNumber(value) {
  if (value >= 1000000000) return `${trimDecimal(value / 1000000000)}B`;
  if (value >= 1000000) return `${trimDecimal(value / 1000000)}M`;
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return numberFormat.format(value);
}


function formatMetricChartValue(value, metric) {
  if (metric === "damage") return formatDamage(value);
  return formatAxisNumber(value);
}


function formatDamage(value) {
  const number = toNumberOrNull(value);
  if (!number) return "-";
  if (number >= 1000000) return `$${trimDecimal(number / 1000000)}B`;
  if (number >= 1000) return `$${trimDecimal(number / 1000)}M`;
  return `$${numberFormat.format(number)}k`;
}


function trimDecimal(value) {
  return value.toFixed(value >= 10 ? 0 : 1).replace(".", ",");
}


function debounce(callback, delay) {
  let timer = null;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => callback(...args), delay);
  };
}


function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

