"""Optional Model Context Protocol (MCP) server exposing KisanMitra tools.

Requires the optional `mcp` Python package (`uv run --with mcp python -m app.mcp_server`).
"""

from .locales import Locale
from datetime import date
from typing import Literal

from sqlalchemy.orm import Session

from .agronomy import compute_crop_stage, plan_crop_rotation
from .db import cycles, engine, farms
from .intelligence import Scenario, forecast
from .knowledge import retrieve_passages
from .twin import build_farm_twin


def create_server():
    try:
        from mcp.server.fastmcp import FastMCP
    except ImportError as exc:
        raise RuntimeError(
            "Install the optional 'mcp' package to run the MCP server (e.g. uv run --with mcp python -m app.mcp_server)."
        ) from exc

    mcp = FastMCP("KisanMitra Agricultural Tools")

    @mcp.tool()
    def get_farm_state(farm_id: int) -> dict:
        """Read the current Digital Twin state for an authorized farm ID."""
        with Session(engine) as s:
            from sqlalchemy import select

            row = s.execute(select(farms).where(farms.c.id == farm_id)).mappings().first()
            if not row:
                return {"error": "Farm unavailable"}
            return build_farm_twin(s, dict(row), date.today())

    @mcp.tool()
    def get_weather_forecast(lat: float, lon: float) -> dict:
        """Retrieve real Open-Meteo 7-day forecast for coordinates."""
        return forecast(lat, lon)

    @mcp.tool()
    def calculate_water_demand(
        area: float,
        et0: float,
        kc: float,
        rain: float,
        efficiency: float = 0.8,
        unit: Literal["acre", "ha", "m2"] = "acre",
    ) -> dict:
        """Deterministic FAO-56 crop water demand calculation."""
        return Scenario(
            area=area, unit=unit, et0=et0, kc=kc, rain=rain, efficiency=efficiency
        ).calculate()

    @mcp.tool()
    def retrieve_agricultural_knowledge(
        question: str,
        locale: Locale = "en",
        crop: str = "*",
        district: str = "*",
    ) -> list[dict]:
        """Retrieve reviewed, source-attributed agricultural excerpts."""
        with Session(engine) as s:
            passages = retrieve_passages(question, locale, crop, district, date.today(), s=s)
            return [p.model_dump(mode="json") for p in passages]

    @mcp.tool()
    def compare_crop_rotations(
        current_crop: str,
        soil_type: str = "Loam",
        season: str = "rabi",
        irrigation_available: bool = True,
    ) -> dict:
        """Explore deterministic family-break crop rotation options."""
        return plan_crop_rotation(current_crop, soil_type, season, irrigation_available)

    return mcp


if __name__ == "__main__":
    create_server().run()
