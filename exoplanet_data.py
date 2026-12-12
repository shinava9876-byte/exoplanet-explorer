"""Curated exoplanet catalog and Python astrophysics calculation engine.

Provides realistic orbital, thermal, habitability (ESI), transit light-curve,
and interstellar travel calculations for the 3D Exoplanet Explorer.
"""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass
from typing import Any


AU_TO_KM = 149_597_870.7
LY_TO_KM = 9.4607e12
SOLAR_LUMINOSITY_TEMP = 5778.0  # K
EARTH_RADIUS_KM = 6371.0
EARTH_TEMP_K = 288.0


@dataclass(frozen=True)
class Exoplanet:
    """Scientifically grounded exoplanet profile + 3D shader visual preset."""

    id: str
    name: str
    system: str
    category: str  # terrestrial, lava, hot_jupiter, ringed, hycean
    badge: str
    discovery_year: int
    discovery_method: str
    distance_ly: float
    radius_earth: float
    mass_earth: float
    orbital_period_days: float
    semi_major_axis_au: float
    eq_temp_k: float
    star_name: str
    star_type: str
    star_temp_k: float
    star_radius_sun: float
    star_color: str
    habitable_zone: bool
    tidally_locked: bool
    has_rings: bool
    ring_scale: float
    moons: int
    atmosphere: dict[str, int]
    summary: str
    highlights: list[str]
    shader_colors: dict[str, str]


EXOPLANETS: list[Exoplanet] = [
    Exoplanet(
        id="trappist-1e",
        name="TRAPPIST-1e",
        system="TRAPPIST-1",
        category="terrestrial",
        badge="Habitable Zone Jewel",
        discovery_year=2017,
        discovery_method="Transit",
        distance_ly=40.7,
        radius_earth=0.92,
        mass_earth=0.69,
        orbital_period_days=6.10,
        semi_major_axis_au=0.029,
        eq_temp_k=251.0,
        star_name="TRAPPIST-1",
        star_type="M8V Ultra-Cool Red Dwarf",
        star_temp_k=2566.0,
        star_radius_sun=0.119,
        star_color="#ff4d36",
        habitable_zone=True,
        tidally_locked=True,
        has_rings=False,
        ring_scale=0.0,
        moons=0,
        atmosphere={"N2": 68, "CO2": 22, "H2O": 8, "Ar": 2},
        summary=(
            "Fourth of seven Earth-sized worlds orbiting an ultra-cool red dwarf. "
            "With an iron-rich core and temperate insolation, it is one of the strongest "
            "candidates for liquid surface oceans."
        ),
        highlights=[
            "Tidally locked: perpetual sunset twilight belt between day & night hemispheres",
            "6 other sibling Earth-sized planets visible as large disks in its crimson sky",
            "Active JWST transmission spectroscopy target",
        ],
        shader_colors={
            "ocean": "#0a2e5c",
            "land": "#2f6b4f",
            "highland": "#8c6d53",
            "ice": "#dbeafe",
            "atmosphere": "#38bdf8",
        },
    ),
    Exoplanet(
        id="kepler-186f",
        name="Kepler-186f",
        system="Kepler-186",
        category="terrestrial",
        badge="First Earth-Size HZ World",
        discovery_year=2014,
        discovery_method="Transit",
        distance_ly=579.0,
        radius_earth=1.17,
        mass_earth=1.44,
        orbital_period_days=129.9,
        semi_major_axis_au=0.432,
        eq_temp_k=188.0,
        star_name="Kepler-186",
        star_type="M1V Red Dwarf",
        star_temp_k=3755.0,
        star_radius_sun=0.523,
        star_color="#ff7b47",
        habitable_zone=True,
        tidally_locked=False,
        has_rings=False,
        ring_scale=0.0,
        moons=1,
        atmosphere={"N2": 62, "CO2": 28, "H2O": 7, "CH4": 3},
        summary=(
            "The historic first Earth-sized planet confirmed inside the habitable zone of "
            "another star. Receiving about one-third of Earth's sunlight, a dense CO2 "
            "greenhouse could keep its oceans liquid."
        ),
        highlights=[
            "Orbits at the outer edge of a warm K/M-dwarf habitable zone",
            "Photosynthetic flora here might evolve dark red or black leaves to absorb red light",
            "130-day year with gentle stellar flares",
        ],
        shader_colors={
            "ocean": "#0d3b66",
            "land": "#7a3b3b",
            "highland": "#b5654b",
            "ice": "#f1f5f9",
            "atmosphere": "#fb923c",
        },
    ),
    Exoplanet(
        id="proxima-b",
        name="Proxima Centauri b",
        system="Alpha Centauri",
        category="terrestrial",
        badge="Nearest Exoplanet",
        discovery_year=2016,
        discovery_method="Radial Velocity",
        distance_ly=4.24,
        radius_earth=1.07,
        mass_earth=1.07,
        orbital_period_days=11.19,
        semi_major_axis_au=0.0485,
        eq_temp_k=234.0,
        star_name="Proxima Centauri",
        star_type="M5.5Ve Flare Red Dwarf",
        star_temp_k=3042.0,
        star_radius_sun=0.154,
        star_color="#ff5740",
        habitable_zone=True,
        tidally_locked=True,
        has_rings=False,
        ring_scale=0.0,
        moons=0,
        atmosphere={"N2": 58, "CO2": 30, "H2O": 10, "O2": 2},
        summary=(
            "Our closest exoplanetary neighbor at just 4.24 light-years away. Orbiting "
            "within Proxima's habitable zone, it endures intense stellar flares that sculpt "
            "its magnetic shield and atmosphere."
        ),
        highlights=[
            "Prime destination for future Breakthrough Starshot laser-sail probes",
            "Alpha Centauri A & B shine brightly in its sky like twin evening stars",
            "Eyeball-world climate: permanent sub-stellar ocean ringed by glacier sheets",
        ],
        shader_colors={
            "ocean": "#0e4d64",
            "land": "#4a5d4e",
            "highland": "#7f6a58",
            "ice": "#e2e8f0",
            "atmosphere": "#60a5fa",
        },
    ),
    Exoplanet(
        id="55-cancri-e",
        name="55 Cancri e (Janssen)",
        system="55 Cancri",
        category="lava",
        badge="Molten Super-Earth",
        discovery_year=2004,
        discovery_method="Radial Velocity",
        distance_ly=41.0,
        radius_earth=1.88,
        mass_earth=7.99,
        orbital_period_days=0.74,
        semi_major_axis_au=0.0154,
        eq_temp_k=1958.0,
        star_name="55 Cancri A",
        star_type="G8V Yellow Dwarf",
        star_temp_k=5172.0,
        star_radius_sun=0.943,
        star_color="#ffd166",
        habitable_zone=False,
        tidally_locked=True,
        has_rings=False,
        ring_scale=0.0,
        moons=0,
        atmosphere={"CO": 42, "CO2": 34, "SiO": 18, "Na": 6},
        summary=(
            "A carbon-rich super-Earth whipping around its sun-like star every 17.7 hours. "
            "Scorched above 2,400 K on its dayside, oceans of molten silicate magma glow "
            "across fractured crust."
        ),
        highlights=[
            "One year lasts less than 18 Earth hours",
            "Carbon-rich interior theorized to harbor massive diamond mantle layers",
            "JWST detected a volatile-rich secondary atmosphere above its magma ocean",
        ],
        shader_colors={
            "crust": "#1a1418",
            "lava": "#ff5500",
            "core": "#fde047",
            "atmosphere": "#fb7185",
        },
    ),
    Exoplanet(
        id="hd-189733b",
        name="HD 189733 b",
        system="HD 189733",
        category="hot_jupiter",
        badge="Glass-Storm Giant",
        discovery_year=2005,
        discovery_method="Transit",
        distance_ly=64.5,
        radius_earth=12.6,
        mass_earth=359.0,
        orbital_period_days=2.22,
        semi_major_axis_au=0.031,
        eq_temp_k=1201.0,
        star_name="HD 189733 A",
        star_type="K1.5V Orange Dwarf",
        star_temp_k=5052.0,
        star_radius_sun=0.805,
        star_color="#ffb347",
        habitable_zone=False,
        tidally_locked=True,
        has_rings=False,
        ring_scale=0.0,
        moons=0,
        atmosphere={"H2": 76, "He": 18, "SiO2": 4, "H2O": 2},
        summary=(
            "Deep azure-cobalt gas giant famous for its terrifying weather: supersonic winds "
            "exceeding 8,700 km/h hurl clouds of molten silicate glass horizontally through "
            "a blazing stratosphere."
        ),
        highlights=[
            "Cobalt hue caused by silicate particles scattering blue light",
            "First exoplanet to have a thermal weather map and true visible color measured",
            "Winds scream at 7× the speed of sound",
        ],
        shader_colors={
            "band_a": "#1d4ed8",
            "band_b": "#0ea5e9",
            "storm": "#e0f2fe",
            "atmosphere": "#38bdf8",
        },
    ),
    Exoplanet(
        id="j1407b",
        name="1SWASP J1407 b",
        system="V1400 Centauri",
        category="ringed",
        badge="Super-Saturn Ring System",
        discovery_year=2012,
        discovery_method="Transit",
        distance_ly=434.0,
        radius_earth=15.0,
        mass_earth=6350.0,
        orbital_period_days=3725.0,
        semi_major_axis_au=3.9,
        eq_temp_k=950.0,
        star_name="V1400 Centauri",
        star_type="K5IV Young Pre-Main Sequence",
        star_temp_k=4400.0,
        star_radius_sun=0.96,
        star_color="#ff9f43",
        habitable_zone=False,
        tidally_locked=False,
        has_rings=True,
        ring_scale=2.7,
        moons=2,
        atmosphere={"H2": 82, "He": 16, "CH4": 1, "NH3": 1},
        summary=(
            "Known as 'Super-Saturn,' this young substellar giant hosts a colossal ring disk "
            "200 times wider than Saturn's—spanning nearly 180 million kilometers with gaps "
            "carved by forming exomoons."
        ),
        highlights=[
            "If placed around Saturn, its rings would dominate Earth's night sky brighter than the Moon",
            "Over 30 distinct ring bands separated by exomoon-carved gaps",
            "Captured via a dramatic 56-day complex transit eclipse",
        ],
        shader_colors={
            "band_a": "#b45309",
            "band_b": "#f59e0b",
            "storm": "#fef3c7",
            "ring_inner": "#fde68a",
            "ring_outer": "#93c5fd",
            "atmosphere": "#fbbf24",
        },
    ),
    Exoplanet(
        id="k2-18b",
        name="K2-18 b",
        system="K2-18",
        category="hycean",
        badge="Hycean Ocean Candidate",
        discovery_year=2015,
        discovery_method="Transit",
        distance_ly=124.0,
        radius_earth=2.61,
        mass_earth=8.63,
        orbital_period_days=32.94,
        semi_major_axis_au=0.143,
        eq_temp_k=255.0,
        star_name="K2-18",
        star_type="M2.5V Red Dwarf",
        star_temp_k=3457.0,
        star_radius_sun=0.445,
        star_color="#ff6b4a",
        habitable_zone=True,
        tidally_locked=False,
        has_rings=False,
        ring_scale=0.0,
        moons=1,
        atmosphere={"H2": 72, "He": 14, "CH4": 9, "CO2": 5},
        summary=(
            "A sub-Neptune in the habitable zone proposed to be a 'Hycean' world—a planet "
            "covered by a global deep liquid ocean beneath a hydrogen-rich atmosphere."
        ),
        highlights=[
            "JWST revealed clear carbon-bearing molecules: methane and carbon dioxide",
            "Bridges the gap between rocky Super-Earths and mini-Neptunes",
            "2.6× Earth's radius with 8.6× Earth's mass",
        ],
        shader_colors={
            "ocean": "#0369a1",
            "clouds": "#bae6fd",
            "deep": "#0f172a",
            "atmosphere": "#2dd4bf",
        },
    ),
    Exoplanet(
        id="kelt-9b",
        name="KELT-9 b",
        system="KELT-9",
        category="hot_jupiter",
        badge="Ultra-Hot Star-Scorched",
        discovery_year=2017,
        discovery_method="Transit",
        distance_ly=670.0,
        radius_earth=21.2,
        mass_earth=915.0,
        orbital_period_days=1.48,
        semi_major_axis_au=0.0346,
        eq_temp_k=4050.0,
        star_name="KELT-9",
        star_type="A0V Blue-White Giant",
        star_temp_k=10170.0,
        star_radius_sun=2.362,
        star_color="#93c5fd",
        habitable_zone=False,
        tidally_locked=True,
        has_rings=False,
        ring_scale=0.0,
        moons=0,
        atmosphere={"H": 78, "Fe": 11, "Ti": 6, "Mg": 5},
        summary=(
            "The hottest known gas giant—hotter than many red dwarf stars. Intense UV "
            "radiation from its blazing 10,170 K blue-white star rips apart molecules into "
            "vaporized iron and titanium."
        ),
        highlights=[
            "Dayside reaches ~4,600 K, glowing visibly incandescent purple-orange",
            "Atmosphere contains gaseous iron and titanium atoms",
            "Boils off a comet-like tail of hydrogen into space",
        ],
        shader_colors={
            "band_a": "#9333ea",
            "band_b": "#f97316",
            "storm": "#fef08a",
            "atmosphere": "#c084fc",
        },
    ),
]


EXOPLANET_MAP: dict[str, Exoplanet] = {p.id: p for p in EXOPLANETS}


def compute_gravity_g(mass_earth: float, radius_earth: float) -> float:
    """Compute surface gravity relative to Earth (g = M / R^2)."""
    return mass_earth / max(radius_earth * radius_earth, 0.04)


def compute_density_earth(mass_earth: float, radius_earth: float) -> float:
    """Compute mean density relative to Earth (rho = M / R^3)."""
    return mass_earth / max(radius_earth ** 3, 0.008)


def compute_escape_velocity_kms(mass_earth: float, radius_earth: float) -> float:
    """Compute surface escape velocity in km/s (Earth = 11.186 km/s)."""
    return 11.186 * math.sqrt(max(mass_earth, 0.01) / max(radius_earth, 0.1))


def compute_esi(radius_earth: float, density_earth: float, esc_vel_earth: float, eq_temp_k: float) -> float:
    """Compute the Earth Similarity Index (0.00 to 1.00) using standard weighted terms."""
    def term(val: float, ref: float, weight: float) -> float:
        ratio = abs(val - ref) / max(val + ref, 1e-6)
        return max(0.0, 1.0 - ratio) ** weight

    esi_r = term(radius_earth, 1.0, 0.57)
    esi_d = term(density_earth, 1.0, 1.07)
    esi_v = term(esc_vel_earth, 1.0, 0.70)
    esi_t = term(eq_temp_k, EARTH_TEMP_K, 5.58)
    return round((esi_r * esi_d * esi_v * esi_t) ** 0.25, 3)


def compute_travel_times(distance_ly: float) -> list[dict[str, str]]:
    """Calculate realistic & sci-fi interstellar travel times."""
    dist_km = distance_ly * LY_TO_KM
    vehicles = [
        ("Parker Solar Probe", 191.0),       # km/s (~687,000 km/h)
        ("Voyager 1", 17.0),                 # km/s
        ("Starshot Laser Sail (0.2c)", 59_958.5),
        ("Speed of Light (1.0c)", 299_792.458),
    ]
    results: list[dict[str, str]] = []
    sec_per_year = 365.25 * 86400.0
    for name, speed_kms in vehicles:
        years = (dist_km / speed_kms) / sec_per_year
        if years >= 1_000_000:
            fmt = f"{years / 1_000_000:.2f}M yrs"
        elif years >= 1_000:
            fmt = f"{years:,.0f} yrs"
        else:
            fmt = f"{years:.1f} yrs"
        results.append({"craft": name, "duration": fmt})
    return results


def compute_transit_curve(planet: Exoplanet, points: int = 80) -> dict[str, Any]:
    """Generate a synthetic photometric transit light curve with limb darkening."""
    # Convert Earth radii to Solar radii (1 R_sun ≈ 109.1 R_earth)
    rp_over_rs = (planet.radius_earth / 109.1) / max(planet.star_radius_sun, 0.08)
    depth = min(0.18, rp_over_rs * rp_over_rs)
    curve: list[dict[str, float]] = []

    for i in range(points):
        phase = -1.0 + 2.0 * (i / (points - 1))  # -1.0 .. +1.0
        # Transit window between phase -0.45 and +0.45
        if abs(phase) >= 0.45:
            flux = 1.0
        else:
            u = abs(phase) / 0.45
            # Smooth quadratic limb-darkening ingress/egress shape
            limb = math.sqrt(max(0.0, 1.0 - u * u))
            flux = 1.0 - depth * (0.35 + 0.65 * limb)
        curve.append({"phase": round(phase, 3), "flux": round(flux, 6)})

    return {
        "depth_ppm": round(depth * 1_000_000, 1),
        "depth_pct": round(depth * 100.0, 4),
        "points": curve,
    }


def enrich_planet(planet: Exoplanet) -> dict[str, Any]:
    """Attach computed astrophysics metrics to a planet record."""
    data = asdict(planet)
    grav = compute_gravity_g(planet.mass_earth, planet.radius_earth)
    dens = compute_density_earth(planet.mass_earth, planet.radius_earth)
    esc = compute_escape_velocity_kms(planet.mass_earth, planet.radius_earth)
    esi = compute_esi(planet.radius_earth, dens, esc / 11.186, planet.eq_temp_k)
    data["computed"] = {
        "gravity_g": round(grav, 2),
        "density_earth": round(dens, 2),
        "escape_velocity_kms": round(esc, 2),
        "eq_temp_c": round(planet.eq_temp_k - 273.15, 1),
        "esi": esi,
        "radius_km": round(planet.radius_earth * EARTH_RADIUS_KM),
        "travel_times": compute_travel_times(planet.distance_ly),
    }
    return data


def simulate_custom_planet(
    mass_earth: float,
    radius_earth: float,
    orbit_au: float,
    star_temp_k: float,
) -> dict[str, Any]:
    """Compute real-time astrophysics & classify a user-forged exoplanet."""
    mass_earth = max(0.1, min(3000.0, mass_earth))
    radius_earth = max(0.3, min(25.0, radius_earth))
    orbit_au = max(0.01, min(10.0, orbit_au))
    star_temp_k = max(2400.0, min(11000.0, star_temp_k))

    # Approximate main-sequence stellar luminosity L/L_sun ~ (T/T_sun)^4 * R*^2
    if star_temp_k < 3800:
        star_radius = 0.25 + (star_temp_k - 2400.0) / 4000.0
    elif star_temp_k < 6500:
        star_radius = 0.60 + (star_temp_k - 3800.0) / 4945.0
    else:
        star_radius = 1.146 + (star_temp_k - 6500.0) / 3500.0

    lum = ((star_temp_k / SOLAR_LUMINOSITY_TEMP) ** 4) * (star_radius ** 2)
    # Equilibrium temperature assuming Bond albedo A = 0.3
    eq_temp_k = 278.5 * (lum ** 0.25) / math.sqrt(orbit_au)

    grav = compute_gravity_g(mass_earth, radius_earth)
    dens = compute_density_earth(mass_earth, radius_earth)
    esc = compute_escape_velocity_kms(mass_earth, radius_earth)
    esi = compute_esi(radius_earth, dens, esc / 11.186, eq_temp_k)

    # Habitable zone boundaries (conservative scaling by sqrt(L))
    hz_inner = 0.95 * math.sqrt(lum)
    hz_outer = 1.67 * math.sqrt(lum)
    in_hz = hz_inner <= orbit_au <= hz_outer

    # Kepler's 3rd Law orbital period in Earth days (approximate M* ~ R*^1.1)
    star_mass = max(0.1, star_radius ** 1.1)
    period_days = 365.25 * math.sqrt((orbit_au ** 3) / star_mass)

    if radius_earth >= 6.0:
        category = "ringed" if orbit_au > 1.2 else "hot_jupiter"
        label = "Ringed Gas Giant" if category == "ringed" else "Hot Gas Giant"
    elif eq_temp_k > 1100.0:
        category = "lava"
        label = "Molten Lava World"
    elif radius_earth > 1.75:
        category = "hycean"
        label = "Hycean / Sub-Neptune"
    else:
        category = "terrestrial"
        label = "Temperate Rocky World" if in_hz else ("Frozen Ice World" if eq_temp_k < 210 else "Scorched Rocky World")

    if star_temp_k < 3800:
        star_color = "#ff5a3c"
    elif star_temp_k < 5300:
        star_color = "#ffb347"
    elif star_temp_k < 6500:
        star_color = "#fff3b0"
    else:
        star_color = "#93c5fd"

    return {
        "classification": label,
        "category": category,
        "in_habitable_zone": in_hz,
        "hz_range_au": [round(hz_inner, 3), round(hz_outer, 3)],
        "eq_temp_k": round(eq_temp_k, 1),
        "eq_temp_c": round(eq_temp_k - 273.15, 1),
        "gravity_g": round(grav, 2),
        "density_earth": round(dens, 2),
        "escape_velocity_kms": round(esc, 2),
        "orbital_period_days": round(period_days, 1),
        "esi": esi,
        "star_color": star_color,
        "star_radius_sun": round(star_radius, 2),
        "has_rings": category == "ringed",
    }
