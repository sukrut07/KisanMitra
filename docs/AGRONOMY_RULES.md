# Agronomy Rules (`backend/app/agronomy.py`)

- **Crop Stage Computation**: Calculates days-after-sowing (`DAS`) against crop cycle milestones (`sowing`, `germination`, `vegetative`, `flowering`, `fruiting`, `harvest_prep`) to select stage-appropriate FAO-56 `Kc`.
- **Climate-to-Action Rules**:
  - Forecast rain `>= 10 mm` within 48h triggers a deduplicated `forecast_change` alert and shifts pending `irrigation_review` tasks 2 days past the rain window, recording `calendar_revisions` with Open-Meteo evidence and any recent irrigation diary note.
  - Forecast max temp `>= 38 °C` triggers a deduplicated `weather_warning` heat-watch alert.
- **Crop Rotation**: Prioritizes botanical family breaks (e.g., rotating `Solanaceae` into `Fabaceae` or `Poaceae`), seasonal windows, soil texture, and water availability.
