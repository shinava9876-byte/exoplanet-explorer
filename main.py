"""FastAPI backend for the 3D Exoplanet Explorer web application."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from exoplanet_data import (
    EXOPLANETS,
    EXOPLANET_MAP,
    compute_transit_curve,
    enrich_planet,
    simulate_custom_planet,
)


STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="Aetheria Exoplanet Explorer", version="1.0.0")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class ForgeRequest(BaseModel):
    """Parameters for real-time custom exoplanet simulation."""

    mass_earth: float = Field(default=1.2, ge=0.1, le=3000.0)
    radius_earth: float = Field(default=1.1, ge=0.3, le=25.0)
    orbit_au: float = Field(default=0.85, ge=0.01, le=10.0)
    star_temp_k: float = Field(default=5200.0, ge=2400.0, le=11000.0)


@app.get("/")
async def index() -> FileResponse:
    """Serve the 3D Exoplanet Explorer application."""
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
async def health() -> JSONResponse:
    """Service health check."""
    return JSONResponse({"status": "ok", "catalog_count": len(EXOPLANETS)})


@app.get("/api/exoplanets")
async def list_exoplanets(
    category: str | None = Query(default=None),
    habitable_only: bool = Query(default=False),
) -> JSONResponse:
    """Return enriched exoplanet catalog with optional filtering."""
    items = EXOPLANETS
    if category and category != "all":
        items = [p for p in items if p.category == category]
    if habitable_only:
        items = [p for p in items if p.habitable_zone]
    return JSONResponse({"exoplanets": [enrich_planet(p) for p in items]})


@app.get("/api/exoplanets/{planet_id}")
async def get_exoplanet(planet_id: str) -> JSONResponse:
    """Return detailed telemetry and transit light curve for one exoplanet."""
    planet = EXOPLANET_MAP.get(planet_id)
    if planet is None:
        raise HTTPException(status_code=404, detail="Exoplanet not found")
    payload: dict[str, Any] = enrich_planet(planet)
    payload["transit"] = compute_transit_curve(planet)
    return JSONResponse(payload)


@app.post("/api/forge")
async def forge_planet(req: ForgeRequest) -> JSONResponse:
    """Compute astrophysics & 3D shader class for a custom-forged exoplanet."""
    result = simulate_custom_planet(
        mass_earth=req.mass_earth,
        radius_earth=req.radius_earth,
        orbit_au=req.orbit_au,
        star_temp_k=req.star_temp_k,
    )
    return JSONResponse(result)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8060)
