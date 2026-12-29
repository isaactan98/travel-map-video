# Travel map video

Add your own countries, cities and places, watch a satellite globe fly the route, and export an MP4 (1:1, 9:16 or 16:9) right in the browser. No backend and no API key.

Live: https://isaactan98.github.io/travel-map-video/

The interface is in English and Chinese. It follows the browser language, and the button at the top switches it.

## Run it locally

```bash
python3 -m http.server 8000
```

Open http://localhost:8000 in a browser with WebGL2 and WebCodecs, such as a recent Chrome, Edge or Safari.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page and styles |
| `engine.js` | Globe, camera, vehicles, timeline |
| `app.js` | Editor, search, preview, export, interface text (`TEXT`) |
| `countries.json`, `cities.csv`, `flags.webp` | Borders, place names, flags |
| `t/` | NASA base map |

## Data and licences

- Close-up satellite imagery: EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024), CC BY-NC-SA 4.0. **Non-commercial use only**, and the credit in the video has to stay. The server limits heavy use, so the page queues and retries.
- Base map: NASA Earth Observatory, Blue Marble
- Borders: Natural Earth (public domain)
- Place names: GeoNames (CC BY 4.0)
- Search for smaller places: Nominatim, © OpenStreetMap contributors
- Flags: flag-icons (MIT). MP4 packaging: mp4-muxer (MIT)

## 中文

自己加国家、城市和地点，做出卫星地图飞线影片，在浏览器里直接导出 MP4。近景卫星图只限非商业用途，影片里的来源字要保留。
