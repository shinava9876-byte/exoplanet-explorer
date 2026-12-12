"""Tests for the EXO-ATLAS 3D Exoplanet Explorer backend and physics engine."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from fastapi.testclient import TestClient

from exoplanet_data import (
    EXOPLANETS,
    compute_esi,
    compute_gravity_g,
    compute_transit_curve,
    simulate_custom_planet,
)
from main import app


class AstrophysicsTests(unittest.TestCase):
    """Verify Earth Similarity Index, gravity, transit curves, and Planet Forge math."""

    def test_earth_baseline_esi_and_gravity(self) -> None:
        self.assertAlmostEqual(compute_gravity_g(1.0, 1.0), 1.0, places=3)
        esi = compute_esi(1.0, 1.0, 1.0, 288.0)
        self.assertAlmostEqual(esi, 1.0, places=3)

    def test_transit_light_curve_has_dip(self) -> None:
        trappist = EXOPLANETS[0]
        curve = compute_transit_curve(trappist, points=61)
        self.assertGreater(curve["depth_ppm"], 0.0)
        fluxes = [pt["flux"] for pt in curve["points"]]
        self.assertEqual(fluxes[0], 1.0)
        self.assertLess(min(fluxes), 1.0)

    def test_forge_classification_variants(self) -> None:
        temperate = simulate_custom_planet(1.0, 1.0, 1.0, 5778.0)
        self.assertEqual(temperate["category"], "terrestrial")
        self.assertTrue(temperate["in_habitable_zone"])

        lava = simulate_custom_planet(2.5, 1.3, 0.015, 5800.0)
        self.assertEqual(lava["category"], "lava")

        ringed = simulate_custom_planet(300.0, 11.0, 2.5, 5000.0)
        self.assertEqual(ringed["category"], "ringed")
        self.assertTrue(ringed["has_rings"])


class ExoplanetAPITests(unittest.TestCase):
    """Verify FastAPI REST routes for catalog, details, and Planet Forge."""

    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_index_and_health(self) -> None:
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("EXO-ATLAS", res.text)

        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["catalog_count"], len(EXOPLANETS))

    def test_catalog_and_filters(self) -> None:
        res = self.client.get("/api/exoplanets?habitable_only=true")
        self.assertEqual(res.status_code, 200)
        items = res.json()["exoplanets"]
        self.assertGreaterEqual(len(items), 3)
        self.assertTrue(all(p["habitable_zone"] for p in items))

    def test_planet_detail_and_404(self) -> None:
        res = self.client.get("/api/exoplanets/j1407b")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["has_rings"])
        self.assertIn("transit", data)

        missing = self.client.get("/api/exoplanets/pluto-999")
        self.assertEqual(missing.status_code, 404)

    def test_forge_endpoint(self) -> None:
        res = self.client.post(
            "/api/forge",
            json={"mass_earth": 5.0, "radius_earth": 2.2, "orbit_au": 0.2, "star_temp_k": 3600},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["category"], "hycean")
        self.assertIn("esi", body)


if __name__ == "__main__":
    unittest.main()
