# MCP Tool Layer (`backend/app/mcp_server.py`)

Exposes KisanMitra's deterministic agricultural tools over the official Model Context Protocol Python SDK (`FastMCP`):
- `get_farm_state(farm_id)`
- `get_weather_forecast(lat, lon)`
- `calculate_water_demand(area, et0, kc, rain, efficiency, unit)`
- `retrieve_agricultural_knowledge(question, locale, crop, district)`
- `compare_crop_rotations(current_crop, soil_type, season, irrigation_available)`

`mcp` remains an optional runtime (`uv run --with mcp python -m app.mcp_server`) so the core REST API stays lightweight.
