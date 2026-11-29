# Weather Integration (`backend/app/intelligence.py`)

- **Provider**: Real Open-Meteo Forecast API (`https://api.open-meteo.com/v1/forecast`, timezone `Asia/Kolkata`).
- **Variables**: 7-day daily `temperature_2m_max`, `precipitation_sum`, `et0_fao_evapotranspiration`; hourly `temperature_2m`, `relative_humidity_2m`, `precipitation_probability`, `wind_speed_10m`.
- **Caching & Freshness**:
  - Stored in both in-memory cache and persistent `weather_snapshots` table.
  - Reused as `cached` for 30 minutes (`1800s`).
  - Falls back as `stale` up to 24 hours (`86400s`) if Open-Meteo fails; suppresses daily advice when stale.
  - Raises `503 Weather provider unavailable` when no usable cache exists.
- **Provenance**: UI explicitly displays retrieval timestamp, source link, and clearly notes forecasts are gridded model estimates rather than on-farm sensors.
