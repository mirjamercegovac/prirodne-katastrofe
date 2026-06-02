const DATA_PATH = "data/natural_disasters_clean.json";
const MAP_PATH = "data/countries-110m.json";
const ISO_MAP_PATH = "data/iso_numeric_to_a3.json";

if (!window.d3) {
  throw new Error("D3.js nije učitan.");
}

const subgroupLabels = {
  Geophysical: "Geofizičke",
  Hydrological: "Hidrološke",
  Meteorological: "Meteorološke",
  Climatological: "Klimatološke"
};

const disasterLabels = {
  Flood: "Poplave",
  Storm: "Oluje",
  Earthquake: "Potresi",
  Drought: "Suše",
  "Extreme temperature": "Ekstremne temperature",
  Wildfire: "Požari",
  "Volcanic activity": "Vulkanske aktivnosti",
  "Mass movement (wet)": "Klizišta i odroni",
  "Mass movement (dry)": "Suha klizišta i odroni",
  "Glacial lake outburst flood": "Izlijevanje ledenjačkog jezera"
};

const subtypeLabels = {
  "Ash fall": "Pad pepela",
  "Avalanche (dry)": "Suha lavina",
  "Avalanche (wet)": "Mokra lavina",
  "Blizzard/Winter storm": "Mećava / zimska oluja",
  "Coastal flood": "Obalna poplava",
  "Cold wave": "Hladni val",
  Derecho: "Derecho oluja",
  Drought: "Suša",
  "Extra-tropical storm": "Izvantropska oluja",
  "Flash flood": "Bujica",
  "Flood (General)": "Poplava",
  "Forest fire": "Šumski požar",
  "Glacial lake outburst flood": "Izlijevanje ledenjačkog jezera",
  "Ground movement": "Pomicanje tla",
  Hail: "Tuča",
  "Heat wave": "Toplinski val",
  Lahar: "Lahar",
  "Land fire (Brush, Bush, Pasture)": "Požar niskog raslinja",
  "Landslide (dry)": "Suho klizište",
  "Landslide (wet)": "Mokro klizište",
  "Lava flow": "Tok lave",
  "Lightning/Thunderstorms": "Munje i grmljavina",
  Mudslide: "Blatni odron",
  "Pyroclastic flow": "Piroklastični tok",
  "Riverine flood": "Riječna poplava",
  "Rockfall (dry)": "Suhi odron stijena",
  "Rockfall (wet)": "Mokri odron stijena",
  "Sand/Dust storm": "Pješčana/prašinska oluja",
  "Severe weather": "Jako nevrijeme",
  "Severe winter conditions": "Teški zimski uvjeti",
  "Storm (General)": "Oluja",
  "Storm surge": "Olujni uspor",
  "Sudden Subsidence (dry)": "Naglo slijeganje tla",
  "Sudden Subsidence (wet)": "Naglo slijeganje tla",
  Tornado: "Tornado",
  "Tropical cyclone": "Tropski ciklon",
  Tsunami: "Tsunami",
  "Volcanic activity (General)": "Vulkanska aktivnost",
  "Wildfire (General)": "Požar"
};

const disasterColors = {
  Flood: "#1f77b4",
  Storm: "#9467bd",
  Earthquake: "#ff7f0e",
  Drought: "#facc15",
  "Extreme temperature": "#d62728",
  Wildfire: "#2ca02c",
  "Volcanic activity": "#7f7f7f",
  "Mass movement (wet)": "#17becf",
  "Mass movement (dry)": "#8c564b",
  "Glacial lake outburst flood": "#aec7e8"
};

const regionLabels = {
  Africa: "Afrika",
  Americas: "Amerike",
  Asia: "Azija",
  Europe: "Europa",
  Oceania: "Oceanija"
};

const metricLabels = {
  count: "Broj katastrofa",
  affected: "Pogođeni ljudi",
  deaths: "Smrtni slučajevi",
  damage: "Ekonomska šteta"
};

const metricRanges = {
  count: [50, 100, 200, 500, 1000]
};

const noDataColor = "#dcdcdc";
const disasterPalettes = {
  all: ["#FEF3C7", "#FCD34D", "#F59E0B", "#F97316", "#D97706"],
  Flood: ["#a7cdff", "#7dbaff", "#317cf5", "#1848cc", "#213f91"],
  Storm: ["#d1c7fc", "#b2a0fe", "#8755b6", "#7636e4", "#4C1D95"],
  Earthquake: ["#FFEDD5", "#FDBA74", "#FF7F0E", "#EA580C", "#9A3412"],
  Drought: ["#fff587", "#f8da64", "#FACC15", "#EAB308", "#A16207"],
  "Extreme temperature": ["#febbbb", "#ff6868", "#EF4444", "#D62728", "#7F1D1D"],
  Wildfire: ["#8bf4b0", "#55da86", "#2CA02C", "#15803D", "#14532D"],
  "Volcanic activity": ["#c8c8c8", "#a8abb0", "#8e949e", "#777777", "#374151"]
};
const numberFormat = new Intl.NumberFormat("hr-HR");

let disasters = [];
let world = null;
let isoNumericToAlpha3 = {};
let selectedIso = null;
let animationTimer = null;
let lastZoomIso = null;
let currentMapTransform = d3.zoomIdentity;

const state = {
  disasterType: "all",
  region: "all",
  yearFrom: 1970,
  yearTo: 2025,
  currentYear: 1970,
  animateByYear: false,
  trendMetric: "count"
};

const elements = {
  menuToggle: document.getElementById("menuToggle"),
  sidebarOverlay: document.getElementById("sidebarOverlay"),
  disasterTypeList: document.getElementById("disasterTypeList"),
  region: document.getElementById("region"),
  countrySearch: document.getElementById("countrySearch"),
  countrySuggestions: document.getElementById("countrySuggestions"),
  country: document.getElementById("country"),
  yearFrom: document.getElementById("yearFrom"),
  yearTo: document.getElementById("yearTo"),
  yearSlider: document.getElementById("yearSlider"),
  currentYearLabel: document.getElementById("currentYearLabel"),
  timelineStart: document.getElementById("timelineStart"),
  timelineEnd: document.getElementById("timelineEnd"),
  playYears: document.getElementById("playYears"),
  resetFilters: document.getElementById("resetFilters"),
  map: d3.select("#worldMap"),
  mapMessage: document.getElementById("mapMessage"),
  tooltip: d3.select("#tooltip"),
  legend: document.getElementById("legend"),
  trendMetricButtons: document.getElementById("trendMetricButtons"),
  noChartsMessage: document.getElementById("noChartsMessage"),
  timeChartPanel: document.getElementById("timeChartPanel"),
  primaryChartPanel: document.getElementById("primaryChartPanel"),
  secondaryChartPanel: document.getElementById("secondaryChartPanel"),
  tertiaryChartPanel: document.getElementById("tertiaryChartPanel"),
  chartPanels: [
    document.getElementById("timeChartPanel"),
    document.getElementById("primaryChartPanel"),
    document.getElementById("secondaryChartPanel"),
    document.getElementById("tertiaryChartPanel")
  ],
  timeChart: d3.select("#timeChart"),
  primaryChart: d3.select("#primaryChart"),
  secondaryChart: d3.select("#secondaryChart"),
  tertiaryChart: d3.select("#tertiaryChart")
};

init();

async function init() {
  try {
    disasters = await d3.json(DATA_PATH);
    disasters.forEach(normalizeRecord);
  } catch (error) {
    showMapMessage("Nije moguće učitati data/natural_disasters_clean.json. Provjeri nalazi li se datoteka u data mapi.");
    console.error(error);
    return;
  }

  try {
    isoNumericToAlpha3 = await d3.json(ISO_MAP_PATH);
  } catch (error) {
    isoNumericToAlpha3 = {};
    console.warn(error);
  }

  try {
    const mapData = await d3.json(MAP_PATH);
    world = normalizeMapData(mapData);
  } catch (error) {
    world = null;
    console.warn(error);
  }

  bindEvents();
  populateCountryFilter();
  update();
}

