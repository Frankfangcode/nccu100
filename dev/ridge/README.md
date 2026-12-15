# 政大百年遊戲 ｜ 電影感上山試走 02

從標題按「開始冒險」，從指南路走過渡賢橋，探訪國際大樓和藝文中心，經自強十舍走進原有的山上校區，再沿原路回到正門。這個版本以 [上山試走 01](https://github.com/Frankfangcode/nccu100/commit/1705930109903590545a7764d2b7879540cf10fa) 為基礎，沿用 [v2.15](https://github.com/wenzhotw/nccu100/commit/a890095a73e20aa0bd2e85057ad05156f74f4ed9) 原有角色、任務及存檔。

## 啟動

需要 Git、Node.js 24、npm、Python 3.8 以上與支援 WebGL 的瀏覽器。在新目錄執行下列命令。已下載分支的話，進入含有 package.json 的目錄，從 npm ci 開始。

```sh
git clone --single-branch --branch preview/uphill-cinematic-02 https://github.com/Frankfangcode/nccu100.git nccu-uphill
cd nccu-uphill
npm ci
node dev/ridge/build.mjs
python3 -m http.server 18716 --bind 127.0.0.1 --directory dist/uphill
```

Windows 可將最後一行的 python3 改成 py -3。開啟 [本機遊戲](http://127.0.0.1:18716/)，確認標題顯示「上山試走 02」。結束時在終端機按 Ctrl+C。原來的 npm run dev 與 npm run build 仍使用原版入口。執行原版建置會清空 dist，之後請重跑上山版建置。

## 怎麼走

1. 用 WASD 或方向鍵移動，拖曳轉向，Shift 奔跑、E 互動。觸控操作用左下搖桿與右側拖曳。
2. 進正門，沿噴水池右側繞行。在四維堂前右轉，從四維堂與行政大樓間的車道左轉往校園深處。經過公車乘車處繼續直走。
3. 偏左過渡賢橋，沿雙黃線上山。經過百年樓和白色格柵的季陶樓後，左邊是國際大樓，右邊是藝文中心。兩邊都有可走的前庭。沿階梯到入口後，轉身能看見對面建築。把視角往上拖可看清樓頂。
4. 回到雙黃線，經髮夾彎抵達自強十舍。沿黃色箭頭往前走，穿過「山上校區」路牌會短暫黑幕，進入原版山上校區的自強九舍、十舍路段。轉身穿過「環山一道・步行下山」標線即可回程。若要留在山上繼續探索，可從路牌兩側繞過。原山居站公車及日夜切換都保留。
5. 在前庭或山上校區站穩至少三秒，再用相同瀏覽器與網址按「繼續冒險」。02 將任務和位置存在獨立鍵 nccu100-save-cine02。若重開遊戲時仍在其他室內，沿用原遊戲最後一次安全落地的位置。

## 場景與部署

* 兩張圖的比例和原點不同。以兩邊參考的 OSM 道路 408359722 對位，沿路面切線保留相對朝向及橫向位置。轉場會按需建立原有 uphill-campus 場景。山上原有的校車上下車點不動。
* 依[校園導覽](https://bdmap.nccu.edu.tw/)、[接駁站序](https://oic.nccu.edu.tw/Post/866)和[校方建築介紹](credits.html)安排路段。國際大樓以紅磚白邊、地上六層、角窗與弧形露臺為主。季陶樓保留直排字與格柵，百年樓採四層簡化量體。新增建物只供外觀探索，沒有室內。各棟間距、尺寸、側背面及擋土銜接為遊戲近似。沒有匯入參考照片或地圖圖磚。
* 樹冠、窗面、磚縫、擋牆及山稜由程式製作。觸控裝置預設使用較少枝葉和窗框，配合原遊戲的行動畫質及動態調節。上山建置停用遊玩統計。
* 靜態成品在 dist/uphill，含 .nojekyll，使用相對路徑。部署至**全新專用**的 GitHub Pages 專案時，僅上傳此資料夾內的檔案到發佈根目錄，保持 assets 結構。不要複製來源倉庫的工作流程或網域設定。

## 路線資料

* © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。本分支的道路衍生資料依 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 公開提供。[line.json](line.json) 是完整路線斷面，欄位為遊戲 X、Z、高度 Y、參考里程。前兩筆為遊戲接縫。路線經旋轉、縮尺、平滑，藝文前庭局部展平。
* 高程參考 [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)，以路面附近的低位取樣調整，遊戲高差縮至約 0.41 倍。[terrain.json](terrain.json) 是依路線和程序坡形塑造的草地高度，每格兩個遊戲單位。起點 X = −50、Z = −582，逐列增加 Z，逐欄增加 X。這些資料只供遊戲使用，不可據以導航。
* produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA&#59; all rights reserved.
* [畫面內的資料標示](credits.html) 可從標題頁開啟。道路資料授權不延伸至原有遊戲及其他素材。分支新增的門廊、正門、噴水池和路標均由程式繪製。

## 重跑測試

從儲存庫根目錄執行。瀏覽器測試預設啟動本機臨時伺服器，掛載在 /nccu100-uphill-preview/ 子目錄，結果存入 test-results。若要對已開啟的本機遊戲測試，可設定環境變數 GAME_URL 為 http://127.0.0.1:18716/ 。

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
* 完整往返測試從同一標題啟動，使用遊戲內建的 ?debug 讀取狀態。以鍵盤或搖桿移動、畫布拖曳轉向，逐步檢查連續性和接地。跨區的相鄰幀另外記錄在 events.log 的 joint。以兩端標線為原點、相對地表為高度零點，逐項檢查橫向、縱向、離地高度、朝向、俯仰和黑幕半徑，並走到原版具名的自強十舍再走回。每步模擬 50 毫秒，預設在檢查點繪圖，可另加 full 逐步繪圖。這項測試不衡量真機幀率。
* probe 在玩家往返之後，另用射線比對道路網格與高度函式，以兩種步長對路緣做碰撞測試。
* quest bus 新開一局，完成校長領圖、三個故事、回報與保留人形。在藝文前庭及原山上校區分別等自動存檔，關閉分頁再開新頁繼續，步行下山後才測原公車往返。
