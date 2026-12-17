# Victoria bouldering conditions

An interactive heat map of 32 bouldering areas around Greater Victoria and the Juan de Fuca coast. It scores each area from temperature, humidity, recent rain and (for beach spots) tide.

Open `index.html` in a browser. It is a single self-contained page; `relief.webp` is the terrain shading.

## Score (0 to 100)

- **Temperature, 55%:** full marks at 3 °C. Colder loses 5 points per degree, warmer loses 7 points per degree.
- **Humidity, 45%:** full marks at 80% or below. Above that, each extra point costs 5.
- **Dry rock, multiplier:** if it rained in the last hour, the score is 0. Otherwise the rock needs 24 dry hours, plus 4 h per mm of rain in the past 3 days, up to 72 h.
- **Tide:** where the guide gives a cut-off, hours above it score 0. The cut-offs are Cordova Bay 1.6 m, Flea Beach 1.7 m, Green Cave 2.0 m and the Sombrio cave 2.7 m.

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
