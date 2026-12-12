# EXO-ATLAS 3D — Deep Space Exoplanet Explorer

A complete space-themed 3D interactive web application powered by a **Python + FastAPI** astrophysics backend and a **Three.js + custom GLSL WebGL** 3D observatory frontend.

## Highlights

- **Custom Procedural 3D Planet Models (GLSL Shaders)**:
  - **Terrestrial Worlds** (`TRAPPIST-1e`, `Kepler-186f`, `Proxima Centauri b`): FBM continents, specular ocean glint, polar/tidally locked nightside ice caps, drifting cloud sphere, and Fresnel atmospheric scattering.
  - **Molten Lava Super-Earth** (`55 Cancri e`): Fractured obsidian crust with pulsing incandescent magma rivers.
  - **Hot Jupiters & Ringed Super-Saturn** (`HD 189733 b`, `KELT-9 b`, `1SWASP J1407 b`): Turbulent zonal storm bands, Great Storm ovals, and multi-band translucent planetary rings with planet-shadow projection.
  - **Hycean Ocean World** (`K2-18 b`): Deep global ocean currents beneath swirling vapor clouds.
- **2 Camera Modes**:
  - **Planet Orbit**: Close-up 360° 3D inspection with orbiting exomoons and distant animated host star plasma.
  - **Star System**: Fly-back orbital mechanics view showing the exoplanet orbiting its host star alongside the green **Habitable Zone** ring.
- **Python Astrophysics Engine**:
  - Computes **Earth Similarity Index (ESI)**, surface gravity (`g`), escape velocity, photometric **Transit Light Curves** (quadratic limb darkening), and interstellar travel times.
  - **Interactive Planet Forge**: Adjust Mass, Radius, Orbital AU, and Star Temperature sliders to watch Python recalculate habitability while the 3D WebGL planet mutates live.

## Quickstart

From `c:\manikya\hacthon2026\BugArena`:

```powershell
.\.venv\Scripts\python.exe exoplanet-explorer\main.py
```

Then open **http://127.0.0.1:8060** in your browser.

## Run Tests

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s exoplanet-explorer -t exoplanet-explorer -v
```
