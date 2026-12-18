# Victoria bouldering conditions

An interactive heat map of 32 bouldering areas around Greater Victoria and the Juan de Fuca coast. It scores each area from temperature, humidity, recent rain and (for beach spots) tide.

Open `index.html` in a browser. It is a single self-contained page; `relief.webp` is the terrain shading.

## Score (0 to 100)

score = dry rock × (0.55 × temperature + 0.45 × skin grip) × rock surface

- **Temperature, 55%:** full marks at 3 °C or colder (below 3 °C the page shows a cold-fingers warning). Warmer loses 1.5 points per degree to 20 °C, 2.5 per degree to 30 °C, then 4 per degree.
- **Skin grip, 45%:** how wet chalked fingers get. Sweat rises with temperature (half strength at 17 °C), dry air evaporates it, and skin soaks up water once humidity passes 60%. Wet skin slips on granite-type rock, costing up to 40%.
- **Rock surface, multiplier:** rock temperature is estimated as a 6-hour running average of air temperature, so it lags the air. When the rock is within 2 °C of the dew point it starts to get damp; at 1 °C or more below the dew point the score is halved. This catches humid mornings and warm fronts over cold rock.
- **Dry rock, multiplier:** if it rained in the last hour, the score is 0. Otherwise the rock needs 24 dry hours, plus 4 h per mm of rain in the past 3 days, up to 72 h.
- **Tide:** where the guide gives a cut-off, hours above it score 0. The cut-offs are Cordova Bay 1.6 m, Flea Beach 1.7 m, Green Cave 2.0 m and the Sombrio cave 2.7 m.

The skin and rock terms come from lab research on skin, rock and dew point; the thresholds are starting guesses to tune against real sessions.

## Refreshing the data

```
python3 pipeline/refresh.py
```

The script uses the standard library only. It rebuilds `index.html` and writes `pipeline/summary.json` with the best upcoming windows.

## Data sources

| What | Source |
|---|---|
| Observations, last 96 h, distance-weighted and elevation-adjusted | Environment Canada SWOB (`api.weather.gc.ca`) |
| Hourly forecast | MET Norway Locationforecast (`api.met.no`) |
| Tide predictions | Fisheries and Oceans Canada IWLS (`api-iwls.dfo-mpo.gc.ca`) |
| Coastline | OpenStreetMap simplified land polygons |
| Relief | AWS Terrain Tiles |
| Area list and locations | the Greater Victoria Bouldering guide. Some locations are estimated from the directions and are marked in the page. |
