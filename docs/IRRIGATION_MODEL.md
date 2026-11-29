# Irrigation Model (`backend/app/intelligence.py` & `twin.py`)

Implements the deterministic FAO-56 daily crop water demand comparison:

$$\text{Gross Litres} = \frac{\max(0,\; ET_0 \times K_c - P_{\text{eff}}) \times A_{\text{m}^2}}{\eta}$$

Where `1 mm` depth over `1 m²` equals `1 L`, `1 acre = 4046.8564224 m²`, `1 ha = 10,000 m²`, and `0 < η <= 1` represents application efficiency.

- Scenario comparisons (`POST /api/v1/scenarios` and `/farms/{fid}/scenarios/compare`) clearly display all assumptions and state that deep percolation and carry-over soil storage are excluded.
- Farm Digital Twin `water_budget` reconciles 7-day estimated demand against farmer-logged irrigation events (`water_logs`).
