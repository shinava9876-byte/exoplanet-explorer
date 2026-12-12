/**
 * Main UI & API controller for EXO-ATLAS 3D Exoplanet Explorer.
 */

import { SpaceScene } from "./spaceScene.js";

const ATMO_COLORS = {
  N2: "#38bdf8",
  CO2: "#f97316",
  H2O: "#0ea5e9",
  O2: "#34d399",
  H2: "#a855f7",
  He: "#eab308",
  CH4: "#2dd4bf",
  CO: "#fb7185",
  SiO: "#ef4444",
  SiO2: "#60a5fa",
  Na: "#fde047",
  Ar: "#94a3b8",
  NH3: "#c084fc",
  H: "#c084fc",
  Fe: "#f43f5e",
  Ti: "#38bdf8",
  Mg: "#4ade80",
};

const FORGE_PRESETS = {
  terrestrial: {
    ocean: "#0b3c5d",
    land: "#2d6a4f",
    highland: "#9c6644",
    ice: "#e2e8f0",
    atmosphere: "#38bdf8",
  },
  lava: {
    crust: "#181216",
    lava: "#ff5400",
    core: "#fde047",
    atmosphere: "#fb7185",
  },
  hot_jupiter: {
    band_a: "#7e22ce",
    band_b: "#f97316",
    storm: "#fef08a",
    atmosphere: "#c084fc",
  },
  ringed: {
    band_a: "#92400e",
    band_b: "#f59e0b",
    storm: "#fef3c7",
    ring_inner: "#fde68a",
    ring_outer: "#7dd3fc",
    atmosphere: "#fbbf24",
  },
  hycean: {
    ocean: "#0284c7",
    clouds: "#bae6fd",
    deep: "#0f172a",
    atmosphere: "#2dd4bf",
  },
};

const canvas = document.getElementById("space-canvas");
const webglBanner = document.getElementById("webgl-banner");
const planetListEl = document.getElementById("planet-list");
const catalogCountEl = document.getElementById("catalog-count");
const searchInput = document.getElementById("search-input");
const filterPillsEl = document.getElementById("filter-pills");

const topPlanetName = document.getElementById("top-planet-name");
const topStarName = document.getElementById("top-star-name");
const heroBadge = document.getElementById("hero-badge");
const heroName = document.getElementById("hero-name");
const heroMeta = document.getElementById("hero-meta");
const esiValue = document.getElementById("esi-value");
const esiRing = document.getElementById("esi-ring");

const summaryEl = document.getElementById("planet-summary");
const metricsGridEl = document.getElementById("metrics-grid");
const atmoBarEl = document.getElementById("atmo-bar");
const atmoLegendEl = document.getElementById("atmo-legend");
const highlightsEl = document.getElementById("highlights-list");

const transitCanvas = document.getElementById("transit-canvas");
const transitDepthEl = document.getElementById("transit-depth");
const starProfileEl = document.getElementById("star-profile");
const travelListEl = document.getElementById("travel-list");

const btnViewOrbit = document.getElementById("btn-view-orbit");
const btnViewSystem = document.getElementById("btn-view-system");
const btnAutoRotate = document.getElementById("btn-autorotate");
const btnCinema = document.getElementById("btn-cinema");
const btnExitCinema = document.getElementById("btn-exit-cinema");
const btnSnapshot = document.getElementById("btn-snapshot");

const forgeMass = document.getElementById("forge-mass");
const forgeRadius = document.getElementById("forge-radius");
const forgeOrbit = document.getElementById("forge-orbit");
const forgeStar = document.getElementById("forge-star");
const forgeResultsEl = document.getElementById("forge-results");
const btnResetForge = document.getElementById("btn-reset-forge");

let spaceScene = null;
let allPlanets = [];
let activePlanetId = "trappist-1e";
let activeFilter = "all";
let autoRotate = true;
let forgeTimer = null;

function orbGradient(planet) {
  const c = planet.shader_colors || {};
  const primary = c.ocean || c.lava || c.band_a || "#38bdf8";
  const secondary = c.land || c.crust || c.band_b || c.clouds || "#0f172a";
  return `radial-gradient(circle at 32% 30%, ${primary}, ${secondary} 75%, #020617)`;
}

function getFilteredPlanets() {
  const query = searchInput.value.trim().toLowerCase();
  return allPlanets.filter((p) => {
    if (activeFilter === "habitable" && !p.habitable_zone) return false;
    if (activeFilter === "lava" && p.category !== "lava") return false;
    if (activeFilter === "gas" && p.category !== "hot_jupiter" && p.category !== "ringed") return false;
    if (activeFilter === "hycean" && p.category !== "hycean") return false;

    if (!query) return true;
    const hay = `${p.name} ${p.star_name} ${p.badge} ${p.category} ${p.summary}`.toLowerCase();
    return hay.includes(query);
  });
}

function renderCatalog() {
  const items = getFilteredPlanets();
  catalogCountEl.textContent = `${items.length} WORLD${items.length === 1 ? "" : "S"}`;
  planetListEl.innerHTML = "";

  items.forEach((p) => {
    const card = document.createElement("button");
    card.className = `planet-card${p.id === activePlanetId ? " active" : ""}`;
    card.innerHTML = `
      <span class="planet-orb" style="background: ${orbGradient(p)}"></span>
      <span class="planet-card-info">
        <div class="planet-card-title">${p.name}</div>
        <div class="planet-card-sub">${p.distance_ly} ly • ESI ${p.computed.esi.toFixed(2)}</div>
      </span>
      ${p.habitable_zone ? '<span class="hz-dot" title="Inside Habitable Zone"></span>' : ""}
    `;
    card.onclick = () => selectPlanet(p.id);
    planetListEl.appendChild(card);
  });
}

function drawTransitCurve(transit) {
  const ctx = transitCanvas.getContext("2d");
  const W = transitCanvas.width;
  const H = transitCanvas.height;
  ctx.clearRect(0, 0, W, H);

  const pts = transit.points || [];
  if (!pts.length) return;

  const minFlux = Math.min(...pts.map((p) => p.flux));
  const pad = Math.max(0.0005, (1.0 - minFlux) * 0.28);
  const yMin = minFlux - pad;
  const yMax = 1.0 + pad * 0.35;

  // Grid lines
  ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const y = (H / 4) * i;
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(W - 10, y);
    ctx.stroke();
  }

  // Curve Path
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    const x = 14 + ((pt.phase + 1.0) / 2.0) * (W - 28);
    const y = 14 + ((yMax - pt.flux) / (yMax - yMin)) * (H - 28);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Fill under curve
  ctx.lineTo(W - 14, H - 10);
  ctx.lineTo(14, H - 10);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 12, 0, H);
  grad.addColorStop(0, "rgba(56, 189, 248, 0.28)");
  grad.addColorStop(1, "rgba(56, 189, 248, 0.0)");
  ctx.fillStyle = grad;
  ctx.fill();

  transitDepthEl.textContent = `ΔFlux: ${transit.depth_pct.toFixed(3)}%`;
}

function renderInspector(planet) {
  const c = planet.computed;
  topPlanetName.textContent = planet.name;
  topStarName.textContent = `${planet.star_name} (${planet.distance_ly} ly)`;

  heroBadge.textContent = planet.badge;
  heroName.textContent = planet.name;
  heroMeta.textContent = `${planet.star_type} • ${planet.discovery_year} (${planet.discovery_method})`;

  // ESI Radial Gauge
  const circ = 2 * Math.PI * 26; // 163.36
  esiValue.textContent = c.esi.toFixed(2);
  esiRing.style.strokeDashoffset = (circ * (1 - c.esi)).toFixed(1);
  esiRing.style.stroke = c.esi >= 0.7 ? "#2dd4bf" : c.esi >= 0.45 ? "#fbbf24" : "#fb7185";

  summaryEl.textContent = planet.summary;

  metricsGridEl.innerHTML = [
    ["Equilibrium Temp", `${Math.round(planet.eq_temp_k)} K (${c.eq_temp_c}°C)`],
    ["Surface Gravity", `${c.gravity_g} g`],
    ["Radius", `${planet.radius_earth} R⊕ (${c.radius_km.toLocaleString()} km)`],
    ["Orbital Period", `${planet.orbital_period_days} days`],
    ["Escape Velocity", `${c.escape_velocity_kms} km/s`],
    ["Distance", `${planet.distance_ly} ly`],
  ]
    .map(
      ([k, v]) =>
        `<div class="metric-box"><div class="k">${k}</div><div class="v">${v}</div></div>`
    )
    .join("");

  // Atmosphere spectrograph
  const atmoEntries = Object.entries(planet.atmosphere || {});
  atmoBarEl.innerHTML = atmoEntries
    .map(
      ([gas, pct]) =>
        `<div class="atmo-seg" style="width:${pct}%; background:${ATMO_COLORS[gas] || "#64748b"}" title="${gas}: ${pct}%"></div>`
    )
    .join("");
  atmoLegendEl.innerHTML = atmoEntries
    .map(
      ([gas, pct]) =>
        `<span class="atmo-item"><span class="atmo-dot" style="background:${ATMO_COLORS[gas] || "#64748b"}"></span>${gas} ${pct}%</span>`
    )
    .join("");

  highlightsEl.innerHTML = (planet.highlights || []).map((h) => `<li>${h}</li>`).join("");

  starProfileEl.innerHTML = `
    <div class="row-between">
      <strong>${planet.star_name}</strong>
      <span class="mono-accent">${planet.star_temp_k} K</span>
    </div>
    <div class="muted-small" style="margin-top:4px;">
      ${planet.star_type} • Radius ${planet.star_radius_sun} R☉ • Orbit ${planet.semi_major_axis_au} AU
    </div>
  `;

  travelListEl.innerHTML = (c.travel_times || [])
    .map(
      (t) =>
        `<div class="travel-row"><span>${t.craft}</span><span class="dur">${t.duration}</span></div>`
    )
    .join("");

  if (planet.transit) {
    drawTransitCurve(planet.transit);
  }
}

async function selectPlanet(planetId) {
  activePlanetId = planetId;
  renderCatalog();
  const res = await fetch(`/api/exoplanets/${encodeURIComponent(planetId)}`);
  if (!res.ok) return;
  const planet = await res.json();
  renderInspector(planet);
  if (spaceScene) {
    spaceScene.applyPlanet(planet);
  }
}

async function runForge(applyToScene = true) {
  const mass = parseFloat(forgeMass.value);
  const radius = parseFloat(forgeRadius.value);
  const orbit = parseFloat(forgeOrbit.value);
  const starTemp = parseFloat(forgeStar.value);

  document.getElementById("forge-mass-val").textContent = mass.toFixed(1);
  document.getElementById("forge-radius-val").textContent = radius.toFixed(1);
  document.getElementById("forge-orbit-val").textContent = orbit.toFixed(2);
  document.getElementById("forge-star-val").textContent = `${starTemp}`;

  const res = await fetch("/api/forge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mass_earth: mass,
      radius_earth: radius,
      orbit_au: orbit,
      star_temp_k: starTemp,
    }),
  });
  if (!res.ok) return;
  const sim = await res.json();

  forgeResultsEl.innerHTML = `
    <div class="forge-class">${sim.classification} ${sim.in_habitable_zone ? "• IN HABITABLE ZONE" : ""}</div>
    <div>Temp: <b class="mono-accent">${sim.eq_temp_k} K</b> (${sim.eq_temp_c}°C)</div>
    <div>Gravity: <b class="mono-accent">${sim.gravity_g} g</b></div>
    <div>ESI Score: <b class="mono-accent">${sim.esi.toFixed(2)}</b></div>
    <div>Year: <b class="mono-accent">${sim.orbital_period_days} d</b></div>
    <div>Escape Vel: <b class="mono-accent">${sim.escape_velocity_kms} km/s</b></div>
    <div>HZ Band: <b class="mono-accent">${sim.hz_range_au[0]}–${sim.hz_range_au[1]} AU</b></div>
  `;

  if (applyToScene && spaceScene) {
    topPlanetName.textContent = "Custom Forge World";
    topStarName.textContent = `${starTemp} K Star (${orbit.toFixed(2)} AU)`;
    spaceScene.applyPlanet({
      id: `forge-${sim.category}`,
      name: sim.classification,
      category: sim.category,
      radius_earth: radius,
      semi_major_axis_au: orbit,
      orbital_period_days: sim.orbital_period_days,
      habitable_zone: sim.in_habitable_zone,
      tidally_locked: orbit < 0.15,
      has_rings: sim.has_rings,
      ring_scale: sim.has_rings ? 2.4 : 0.0,
      star_color: sim.star_color,
      moons: radius > 1.5 ? 1 : 0,
      shader_colors: FORGE_PRESETS[sim.category],
    });
  }
}

function wireEvents() {
  searchInput.addEventListener("input", renderCatalog);

  filterPillsEl.querySelectorAll(".filter-pill").forEach((btn) => {
    btn.onclick = () => {
      activeFilter = btn.dataset.filter;
      filterPillsEl.querySelectorAll(".filter-pill").forEach((b) =>
        b.classList.toggle("active", b === btn)
      );
      renderCatalog();
    };
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) =>
        b.classList.toggle("active", b === btn)
      );
      document.querySelectorAll(".tab-pane").forEach((pane) =>
        pane.classList.toggle("active", pane.id === `tab-${target}`)
      );
      if (target === "forge") {
        runForge(true);
      }
    };
  });

  btnViewOrbit.onclick = () => {
    btnViewOrbit.classList.add("active");
    btnViewSystem.classList.remove("active");
    spaceScene?.setViewMode("orbit");
  };

  btnViewSystem.onclick = () => {
    btnViewSystem.classList.add("active");
    btnViewOrbit.classList.remove("active");
    spaceScene?.setViewMode("system");
  };

  btnAutoRotate.onclick = () => {
    autoRotate = !autoRotate;
    btnAutoRotate.classList.toggle("active", autoRotate);
    spaceScene?.setAutoRotate(autoRotate);
  };

  const toggleCinema = () => {
    const active = document.body.classList.toggle("cinema-mode");
    btnExitCinema.classList.toggle("hidden", !active);
  };
  btnCinema.onclick = toggleCinema;
  btnExitCinema.onclick = toggleCinema;

  btnSnapshot.onclick = () => {
    if (!spaceScene) return;
    const link = document.createElement("a");
    link.download = `exo-atlas-${activePlanetId}-${Date.now()}.png`;
    link.href = spaceScene.capturePNG();
    link.click();
  };

  [forgeMass, forgeRadius, forgeOrbit, forgeStar].forEach((input) => {
    input.addEventListener("input", () => {
      clearTimeout(forgeTimer);
      forgeTimer = setTimeout(() => runForge(true), 60);
    });
  });
  btnResetForge.onclick = () => runForge(true);

  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (e.key.toLowerCase() === "h") toggleCinema();
    if (e.key.toLowerCase() === "s") btnSnapshot.click();
  });
}

async function init() {
  try {
    spaceScene = new SpaceScene(canvas);
  } catch (err) {
    webglBanner.textContent =
      "3D WebGL initialization failed. Ensure WebGL is enabled and Three.js CDN is reachable.";
    webglBanner.classList.remove("hidden");
    console.error(err);
  }

  wireEvents();
  const res = await fetch("/api/exoplanets");
  const data = await res.json();
  allPlanets = data.exoplanets || [];
  renderCatalog();
  if (allPlanets.length) {
    await selectPlanet(allPlanets[0].id);
  }
}

init();
