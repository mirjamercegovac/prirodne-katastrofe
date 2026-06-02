
function drawMap(rows) {
  if (!world) {
    showMapMessage("Nije moguće učitati kartu svijeta. Provjeri nalazi li se countries-110m.json u data mapi.");
    renderLegend();
    return;
  }

  elements.mapMessage.style.display = "none";

  const mapNode = elements.map.node();
  const width = mapNode.clientWidth;
  const height = mapNode.clientHeight;
  elements.map.selectAll("*").remove();

  const projection = d3.geoMercator()
    .fitSize([width, height], world);

  const path = d3.geoPath(projection);
  const valuesByIso = metricByCountry(rows);
  const rowsByIso = d3.group(rows, d => d.iso);
  const color = colorScale();
  const selectedFeature = selectedIso
    ? world.features.find(feature => countryIso(feature) === selectedIso)
    : null;
  const zoomTransform = selectedFeature
    ? zoomToFeature(selectedFeature, path, width, height)
    : d3.zoomIdentity;
  const shouldAnimateZoom = selectedIso !== lastZoomIso;
  lastZoomIso = selectedIso;

  const countriesLayer = elements.map.append("g")
    .attr("transform", shouldAnimateZoom ? currentMapTransform : zoomTransform);

  countriesLayer.selectAll("path")
    .data(world.features)
    .join("path")
    .attr("class", d => {
      const iso = countryIso(d);
      return `country${selectedIso === iso ? " selected" : ""}`;
    })
    .attr("d", path)
    .attr("fill", d => {
      const value = valuesByIso.get(countryIso(d)) || 0;
      return value > 0 ? color(value) : noDataColor;
    })
    .on("mousemove", (event, d) => {
      const iso = countryIso(d);
      const value = valuesByIso.get(iso) || 0;
      const countryRows = rowsByIso.get(iso) || [];
      elements.tooltip
        .style("display", "block")
        .style("left", `${event.clientX + 12}px`)
        .style("top", `${event.clientY - 20}px`)
        .html(`
          <strong>${countryName(d)}</strong><br>
          Broj događaja: ${numberFormat.format(value)}<br>
          Pogođeni ljudi: ${formatAxisNumber(sumKnown(countryRows, "affected"))}<br>
          Smrtni slučajevi: ${formatAxisNumber(sumKnown(countryRows, "deaths"))}<br>
          Šteta (USD): ${formatDamage(sumKnown(countryRows, "damage"))}
        `);
    })
    .on("mouseout", () => {
      elements.tooltip.style("display", "none");
    })
    .on("click", (event, d) => {
      const clickedIso = countryIso(d);
      if (selectedIso === clickedIso) {
        clearSelectedCountry();
      } else {
        selectedIso = clickedIso;
        elements.country.value = selectedIso;
        elements.countrySearch.value = countryName(d);
      }
      update();
    });

  if (shouldAnimateZoom) {
    countriesLayer
      .transition()
      .duration(850)
      .ease(d3.easeCubicInOut)
      .attr("transform", zoomTransform)
      .on("end", () => {
        currentMapTransform = zoomTransform;
      });
  } else {
    currentMapTransform = zoomTransform;
  }

  renderLegend();
}


function zoomToFeature(feature, path, width, height) {
  const bounds = path.bounds(feature);
  const dx = bounds[1][0] - bounds[0][0];
  const dy = bounds[1][1] - bounds[0][1];
  const x = (bounds[0][0] + bounds[1][0]) / 2;
  const y = (bounds[0][1] + bounds[1][1]) / 2;
  const scale = Math.max(1, Math.min(6, 0.72 / Math.max(dx / width, dy / height)));
  const translate = [width / 2 - scale * x, height / 2 - scale * y];

  return d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale);
}


function metricByCountry(rows) {
  const grouped = d3.rollup(
    rows,
    values => metricValue(values),
    d => d.iso
  );

  return grouped;
}


function metricValue(rows) {
  return rows.length;
}


function colorScale() {
  return d3.scaleThreshold()
    .domain(metricRanges.count)
    .range(mapLegendColors());
}


function renderLegend() {
  const colors = mapLegendColors();
  const items = [
    { label: "1000+", color: colors[5] },
    { label: "500 - 1000", color: colors[4] },
    { label: "200 - 500", color: colors[3] },
    { label: "100 - 200", color: colors[2] },
    { label: "50 - 100", color: colors[1] },
    { label: "1 - 50", color: colors[0] },
    { label: "Nema podataka", color: noDataColor }
  ];

  document.getElementById("legendTitle").textContent = "Broj katastrofa";
  elements.legend.innerHTML = "";

  items.forEach(itemData => {
    const item = document.createElement("span");
    item.className = "legend-item";
    item.innerHTML = `<span class="legend-swatch" style="background:${itemData.color}"></span>${itemData.label}`;
    elements.legend.appendChild(item);
  });
}


function mapLegendColors() {
  const palette = disasterPalettes[state.disasterType] || disasterPalettes.all;

  if (palette.length >= 6) return palette;

  return d3.range(6).map(index => d3.interpolateRgbBasis(palette)(index / 5));
}


function showMapMessage(message) {
  elements.map.selectAll("*").remove();
  elements.mapMessage.style.display = "grid";
  elements.mapMessage.textContent = message;
}


function countryIso(feature) {
  const id = feature.id == null ? "" : String(feature.id).padStart(3, "0");
  return feature.properties?.iso_a3 || isoNumericToAlpha3[id] || feature.id;
}


function countryName(feature) {
  return feature.properties?.name || feature.properties?.name_en || countryIso(feature);
}


function getCountryName(iso) {
  const feature = world?.features?.find(d => countryIso(d) === iso);
  if (feature) return countryName(feature);

  const row = disasters.find(d => d.iso === iso);
  return row?.country || iso;
}


