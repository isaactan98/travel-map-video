# 旅程地图影片 Travel map video

自己加国家、城市和地点，做出卫星地图飞线影片，在浏览器里直接导出 MP4（1:1、9:16、16:9）。没有后端，没有 API key。

## 本地运行

```bash
python3 -m http.server 8000
```

打开 http://localhost:8000 。要用支持 WebGL2 和 WebCodecs 的浏览器，例如新版 Chrome、Edge 或 Safari。

## 文件

| 文件 | 用途 |
| --- | --- |
| `index.html` | 页面和样式 |
| `engine.js` | 地球、镜头、交通工具、时间轴 |
| `app.js` | 编辑、搜索、预览、导出 |
| `countries.json` `cities.csv` `flags.webp` | 国界、地名、国旗 |
| `t/` | NASA 底图 |

## 数据来源

- 近景卫星图：EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)，CC BY-NC-SA 4.0，**只限非商业用途**，影片里的来源字要保留。服务器会限流，页面会自动排队重试。
- 底图：NASA Earth Observatory Blue Marble
- 国界：Natural Earth（公有领域）
- 地名：GeoNames（CC BY 4.0）
- 小地方搜索：Nominatim，© OpenStreetMap contributors
- 国旗：flag-icons（MIT）；MP4 封装：mp4-muxer（MIT）
