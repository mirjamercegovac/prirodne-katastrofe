
function bindEvents() {
  elements.menuToggle?.addEventListener("click", () => {
    setMobileSidebarOpen(!document.body.classList.contains("sidebar-open"));
  });

  elements.sidebarOverlay?.addEventListener("click", () => {
    setMobileSidebarOpen(false);
  });

  window.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      setMobileSidebarOpen(false);
    }
  });

  elements.disasterTypeList.querySelectorAll(".type-option").forEach(button => {
    button.addEventListener("click", () => {
      state.disasterType = button.dataset.type;
      selectedIso = null;
      setActiveDisasterType();
      closeMobileSidebar();
      update();
    });
  });

  elements.region.addEventListener("change", () => {
    state.region = elements.region.value;
    selectedIso = null;
    elements.country.value = "all";
    populateCountryFilter();
    closeMobileSidebar();
    update();
  });

  elements.country.addEventListener("change", () => {
    selectedIso = elements.country.value === "all" ? null : elements.country.value;
    if (selectedIso) {
      const selectedOption = elements.country.options[elements.country.selectedIndex];
      elements.countrySearch.value = selectedOption?.textContent || "";
      populateCountryFilter();
      elements.country.value = selectedIso;
    }
    closeMobileSidebar();
    update();
  });

  elements.countrySearch.addEventListener("input", () => {
    populateCountryFilter();
    renderCountrySuggestions();
  });

  elements.countrySearch.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      const first = getCountryOptions()[0];
      if (first) {
        event.preventDefault();
        selectCountry(first.iso, first.country);
      }
    }
    if (event.key === "Escape") {
      elements.countrySuggestions.style.display = "none";
    }
  });

  document.addEventListener("click", event => {
    if (!event.target.closest(".autocomplete")) {
      elements.countrySuggestions.style.display = "none";
    }
  });

  elements.yearFrom.addEventListener("change", () => {
    state.yearFrom = Number(elements.yearFrom.value);
    syncYearSliderToRange();
    update();
  });

  elements.yearTo.addEventListener("change", () => {
    state.yearTo = Number(elements.yearTo.value);
    syncYearSliderToRange();
    update();
  });

  elements.yearSlider.addEventListener("input", () => {
    state.currentYear = Number(elements.yearSlider.value);
    state.animateByYear = true;
    updatePlayButton();
    update();
  });

  elements.playYears.addEventListener("click", () => {
    if (animationTimer) {
      stopAnimation();
      return;
    }

    state.animateByYear = true;
    startAnimation();
    update();
  });

  elements.trendMetricButtons.addEventListener("click", event => {
    const button = event.target.closest("[data-metric]");
    if (!button) return;

    state.trendMetric = button.dataset.metric;
    updateTrendMetricButtons();
    update();
  });

  elements.resetFilters.addEventListener("click", () => {
    elements.region.value = "all";
    elements.countrySearch.value = "";
    elements.country.value = "all";
    elements.yearFrom.value = "1970";
    elements.yearTo.value = "2025";
    elements.yearSlider.value = "1970";
    selectedIso = null;
    state.disasterType = "all";
    state.region = "all";
    state.yearFrom = 1970;
    state.yearTo = 2025;
    state.currentYear = 1970;
    state.animateByYear = false;
    state.trendMetric = "count";
    setActiveDisasterType();
    updateTrendMetricButtons();
    stopAnimation();
    closeMobileSidebar();
    update();
  });

  window.addEventListener("resize", debounce(update, 150));
}


function setActiveDisasterType() {
  elements.disasterTypeList.querySelectorAll(".type-option").forEach(button => {
    button.classList.toggle("active", button.dataset.type === state.disasterType);
  });
}


function updateTrendMetricButtons() {
  elements.trendMetricButtons?.querySelectorAll("[data-metric]").forEach(button => {
    button.classList.toggle("active", button.dataset.metric === state.trendMetric);
  });
}


function populateCountryFilter() {
  const currentValue = elements.country.value;
  const options = getCountryOptions();
  const available = new Set(options.map(d => d.iso));

  elements.country.innerHTML = `<option value="all">Sve države</option>`;
  options.forEach(({ iso, country }) => {
    const option = document.createElement("option");
    option.value = iso;
    option.textContent = country;
    elements.country.appendChild(option);
  });

  if (currentValue && available.has(currentValue)) {
    elements.country.value = currentValue;
  } else {
    elements.country.value = "all";
  }
}


function getCountryOptions() {
  const query = elements.countrySearch.value.trim().toLowerCase();
  const countries = disasters
    .filter(d => state.region === "all" || d.region === state.region)
    .filter(d => !query || d.country?.toLowerCase().includes(query))
    .reduce((map, d) => {
      if (d.iso && d.country) map.set(d.iso, d.country);
      return map;
    }, new Map());

  return Array.from(countries, ([iso, country]) => ({ iso, country }))
    .sort((a, b) => a.country.localeCompare(b.country));
}


function renderCountrySuggestions() {
  const query = elements.countrySearch.value.trim();
  const suggestions = getCountryOptions().slice(0, 8);

  if (!query || !suggestions.length) {
    elements.countrySuggestions.style.display = "none";
    elements.countrySuggestions.innerHTML = "";
    return;
  }

  elements.countrySuggestions.innerHTML = suggestions.map((item, index) => `
    <div class="suggestion-item${index === 0 ? " active" : ""}" data-iso="${item.iso}" data-country="${escapeHtml(item.country)}">
      ${item.country}
    </div>
  `).join("");

  elements.countrySuggestions.style.display = "block";

  elements.countrySuggestions.querySelectorAll(".suggestion-item").forEach(item => {
    item.addEventListener("click", () => {
      selectCountry(item.dataset.iso, item.dataset.country);
    });
  });
}


function selectCountry(iso, country) {
  selectedIso = iso;
  elements.countrySearch.value = country;
  populateCountryFilter();
  elements.country.value = iso;
  elements.countrySuggestions.style.display = "none";
  update();
}


function clearSelectedCountry() {
  selectedIso = null;
  elements.country.value = "all";
  elements.countrySearch.value = "";
  populateCountryFilter();
  elements.countrySuggestions.style.display = "none";
}


function update() {
  const filtered = getFilteredData();
  const selectedRows = selectedIso ? filtered.filter(d => d.iso === selectedIso) : filtered;

  document.body.classList.toggle("country-mode", Boolean(selectedIso));
  elements.currentYearLabel.textContent = state.currentYear;
  elements.timelineStart.textContent = Math.min(state.yearFrom, state.yearTo);
  elements.timelineEnd.textContent = Math.max(state.yearFrom, state.yearTo);
  updateTitles();
  updateChartIntro();
  updateSummary(selectedRows);
  updateDetails(selectedRows);
  drawMap(filtered);
  drawCharts(selectedRows);
}


function updateTitles() {
  const typeText = state.disasterType === "all" ? "sve prirodne katastrofe" : disasterLabels[state.disasterType];
  const regionText = state.region === "all" ? "sve regije" : regionLabels[state.region];
  const yearText = state.animateByYear ? `godina ${state.currentYear}` : `${state.yearFrom}.-${state.yearTo}`;

  document.getElementById("mapTitle").textContent = `Karta svijeta - ${typeText}`;
  document.getElementById("mapSubtitle").textContent =
    `Prikaz za ${regionText}, ${yearText}.`;
}


function updateSummary(rows) {
  const scope = selectedIso
    ? getCountryName(selectedIso)
    : state.region === "all"
      ? "Cijeli svijet"
      : regionLabels[state.region] || state.region;

  document.getElementById("summaryScope").textContent = scope;
  document.getElementById("summaryYears").textContent = state.animateByYear
    ? String(state.currentYear)
    : `${state.yearFrom}.-${state.yearTo}.`;
  document.getElementById("summaryEvents").textContent = numberFormat.format(rows.length);
  document.getElementById("summaryAffected").textContent = numberFormat.format(sumKnown(rows, "affected"));
  document.getElementById("summaryDeaths").textContent = numberFormat.format(sumKnown(rows, "deaths"));
  document.getElementById("summaryDamage").textContent = numberFormat.format(sumKnown(rows, "damage"));
}


function updateChartIntro() {
  const description = document.querySelector(".section-header p");
  if (!description) return;

  description.textContent = selectedIso
    ? "Grafovi prikazuju samo podatke za odabranu državu."
    : "Globalni pregled: grafovi prikazuju broj katastrofa, glavne skupine i posljedice.";
}


function updateDetails(rows) {
  const title = selectedIso ? getCountryName(selectedIso) : "Globalni pregled";
  const intro = selectedIso
    ? "Detaljni prikaz države: svi pokazatelji i grafovi prikazuju samo podatke za odabranu državu."
    : "Detaljni prikaz podataka za cijeli svijet.";

  document.getElementById("detailsTitle").textContent = title;
  document.getElementById("detailsIntro").textContent = intro;
  const latestEvent = rows.slice().sort((a, b) => d3.descending(a.year, b.year))[0];
  const topArea = selectedIso
    ? topValue(rows, d => d.location || d.subregion || d.region)
    : state.region === "all"
      ? topValue(rows, d => d.region, regionLabels)
      : topValue(rows, d => d.country || d.iso);

  if (selectedIso) {
    setDetailBox(1, "Broj katastrofa", numberFormat.format(rows.length));
    setDetailBox(2, "Pogođeno ljudi", numberFormat.format(sumKnown(rows, "affected")));
    setDetailBox(3, "Smrtni slučajevi", numberFormat.format(sumKnown(rows, "deaths")));
    setDetailBox(4, "Procijenjena šteta", formatDamage(sumKnown(rows, "damage")));
    setDetailBox(5, "Najčešća katastrofa", topValue(rows, d => d.disaster_type, disasterLabels));
    setDetailBox(6, "Najjači događaj", strongestEventLabel(rows));
    setDetailBox(7, "Najčešća lokacija", topArea);
    setDetailBox(8, "", "");
  } else {
    setDetailBox(1, "Broj katastrofa", numberFormat.format(rows.length));
    setDetailBox(2, "Pogođeno ljudi", numberFormat.format(sumKnown(rows, "affected")));
    setDetailBox(3, "Smrtni slučajevi", numberFormat.format(sumKnown(rows, "deaths")));
    setDetailBox(4, "Procijenjena šteta", formatDamage(sumKnown(rows, "damage")));
    setDetailBox(5, "Najčešća vrsta", topValue(rows, d => d.disaster_type, disasterLabels));
    setDetailBox(6, state.region === "all" ? "Najpogođenija regija" : "Država s najviše događaja", topArea);
    setDetailBox(7, "Najjači događaj", strongestEventLabel(rows));
    setDetailBox(8, "", "");
  }

  document.getElementById("eventListTitle").textContent = "Primjeri događaja";
  renderEventList(rows);
}


function setDetailBox(index, label, value) {
  const labels = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
  document.getElementById(`detailLabel${labels[index]}`).textContent = label;
  document.getElementById(`detailValue${labels[index]}`).textContent = value;
}


function closeMobileSidebar() {
  if (window.matchMedia("(max-width: 1100px)").matches) {
    setMobileSidebarOpen(false);
  }
}


function setMobileSidebarOpen(isOpen) {
  document.body.classList.toggle("sidebar-open", isOpen);
  document.body.style.overflow = isOpen && window.matchMedia("(max-width: 1100px)").matches ? "hidden" : "";
  if (!elements.menuToggle) return;

  elements.menuToggle.setAttribute("aria-expanded", String(isOpen));
  elements.menuToggle.setAttribute("aria-label", isOpen ? "Zatvori filtere" : "Otvori filtere");
  elements.menuToggle.innerHTML = isOpen
    ? '<i class="fa-solid fa-xmark"></i>'
    : '<i class="fa-solid fa-bars"></i>';
}


function renderEventList(rows) {
  const eventList = document.getElementById("eventList");
  const latest = rows
    .slice()
    .sort((a, b) => d3.descending(a.year, b.year) || d3.descending(eventImportance(a), eventImportance(b)))
    .slice(0, 2);
  const notable = rows.slice().sort((a, b) => d3.descending(eventImportance(a), eventImportance(b)) || d3.descending(a.year, b.year))[0];

  if (!latest.length && !notable) {
    eventList.innerHTML = `<div class="event-row">Nema podataka za trenutni odabir.</div>`;
    return;
  }

  const renderRows = events => events.map(d => {
    const title = `${d.year} - ${disasterLabels[d.disaster_type] || d.disaster_type}`;
    const place = d.location || d.country || "Lokacija nije navedena";
    const fact = mainEventFact(d);
    return `
      <div class="event-row">
        <strong>${title}</strong>
        <span>${place}</span>
        <small>${fact}</small>
      </div>
    `;
  }).join("");

  eventList.innerHTML = `
    <div class="event-section">
      <h4>Najnoviji događaji</h4>
      ${renderRows(latest)}
    </div>
    <div class="event-section">
      <h4>Najznačajniji događaj</h4>
      ${notable ? renderRows([notable]) : '<div class="event-row">Nema podataka za trenutni odabir.</div>'}
    </div>
  `;
}


function startAnimation() {
  stopAnimation();
  updatePlayButton();

  animationTimer = window.setInterval(() => {
    const maxYear = Math.max(state.yearFrom, state.yearTo);
    const minYear = Math.min(state.yearFrom, state.yearTo);

    if (state.currentYear >= maxYear) {
      state.currentYear = minYear;
    } else {
      state.currentYear += 1;
    }

    elements.yearSlider.value = String(state.currentYear);
    update();
  }, 650);

  updatePlayButton();
}


function stopAnimation() {
  if (animationTimer) {
    window.clearInterval(animationTimer);
    animationTimer = null;
  }

  updatePlayButton();
}


function updatePlayButton() {
  if (!elements.playYears) return;
  elements.playYears.innerHTML = animationTimer
    ? '<i class="fa-solid fa-pause"></i>'
    : '<i class="fa-solid fa-play"></i>';
}


function syncYearSliderToRange() {
  const minYear = Math.min(state.yearFrom, state.yearTo);
  const maxYear = Math.max(state.yearFrom, state.yearTo);

  elements.yearSlider.min = String(minYear);
  elements.yearSlider.max = String(maxYear);

  if (state.currentYear < minYear || state.currentYear > maxYear) {
    state.currentYear = minYear;
    elements.yearSlider.value = String(state.currentYear);
  }
}


function eventImportance(d) {
  return (d.deaths || 0) * 1000000 + (d.affected || 0) + (d.damage || 0) / 10;
}


function eventFacts(d) {
  const facts = [];
  const magnitude = formatMagnitude(d);

  if (magnitude) facts.push(magnitude);
  if (d.deaths) facts.push(`smrtni slučajevi: ${numberFormat.format(d.deaths)}`);
  if (d.affected) facts.push(`pogođeni ljudi: ${numberFormat.format(d.affected)}`);
  if (d.damage) facts.push(`šteta: ${formatDamage(d.damage)}`);

  return facts.length ? facts.join(" · ") : "Nisu navedeni detalji o jačini ili posljedicama.";
}


function mainEventFact(d) {
  const magnitude = formatMagnitude(d);
  if (magnitude) return magnitude;

  const subtype = subtypeLabels[d.disaster_subtype] || d.disaster_subtype;
  if (subtype) return `podtip: ${subtype}`;

  return "intenzitet nije naveden";
}


function strongestEventLabel(rows) {
  const event = rows
    .filter(d => d.magnitude != null)
    .sort((a, b) => d3.descending(a.magnitude, b.magnitude) || d3.descending(a.year, b.year))[0];

  if (!event) return "-";

  const type = disasterLabels[event.disaster_type] || event.disaster_type;
  return `${type} ${event.year} (${formatMagnitude(event)})`;
}


function formatMagnitude(d) {
  if (d.magnitude == null) return "";

  const scale = d.magnitude_scale || "";
  if (scale === "Mw" || scale === "Moment Magnitude") return `magnituda: ${numberFormat.format(d.magnitude)} Mw`;
  if (scale === "Kph") return `brzina vjetra: ${numberFormat.format(d.magnitude)} km/h`;
  if (scale === "Km2") return `zahvaćena površina: ${numberFormat.format(d.magnitude)} km²`;
  if (scale === "m3") return `volumen: ${numberFormat.format(d.magnitude)} m³`;
  if (scale === "C") return `temperatura: ${numberFormat.format(d.magnitude)} °C`;

  return `jačina: ${numberFormat.format(d.magnitude)} ${scale}`.trim();
}


