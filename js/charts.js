function drawCharts(rows) {
  const globalRowsForComparison = getFilteredData();
  const selectedCountrySparseData = selectedIso && rows.length > 0 && rows.length < 3;
  const selectedCountryNoData = selectedIso && rows.length === 0;

  if (selectedCountrySparseData || selectedCountryNoData) {
    showSparseChartsMessage(rows.length);
    return;
  }

  showAllChartPanels();

  if (selectedIso) {
    const countryNameText = getCountryName(selectedIso);
    const trendMetric = state.trendMetric;
    const yearsWithData = countTrendPoints(rows, trendMetric);
    const countryRegion = getCountryRegion(selectedIso, rows);
    const regionalRowsForComparison = getRegionalComparisonData(countryRegion);
    const regionLabel = regionLabels[countryRegion] || countryRegion || "Regija";
    const trendScopeLabel = state.disasterType === "all" ? countryNameText : `${countryNameText} / ${regionLabel}`;

    if (yearsWithData < 2) {
      updateTrendChartHeader(trendScopeLabel);
      drawEmptyTrendChart("Nema dovoljno podataka za odabranu metriku. Odaberi drugu metriku iznad grafa.");
    } else if (state.disasterType === "all") {
      updateTrendChartHeader(countryNameText);
      drawTimeChart(rows, trendMetric);
    } else {
      updateTrendChartHeader(`${countryNameText} / ${regionLabel}`);
      drawComparisonTimeChart(rows, regionalRowsForComparison, trendMetric, countryNameText, regionLabel);
    }

    const primaryData = state.disasterType === "all"
      ? groupedSum(rows, d => d.disaster_type, "affected").map(d => ({
        ...d,
        label: disasterLabels[d.key] || d.key,
        color: disasterColors[d.key] || "#1f77b4"
      }))
      : groupedDecadeCount(rows)
        .map(d => ({ ...d, color: disasterColors[state.disasterType] || "#1f77b4" }));

    document.getElementById("primaryChartTitle").textContent = state.disasterType === "all"
      ? "Pogođeni ljudi prema vrsti katastrofe"
      : `Broj događaja po desetljećima: ${disasterLabels[state.disasterType] || state.disasterType}`;
    document.getElementById("primaryChartHint").textContent = countryNameText;
    if (hasEnoughCategories(primaryData, 3)) {
      drawCategoryColumnChart(
      elements.primaryChart,
      primaryData,
      state.disasterType === "all" ? "Vrsta prirodne katastrofe" : "Desetljeće",
      state.disasterType === "all" ? "Broj pogođenih ljudi" : "Broj zabilježenih katastrofa"
      );
    } else {
      setChartPanelVisible(elements.primaryChartPanel, false);
    }

    document.getElementById("secondaryChartTitle").textContent = "Glavne skupine katastrofa";
    document.getElementById("secondaryChartHint").textContent = countryNameText;
    drawSubgroupDonut(rows);

    drawMetricComparisonChart(rows, globalRowsForComparison);
    updateChartsAvailabilityMessage();
    return;
  }

  updateTrendChartHeader(state.region === "all" ? "Globalni prikaz" : regionLabels[state.region]);
  drawTimeChart(rows, state.trendMetric);

  if (state.disasterType === "all") {
    document.getElementById("primaryChartTitle").textContent = "Najčešće vrste katastrofa";
    document.getElementById("primaryChartHint").textContent = state.region === "all" ? "Cijeli svijet" : regionLabels[state.region];
    drawCategoryColumnChart(
      elements.primaryChart,
      groupedCount(rows, d => d.disaster_type).map(d => ({
        ...d,
        label: disasterLabels[d.key] || d.key,
        color: disasterColors[d.key] || "#1f77b4"
      })),
      "Vrsta prirodne katastrofe",
      "Broj zabilježenih katastrofa"
    );

    document.getElementById("secondaryChartTitle").textContent = "Glavne skupine katastrofa";
    document.getElementById("secondaryChartHint").textContent = state.region === "all" ? "Cijeli svijet" : regionLabels[state.region];
    drawSubgroupDonut(rows);

    drawMetricComparisonChart(rows, globalRowsForComparison);
    return;
  }

  const typeLabel = disasterLabels[state.disasterType] || state.disasterType;
  const decadeData = groupedDecadeCount(rows).map(d => ({
      ...d,
      color: disasterColors[state.disasterType] || "#1f77b4"
    }));

  document.getElementById("primaryChartTitle").textContent = `Broj događaja po desetljećima: ${typeLabel}`;
  document.getElementById("primaryChartHint").textContent = state.region === "all"
    ? "Raspodjela kroz razdoblja"
    : regionLabels[state.region];
  if (hasEnoughCategories(decadeData, 3)) {
    drawCategoryColumnChart(
      elements.primaryChart,
      decadeData,
      "Desetljeće",
      "Broj zabilježenih katastrofa"
    );
  } else {
    setChartPanelVisible(elements.primaryChartPanel, false);
  }

  document.getElementById("secondaryChartTitle").textContent = "Raspodjela odabrane katastrofe";
  document.getElementById("secondaryChartHint").textContent = typeLabel;
  drawSubgroupDonut(rows);

  drawMetricComparisonChart(rows, globalRowsForComparison);
  updateChartsAvailabilityMessage();
}


function hasEnoughCategories(data, minimum = 2) {
  return data.filter(d => d.value > 0).length >= minimum;
}


function countTrendPoints(rows, metric) {
  const valuesByYear = d3.rollup(
    rows,
    values => metric === "count" ? values.length : sumKnown(values, metric),
    d => d.year
  );

  return Array.from(valuesByYear.values()).filter(value => value > 0).length;
}


function groupedDecadeCount(rows) {
  const valuesByDecade = d3.rollup(
    rows,
    values => values.length,
    d => Math.floor(d.year / 10) * 10
  );

  return Array.from(valuesByDecade, ([decade, value]) => ({
    key: decade,
    label: `${decade}-e`,
    value
  }))
    .filter(d => d.value > 0)
    .sort((a, b) => d3.ascending(a.key, b.key));
}


function updateTrendChartHeader(scopeLabel) {
  const typeLabel = state.disasterType === "all"
    ? "prirodnih katastrofa"
    : disasterLabels[state.disasterType] || state.disasterType;

  document.getElementById("trendChartTitle").textContent = `Trend ${typeLabel} kroz vrijeme`;
  document.getElementById("trendMetricLabel").textContent = `${scopeLabel} - ${metricLabels[state.trendMetric]}`;
}


function trendChartColor() {
  if (state.disasterType !== "all") {
    return disasterColors[state.disasterType] || "#2ca02c";
  }

  return "#1f77b4";
}


function getDonutData(rows) {
  if (state.disasterType === "all") {
    return {
      title: "Glavne skupine katastrofa",
      data: groupedCount(rows, d => subgroupLabels[d.disaster_subgroup] || d.disaster_subgroup)
    };
  }

  const typeLabel = disasterLabels[state.disasterType] || state.disasterType;
  return {
    title: `Podtipovi katastrofe: ${typeLabel}`,
    data: groupedCount(rows, d => subtypeLabels[d.disaster_subtype] || d.disaster_subtype || "Nepoznat podtip").slice(0, 6)
  };
}


function setChartPanelVisible(panel, visible) {
  if (panel) panel.classList.toggle("is-hidden", !visible);
}


function updateChartsAvailabilityMessage() {
  if (!elements.noChartsMessage) return;

  const hiddenCount = elements.chartPanels.filter(panel => panel?.classList.contains("is-hidden")).length;
  const visibleCount = elements.chartPanels.length - hiddenCount;

  if (hiddenCount === 0) {
    elements.noChartsMessage.hidden = true;
    elements.noChartsMessage.textContent = "";
    return;
  }

  const countryNameText = selectedIso ? getCountryName(selectedIso) : "odabrani prikaz";
  elements.noChartsMessage.hidden = false;
  elements.noChartsMessage.textContent = visibleCount === 0
    ? `Za ${countryNameText} nema dovoljno raznolikih podataka za grafove. Dostupni podaci prikazani su u bočnom panelu.`
    : `Neki grafovi nisu prikazani jer bi imali samo jednu vrijednost. Za takve slučajeve korisniji je detaljni prikaz u bočnom panelu.`;
}


function showSparseChartsMessage(recordCount) {
  elements.chartPanels.forEach(panel => {
    if (panel) panel.classList.add("is-hidden");
  });

  if (!elements.noChartsMessage) return;

  const countryNameText = selectedIso ? getCountryName(selectedIso) : "odabranu državu";
  const typeText = state.disasterType === "all"
    ? "odabrane filtere"
    : disasterLabels[state.disasterType] || state.disasterType;
  const recordText = recordCount === 1 ? "1 zapis" : `${recordCount} zapisa`;

  elements.noChartsMessage.hidden = false;
  elements.noChartsMessage.textContent = recordCount === 0
    ? `Za ${countryNameText} i ${typeText} nema zapisa u odabranom razdoblju. Umjesto grafova prikazuju se dostupni detalji u bočnom panelu.`
    : `Za ${countryNameText} i ${typeText} postoji samo ${recordText}, zbog čega nije moguće izraditi informativne grafičke prikaze. U tom slučaju prikazuju se detalji u bočnom panelu.`;
}


function showAllChartPanels() {
  elements.chartPanels.forEach(panel => {
    if (panel) panel.classList.remove("is-hidden");
  });

  if (elements.noChartsMessage) {
    elements.noChartsMessage.hidden = true;
    elements.noChartsMessage.textContent = "";
  }
}


function drawTimeChart(rows, valueKey = "count") {
  const svg = elements.timeChart;
  const { width, height } = chartSize(svg);
  svg.selectAll("*").remove();

  if (!rows.length || width <= 0 || height <= 0) {
    drawEmptyChart(svg, width, height);
    return;
  }

  const margin = { top: 16, right: 22, bottom: 34, left: 62 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const yearFrom = Math.min(state.yearFrom, state.yearTo);
  const yearTo = Math.max(state.yearFrom, state.yearTo);
  const valuesByYear = d3.rollup(rows, values => valueKey === "count" ? values.length : sumKnown(values, valueKey), d => d.year);
  const data = d3.range(yearFrom, yearTo + 1).map(year => ({
    year,
    value: valuesByYear.get(year) || 0
  }));
  const maxValue = d3.max(data, d => d.value) || 1;
  const trendColor = trendChartColor();

  const x = d3.scaleLinear()
    .domain([yearFrom, yearTo])
    .range([0, innerWidth]);
  const y = d3.scaleLinear()
    .domain([0, maxValue * 1.08])
    .nice()
    .range([innerHeight, 0]);

  const chart = svg.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const gradientId = `time-area-gradient-${Date.now()}`;
  const clipId = `time-chart-clip-${Date.now()}`;
  const defs = svg.append("defs");

  const areaGradient = defs.append("linearGradient")
    .attr("id", gradientId)
    .attr("x1", "0%")
    .attr("x2", "0%")
    .attr("y1", "0%")
    .attr("y2", "100%");

  areaGradient.append("stop")
    .attr("offset", "0%")
    .attr("stop-color", trendColor)
    .attr("stop-opacity", 0.32);

  areaGradient.append("stop")
    .attr("offset", "58%")
    .attr("stop-color", trendColor)
    .attr("stop-opacity", 0.12);

  areaGradient.append("stop")
    .attr("offset", "100%")
    .attr("stop-color", trendColor)
    .attr("stop-opacity", 0.035);

  const clipRect = defs.append("clipPath")
    .attr("id", clipId)
    .append("rect")
    .attr("width", 0)
    .attr("height", innerHeight + 8)
    .attr("x", 0)
    .attr("y", -4);

  clipRect.transition()
    .duration(950)
    .ease(d3.easeCubicOut)
    .attr("width", innerWidth);

  chart.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("d")));

  chart.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).ticks(5).tickFormat(value => formatMetricChartValue(value, valueKey)));

  chart.append("g")
    .selectAll("line")
    .data(y.ticks(5))
    .join("line")
    .attr("class", "chart-grid-line")
    .attr("x1", 0)
    .attr("x2", innerWidth)
    .attr("y1", d => y(d))
    .attr("y2", d => y(d));

  const area = d3.area()
    .curve(d3.curveMonotoneX)
    .x(d => x(d.year))
    .y0(innerHeight)
    .y1(d => y(d.value));

  const line = d3.line()
    .curve(d3.curveMonotoneX)
    .x(d => x(d.year))
    .y(d => y(d.value));

  const plot = chart.append("g")
    .attr("clip-path", `url(#${clipId})`);

  plot.append("path")
    .datum(data)
    .attr("class", "chart-area")
    .attr("fill", `url(#${gradientId})`)
    .attr("d", area);

  const linePath = plot.append("path")
    .datum(data)
    .attr("class", "chart-line")
    .style("stroke", trendColor)
    .attr("d", line);

  const lineLength = linePath.node().getTotalLength();
  linePath
    .attr("stroke-dasharray", lineLength)
    .attr("stroke-dashoffset", lineLength)
    .transition()
    .duration(950)
    .ease(d3.easeCubicOut)
    .attr("stroke-dashoffset", 0);

  plot.selectAll(".chart-dot")
    .data(data.filter((d, index) => d.value > 0 && index % Math.max(1, Math.floor(data.length / 14)) === 0))
    .join("circle")
    .attr("class", "chart-dot")
    .attr("cx", d => x(d.year))
    .attr("cy", d => y(d.value))
    .style("fill", trendColor)
    .attr("r", 0)
    .attr("opacity", 0)
    .transition()
    .delay(620)
    .duration(320)
    .ease(d3.easeBackOut.overshoot(1.4))
    .attr("r", 4)
    .attr("opacity", 1);

  const focus = chart.append("g")
    .attr("class", "chart-focus")
    .style("display", "none");
  const focusLine = focus.append("line")
    .attr("class", "chart-focus-line")
    .attr("y1", 0)
    .attr("y2", innerHeight);
  const focusDot = focus.append("circle")
    .attr("class", "chart-focus-dot")
    .style("stroke", trendColor)
    .attr("r", 5);
  const tooltip = focus.append("g")
    .attr("class", "compare-tooltip");
  tooltip.append("rect")
    .attr("class", "compare-tooltip-box")
    .attr("width", 190)
    .attr("height", 64)
    .attr("rx", 8);
  const tooltipTitle = tooltip.append("text")
    .attr("class", "compare-tooltip-title")
    .attr("x", 14)
    .attr("y", 24);
  const tooltipRow = tooltip.append("text")
    .attr("class", "compare-tooltip-row")
    .attr("x", 14)
    .attr("y", 48);

  chart.append("rect")
    .attr("class", "chart-hover-layer")
    .attr("width", innerWidth)
    .attr("height", innerHeight)
    .on("mouseenter", () => focus.style("display", null))
    .on("mousemove", event => {
      const [mouseX] = d3.pointer(event);
      const year = Math.max(yearFrom, Math.min(yearTo, Math.round(x.invert(mouseX))));
      const point = data[year - yearFrom];
      const pointX = x(point.year);
      const pointY = y(point.value);
      const tooltipOnLeft = pointX > innerWidth - 210;
      const tooltipX = pointX + (tooltipOnLeft ? -202 : 12);
      const tooltipY = Math.max(8, Math.min(innerHeight - 72, pointY - 36));

      focusLine
        .attr("x1", pointX)
        .attr("x2", pointX);
      focusDot
        .attr("cx", pointX)
        .attr("cy", pointY);
      tooltip.attr("transform", `translate(${tooltipX},${tooltipY})`);
      tooltipTitle.text(String(point.year));
      tooltipRow.selectAll("*").remove();
      tooltipRow.append("tspan")
        .attr("class", "compare-tooltip-swatch")
        .attr("fill", trendColor)
        .text("■ ");
      tooltipRow.append("tspan")
        .attr("font-weight", 700)
        .text(`${metricLabels[valueKey]}: `);
      tooltipRow.append("tspan")
        .text(formatMetricChartValue(point.value, valueKey));
    })
    .on("mouseleave", () => focus.style("display", "none"));
}


function drawComparisonTimeChart(countryRows, worldRows, valueKey, countryLabel, worldLabel) {
  const svg = elements.timeChart;
  const { width, height } = chartSize(svg);
  svg.selectAll("*").remove();

  if (!countryRows.length || width <= 0 || height <= 0) {
    drawEmptyChart(svg, width, height);
    return;
  }

  const margin = { top: 18, right: 130, bottom: 30, left: 58 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const yearFrom = Math.min(state.yearFrom, state.yearTo);
  const yearTo = Math.max(state.yearFrom, state.yearTo);
  const makeSeries = (rows, label, color) => {
    const valuesByYear = d3.rollup(rows, values => valueKey === "count" ? values.length : sumKnown(values, valueKey), d => d.year);
    return {
      label,
      color,
      values: d3.range(yearFrom, yearTo + 1).map(year => ({
        year,
        value: valuesByYear.get(year) || 0
      }))
    };
  };
  const series = [
    makeSeries(worldRows, worldLabel, "#9ca3af"),
    makeSeries(countryRows, countryLabel, trendChartColor())
  ];
  const maxValue = d3.max(series.flatMap(item => item.values), d => d.value) || 1;
  const x = d3.scaleLinear().domain([yearFrom, yearTo]).range([0, innerWidth]);
  const y = d3.scaleLinear().domain([0, maxValue * 1.08]).nice().range([innerHeight, 0]);
  const chart = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
  const line = d3.line()
    .curve(d3.curveMonotoneX)
    .x(d => x(d.year))
    .y(d => y(d.value));

  chart.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("d")));
  chart.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).ticks(5).tickFormat(value => formatMetricChartValue(value, valueKey)));
  chart.append("g")
    .selectAll("line")
    .data(y.ticks(5))
    .join("line")
    .attr("class", "chart-grid-line")
    .attr("x1", 0)
    .attr("x2", innerWidth)
    .attr("y1", d => y(d))
    .attr("y2", d => y(d));

  const compareLines = chart.selectAll(".compare-line")
    .data(series)
    .join("path")
    .attr("class", "compare-line")
    .attr("fill", "none")
    .attr("stroke", d => d.color)
    .attr("stroke-width", d => d.label === countryLabel ? 2.8 : 2)
    .attr("stroke-linecap", "round")
    .attr("stroke-linejoin", "round")
    .attr("d", d => line(d.values));

  compareLines.each(function() {
    const length = this.getTotalLength();
    d3.select(this)
      .attr("stroke-dasharray", length)
      .attr("stroke-dashoffset", length)
      .transition()
      .duration(900)
      .ease(d3.easeCubicOut)
      .attr("stroke-dashoffset", 0);
  });

  const legend = chart.append("g").attr("transform", `translate(${innerWidth + 18},12)`);
  const legendRows = legend.selectAll("g")
    .data(series)
    .join("g")
    .attr("transform", (d, index) => `translate(0,${index * 24})`);
  legendRows.append("line")
    .attr("x1", 0)
    .attr("x2", 22)
    .attr("y1", 0)
    .attr("y2", 0)
    .attr("stroke", d => d.color)
    .attr("stroke-width", 3);
  legendRows.append("text")
    .attr("x", 30)
    .attr("y", 4)
    .attr("fill", "#111827")
    .attr("font-size", 12)
    .text(d => d.label);

  const focus = chart.append("g")
    .attr("class", "compare-focus")
    .style("display", "none");
  const focusLine = focus.append("line")
    .attr("class", "chart-focus-line")
    .attr("y1", 0)
    .attr("y2", innerHeight);
  const focusDots = focus.selectAll(".compare-focus-dot")
    .data(series)
    .join("circle")
    .attr("class", "compare-focus-dot")
    .attr("r", 4)
    .attr("fill", d => d.color);
  const tooltip = focus.append("g")
    .attr("class", "compare-tooltip");
  tooltip.append("rect")
    .attr("class", "compare-tooltip-box")
    .attr("width", 210)
    .attr("height", 86)
    .attr("rx", 7);
  const tooltipTitle = tooltip.append("text")
    .attr("class", "compare-tooltip-title")
    .attr("x", 12)
    .attr("y", 22);
  const tooltipRows = tooltip.selectAll(".compare-tooltip-row")
    .data(series)
    .join("text")
    .attr("class", "compare-tooltip-row")
    .attr("x", 12)
    .attr("y", (d, index) => 48 + index * 22);

  chart.append("rect")
    .attr("class", "chart-hover-layer")
    .attr("width", innerWidth)
    .attr("height", innerHeight)
    .on("mouseenter", () => focus.style("display", null))
    .on("mousemove", event => {
      const [mouseX] = d3.pointer(event);
      const year = Math.max(yearFrom, Math.min(yearTo, Math.round(x.invert(mouseX))));
      const index = year - yearFrom;
      const pointX = x(year);
      const values = series.map(item => ({ ...item, point: item.values[index] }));
      const maxPointY = d3.min(values, item => y(item.point.value));
      const tooltipOnLeft = pointX > innerWidth - 230;
      const tooltipX = pointX + (tooltipOnLeft ? -222 : 12);
      const tooltipY = Math.max(8, Math.min(innerHeight - 94, maxPointY - 44));

      focusLine.attr("x1", pointX).attr("x2", pointX);
      focusDots
        .attr("cx", pointX)
        .attr("cy", d => y(d.values[index].value));
      tooltip.attr("transform", `translate(${tooltipX},${tooltipY})`);
      tooltipTitle.text(String(year));
      tooltipRows.each(function(d) {
        const row = d3.select(this);
        row.selectAll("*").remove();
        row.append("tspan")
          .attr("class", "compare-tooltip-swatch")
          .attr("fill", d.color)
          .text("■ ");
        row.append("tspan")
          .attr("font-weight", 700)
          .text(`${d.label}: `);
        row.append("tspan")
          .text(formatMetricChartValue(d.values[index].value, valueKey));
      });
    })
    .on("mouseleave", () => focus.style("display", "none"));
}


function drawCategoryColumnChart(svg, data, xAxisTitle, yAxisTitle = "Broj zabilježenih katastrofa") {
  const { width, height } = chartSize(svg);
  svg.selectAll("*").remove();

  const visibleData = data.filter(d => d.value > 0).slice(0, 10);
  if (!visibleData.length || width <= 0 || height <= 0) {
    drawEmptyChart(svg, width, height);
    return;
  }

  const margin = { top: 30, right: 26, bottom: 92, left: 68 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const x = d3.scaleBand()
    .domain(visibleData.map(d => d.label))
    .range([0, innerWidth])
    .padding(0.28);
  const y = d3.scaleLinear()
    .domain([0, (d3.max(visibleData, d => d.value) || 1) * 1.14])
    .nice()
    .range([innerHeight, 0]);

  const chart = svg.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  chart.append("g")
    .selectAll("line")
    .data(y.ticks(5))
    .join("line")
    .attr("class", "chart-grid-line")
    .attr("x1", 0)
    .attr("x2", innerWidth)
    .attr("y1", d => y(d))
    .attr("y2", d => y(d));

  chart.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).ticks(5).tickFormat(formatAxisNumber));

  chart.append("text")
    .attr("class", "axis-title")
    .attr("transform", `translate(${-48},${innerHeight / 2}) rotate(-90)`)
    .attr("text-anchor", "middle")
    .text(yAxisTitle);

  chart.selectAll(".chart-column")
    .data(visibleData)
    .join("rect")
    .attr("class", "chart-column")
    .attr("x", d => x(d.label))
    .attr("y", d => y(d.value))
    .attr("width", x.bandwidth())
    .attr("height", d => innerHeight - y(d.value))
    .attr("rx", 2)
    .style("fill", d => d.color || "#1f77b4");

  chart.selectAll(".column-label")
    .data(visibleData)
    .join("text")
    .attr("class", "column-label")
    .attr("x", d => x(d.label) + x.bandwidth() / 2)
    .attr("y", d => y(d.value) - 7)
    .attr("text-anchor", "middle")
    .text(d => numberFormat.format(d.value));

  const xAxis = chart.append("g")
    .attr("class", "category-axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).tickSize(0).tickFormat(""));

  chart.selectAll(".category-label")
    .data(visibleData)
    .join("text")
    .attr("class", "category-label")
    .attr("x", d => x(d.label) + x.bandwidth() / 2)
    .attr("y", innerHeight + 18)
    .attr("text-anchor", "middle")
    .selectAll("tspan")
    .data(d => splitAxisLabel(d.label))
    .join("tspan")
    .attr("x", function() {
      return d3.select(this.parentNode).attr("x");
    })
    .attr("dy", (d, index) => index === 0 ? 0 : 13)
    .text(d => d);

  xAxis.select(".domain").remove();

  chart.append("text")
    .attr("class", "axis-title")
    .attr("x", innerWidth / 2)
    .attr("y", innerHeight + 78)
    .attr("text-anchor", "middle")
    .text(xAxisTitle);
}


function drawHorizontalBarChart(svg, data, options = {}) {
  const { width, height } = chartSize(svg);
  svg.selectAll("*").remove();

  const visibleData = data.filter(d => d.value > 0).slice(0, options.limit || 10);
  if (!visibleData.length || width <= 0 || height <= 0) {
    drawEmptyChart(svg, width, height);
    return;
  }

  const margin = { top: 10, right: 72, bottom: 26, left: Math.min(170, width * 0.42) };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const x = d3.scaleLinear()
    .domain([0, (d3.max(visibleData, d => d.value) || 1) * 1.08])
    .nice()
    .range([0, innerWidth]);
  const y = d3.scaleBand()
    .domain(visibleData.map(d => d.label))
    .range([0, innerHeight])
    .padding(0.22);
  const chart = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  chart.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(4).tickFormat(formatAxisNumber));
  chart.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickSize(0));

  chart.selectAll(".chart-bar")
    .data(visibleData)
    .join("rect")
    .attr("class", "chart-bar")
    .attr("x", 0)
    .attr("y", d => y(d.label))
    .attr("width", d => x(d.value))
    .attr("height", y.bandwidth())
    .attr("fill", options.color || "#1f77b4");

  chart.selectAll(".bar-label")
    .data(visibleData)
    .join("text")
    .attr("class", "bar-label")
    .attr("x", d => x(d.value) + 6)
    .attr("y", d => y(d.label) + y.bandwidth() / 2 + 4)
    .attr("fill", "#111827")
    .text(d => formatAxisNumber(d.value));
}


function drawMetricComparisonChart(rows, comparisonRows) {
  const metric = "count";
  let data;
  let title;
  let color = "#1f77b4";
  const regionText = state.region === "all" ? "" : ` u regiji ${regionLabels[state.region] || state.region}`;

  if (selectedIso && state.disasterType === "all") {
    title = `Top države${regionText} po broju događaja`;
    data = groupByMetric(comparisonRows, d => d.country || d.iso, metric).map(d => ({
      ...d,
      label: d.key,
      color
    }));
  } else if (selectedIso && state.disasterType !== "all") {
    const typeLabel = disasterLabels[state.disasterType] || state.disasterType;
    title = `Top države${regionText} po broju događaja: ${typeLabel}`;
    color = disasterColors[state.disasterType] || color;
    data = groupByMetric(comparisonRows, d => d.country || d.iso, metric).map(d => ({
      ...d,
      label: d.key,
      color
    }));
  } else if (state.disasterType !== "all") {
    const typeLabel = disasterLabels[state.disasterType] || state.disasterType;
    title = `Top države${regionText} po broju događaja: ${typeLabel}`;
    color = disasterColors[state.disasterType] || color;
    data = groupByMetric(rows, d => d.country || d.iso, metric).map(d => ({
      ...d,
      label: d.key,
      color
    }));
  } else {
    title = `Top države${regionText} po broju događaja`;
    data = groupByMetric(rows, d => d.country || d.iso, metric).map(d => ({
      ...d,
      label: d.key,
      color
    }));
  }

  document.getElementById("tertiaryChartTitle").textContent = title;
  if (selectedIso && !hasEnoughCategories(data)) {
    setChartPanelVisible(elements.tertiaryChartPanel, false);
    return;
  }

  drawHorizontalBarChart(elements.tertiaryChart, data, { color, limit: 10 });
}


function drawSubgroupDonut(rows) {
  const svg = elements.secondaryChart;
  const { width, height } = chartSize(svg);
  svg.selectAll("*").remove();

  if (!rows.length || width <= 0 || height <= 0) {
    drawEmptyChart(svg, width, height);
    return;
  }

  const donutConfig = getDonutData(rows);
  let data = donutConfig.data;

  if (!hasEnoughCategories(data)) {
    setChartPanelVisible(elements.secondaryChartPanel, false);
    return;
  }

  setChartPanelVisible(elements.secondaryChartPanel, true);

  document.getElementById("secondaryChartTitle").textContent = donutConfig.title;
  data = data.map((d, index) => ({ ...d, color: d3.schemeTableau10[index % 10] }));
  const radius = Math.min(width * 0.28, height * 0.34);
  const centerX = width * 0.31;
  const centerY = height * 0.5 + 8;
  const pie = d3.pie()
    .value(d => d.value)
    .sort(null);
  const arc = d3.arc()
    .innerRadius(radius * 0.58)
    .outerRadius(radius);
  const labelArc = d3.arc()
    .innerRadius(radius * 1.18)
    .outerRadius(radius * 1.18);

  const chart = svg.append("g")
    .attr("transform", `translate(${centerX},${centerY})`);

  chart.selectAll("path")
    .data(pie(data))
    .join("path")
    .attr("d", arc)
    .attr("fill", d => d.data.color)
    .attr("stroke", "#fff")
    .attr("stroke-width", 2);

  chart.append("text")
    .attr("class", "donut-label")
    .attr("text-anchor", "middle")
    .attr("y", -4)
    .text(numberFormat.format(d3.sum(data, d => d.value)));

  chart.append("text")
    .attr("class", "donut-subtitle")
    .attr("text-anchor", "middle")
    .attr("y", 14)
    .text("katastrofa");

  const total = d3.sum(data, d => d.value) || 1;
  chart.selectAll(".donut-percent")
    .data(pie(data).filter(d => (d.data.value / total) >= 0.035))
    .join("text")
    .attr("class", "donut-percent")
    .attr("transform", d => `translate(${labelArc.centroid(d)})`)
    .attr("text-anchor", d => ((d.startAngle + d.endAngle) / 2) > Math.PI ? "end" : "start")
    .attr("dy", "0.35em")
    .text(d => `${trimDecimal((d.data.value / total) * 100)}%`);

  const legend = svg.append("g")
    .attr("class", "donut-legend")
    .attr("transform", `translate(${width * 0.62},${Math.max(20, centerY - data.length * 15)})`);

  const rowsLegend = legend.selectAll("g")
    .data(data)
    .join("g")
    .attr("transform", (d, index) => `translate(0,${index * 30})`);

  rowsLegend.append("rect")
    .attr("width", 12)
    .attr("height", 12)
    .attr("y", -10)
    .attr("fill", d => d.color);

  rowsLegend.append("text")
    .attr("x", 20)
    .attr("y", 0)
    .attr("fill", "#111827")
    .text(d => d.label);

}


function drawBarChart(svg, data, options = {}) {
  const { width, height } = chartSize(svg);
  svg.selectAll("*").remove();

  if (!data.length || width <= 0 || height <= 0) {
    drawEmptyChart(svg, width, height);
    return;
  }

  const margin = { top: 8, right: 18, bottom: 22, left: Math.min(170, width * 0.38) };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const visibleData = data.slice(0, options.limit || 6);
  const maxValue = d3.max(visibleData, d => d.value) || 1;

  const x = d3.scaleLinear()
    .domain([0, maxValue * 1.12])
    .nice()
    .range([0, innerWidth]);
  const y = d3.scaleBand()
    .domain(visibleData.map(d => d.label))
    .range([0, innerHeight])
    .padding(0.22);

  const chart = svg.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  chart.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(4).tickFormat(formatAxisNumber));

  chart.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickSize(0));

  chart.selectAll(".chart-bar")
    .data(visibleData)
    .join("rect")
    .attr("class", "chart-bar")
    .attr("x", 0)
    .attr("y", d => y(d.label))
    .attr("width", d => x(d.value))
    .attr("height", y.bandwidth())
    .attr("fill", options.color || "#1f77b4");

  chart.selectAll(".bar-label")
    .data(visibleData)
    .join("text")
    .attr("class", "bar-label")
    .attr("x", d => x(d.value) > innerWidth - 58 ? x(d.value) - 6 : x(d.value) + 6)
    .attr("y", d => y(d.label) + y.bandwidth() / 2 + 4)
    .attr("text-anchor", d => x(d.value) > innerWidth - 58 ? "end" : "start")
    .attr("fill", d => x(d.value) > innerWidth - 58 ? "#fff" : "#111827")
    .text(d => formatAxisNumber(d.value));
}


function splitAxisLabel(label) {
  const words = String(label).split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [String(label)];

  const lines = [];
  let current = "";
  words.forEach(word => {
    const next = current ? `${current} ${word}` : word;
    if (next.length > 13 && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  });
  if (current) lines.push(current);

  return lines.slice(0, 3).map((line, index) =>
    index === 2 && lines.length > 3 ? `${line}...` : line
  );
}


function chartSize(svg) {
  const node = svg.node();
  const width = node.clientWidth || 600;
  const height = node.clientHeight || 230;
  return { width, height };
}


function drawEmptyChart(svg, width, height) {
  svg.append("text")
    .attr("class", "chart-empty")
    .attr("x", width / 2)
    .attr("y", height / 2)
    .text("Nema podataka za trenutni odabir.");
}


function drawEmptyTrendChart(message) {
  const svg = elements.timeChart;
  const { width, height } = chartSize(svg);
  svg.selectAll("*").remove();
  svg.append("text")
    .attr("class", "chart-empty")
    .attr("x", width / 2)
    .attr("y", height / 2)
    .attr("text-anchor", "middle")
    .text(message);
}


