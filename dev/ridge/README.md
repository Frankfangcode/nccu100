# 政大百年遊戲 ｜ 渡賢橋上山試走 01

從標題按「開始冒險」，由指南路步行到藝文中心和自強十舍路口，再沿原路回到正門。這個分支提供本機試玩，採用 [v2.15](https://github.com/wenzhotw/nccu100/commit/a890095a73e20aa0bd2e85057ad05156f74f4ed9) 原有角色、任務及存檔。

## 啟動

需要 Git、Node.js 24、npm、Python 3.8 以上與支援 WebGL 的瀏覽器。在新目錄執行下列命令。已下載分支的話，進入含有 package.json 的目錄，從 npm ci 開始。

```sh
git clone --single-branch --branch preview/uphill-01 https://github.com/Frankfangcode/nccu100.git nccu-uphill
cd nccu-uphill
npm ci
node dev/ridge/build.mjs
python3 -m http.server 18716 --bind 127.0.0.1 --directory dist/uphill
```

Windows 可將最後一行的 python3 改成 py -3。開啟 [本機遊戲](http://127.0.0.1:18716/)，確認標題顯示「上山試走 01」。結束時在終端機按 Ctrl+C。原來的 npm run dev 與 npm run build 仍使用原版入口。執行原版建置會清空 dist，之後請重跑上山版建置。

## 怎麼走

1. 用 WASD 或方向鍵移動，拖曳轉向，Shift 奔跑、E 互動。觸控操作用左下搖桿與右側拖曳。
2. 進正門，沿噴水池右側繞行。在四維堂前右轉，從四維堂與行政大樓間的車道左轉往校園深處。經過公車乘車處繼續直走。
3. 偏左過渡賢橋，沿雙黃線上山。右側可走進藝文中心前庭，接著回到雙黃線，過髮夾彎到自強十舍路口的折返牌。
4. 要續玩，請在戶外站穩至少三秒，使用同一瀏覽器及本機網址按「繼續冒險」。本機和正式站的存檔各自獨立。

上山路線只開放戶外。藝文中心以程式重建門廊、窗帶和柱列，十舍是簡化的入口。百年樓與銅像為路段提示。原公車仍然另通獨立的山上校區，步行不必搭車。新增場景會增加繪圖量，實際速度視裝置而定。

## 路線資料

* © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。本分支的道路衍生資料依 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 公開提供。[line.json](line.json) 是完整路線斷面，欄位為遊戲 X、Z、高度 Y、參考里程。前兩筆為遊戲接縫。路線經旋轉、縮尺、平滑，藝文前庭局部展平。
* 高程參考 [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)，以路面附近的低位取樣調整，遊戲高差縮至約 0.41 倍。[terrain.json](terrain.json) 是依路線和程序坡形塑造的草地高度，每格兩個遊戲單位。起點 X = −50、Z = −582，逐列增加 Z，逐欄增加 X。這些資料只供遊戲使用，不可據以導航。
* produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA&#59; all rights reserved.
* [畫面內的資料標示](credits.html) 可從標題頁開啟。道路資料授權不延伸至原有遊戲及其他素材。分支新增的門廊、正門、噴水池和路標均由程式繪製。

## 重跑測試

從儲存庫根目錄執行。瀏覽器測試預設啟動本機臨時伺服器，結果存入 test-results。若要對已開啟的本機遊戲測試，可設定環境變數 GAME_URL 為 http://127.0.0.1:18716/ 。

```sh
npm run check
npm test
node --test dev/ridge/line.test.mjs
node dev/ridge/build.mjs
npx playwright install chromium --only-shell
node dev/ridge/walk.mjs plain
node dev/ridge/walk.mjs plain touch
node dev/ridge/walk.mjs probe
node dev/ridge/walk.mjs touch
node dev/ridge/walk.mjs quest bus
```

* plain 使用無參數的標題入口與瀏覽器實時計時，走到正門後檢查自動存檔。touch 為 Chromium 觸控模擬。
* 完整往返測試從同一標題啟動，使用遊戲內建的 ?debug 讀取狀態。以鍵盤或搖桿移動、畫布拖曳轉向，逐步檢查連續性和接地。每步 50 毫秒，預設在檢查點繪圖，可另加 full 逐步繪圖。這項測試不衡量真機幀率。
* probe 在玩家往返之後，另用射線比對道路網格與高度函式，以兩種步長對路緣做碰撞測試。
* quest bus 新開一局，完成校長領圖、三個故事、回報與保留人形。到藝文前庭等自動存檔，關閉分頁再開新頁繼續，步行下山後才測原公車往返。
