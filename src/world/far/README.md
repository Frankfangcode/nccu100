# 遠看版：三張戶外地圖互相看得到

山下、山上教學區、宿舍區是三張分開的地圖，一次只畫一張。這裡讓玩家望向對面時，看到的是對面真正的房子、路、樹和地形，不是假背景。

## 檔案

| 檔案 | 做什麼 |
| --- | --- |
| `placement.js` | 三張地圖怎麼對在一起、哪裡是玩家走得到的範圍、宿舍樓往上抬多少（純資料） |
| `format.js` | `public/far/*.bin` 的格式：寫、讀，還有把一棵樹長成三角形 |
| `mesh.js` | 網格與材質：不投影、不接影、吃霧，宿舍區夜裡窗會亮 |
| `swap.js` | 換上去時，原本的假背景哪些整個拿掉、哪些挖掉一塊 |
| `view.js` | 什麼時候下載、換上、放掉（純流程） |
| `index.js` | 把上面接起來 |
| `stamp.json` | 這一版是照哪些模型做的，自動產生 |

`public/far/` 有三個檔案，各是一張地圖的遠看版，另外兩張地圖的人看的時候才下載：`downhill.bin`（山下）、`teaching.bin`（教學區）、`dorm.bin`（宿舍區）。中間沒有人蓋過的地形也放在裡面。

## 建築、道路、樹改了

重跑一次就好，大約三到五分鐘：

```
npm run far
```

需要 playwright 的瀏覽器（`npx playwright install chromium`）；第一次會自動在 `tools/toy-actors` 裝減面工具。同樣的模型每次得到同樣的檔案。
忘了重跑時 `npm run check` 會提醒，但不會擋：遠看版只是舊一點，遊戲照常可以玩。

烘焙的程式在 `scripts/far/`：`page.js` 把模型攤平，從玩家會站的位置和雄鷹會飛的高度各拍一輪，沒露出來的面丟掉；`ground.js` 補中間的地形；`mesh.mjs` 合併、減面、寫檔。

## 注意

- 新東西如果會動、會開關，或是路人，請給名字並加進 `scripts/far/page.js` 的 `SKIP`（沒有名字的加進 `ROAMING`），不然會被印在遠看版裡，每次烘焙的結果也會不一樣。
- 地圖邊界外、兩張圖的同一條路要接起來的那幾段在 `scripts/far/seam.js`。改了宿舍區北邊或好漢坡附近的路線，重跑後請到圍欄邊看一眼。
- 原本的假背景還留著（`uphill-teaching/scenery.js` 的 `backdrop()`、`terrain/fengyu-corridor.js` 後段、`environment/maokong-gondola.js` 的宿舍），下載好之前和下載失敗時用。要改名字的話，`swap.js` 也要一起改。
- 網址加 `?far=0` 可以關掉，比較改之前的樣子。
