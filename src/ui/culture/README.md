# 百年主線：改內容、加玩法

程式分兩半：這個資料夾是玩法畫面（第一次用到才下載），`src/systems/culture/` 是任務進度與帶路。文字都在 `src/content/culture-*.json`，改台詞不用碰程式。改完先跑，一秒就好：

```
node --test scripts/culture-content.test.mjs
```

## 改台詞

| 檔案 | 內容 |
| --- | --- |
| `culture-quests.json` | 章節、步驟、對話、結案卷宗 |
| `culture-npcs.json` | 五位人物的外觀、頭上的話、閒聊（`doneIdle` 是他的章節做完之後的） |
| `culture-cards.json` | 圖鑑七張卡 |
| `culture-play-*.json` | 每一關玩法裡的字，格式寫在各玩法模組的開頭 |

- 對話出現的順序：`lines`（或玩法前的 `intro`）→ 選項 → `after`（或玩法後的 `outro`）→ 卷宗。`remind` 是還沒做完就回頭找人時說的。
- 同一步的其他版本：`fallback…` 是在備援地點、`skip…` 是前一步靠撿過的水晶跳過、`alt…` 是地圖改由阿頁補發。
- `goal` 最多 14 字、`hint` 最多 22 字，手機的目標卡才放得下。一次最多六句，一句最多 36 字，唸得出來最重要。
- 主線卷宗的 `facts` 靠字找配圖。測試說配不到圖，就到 `culture-play-exhibit.json` 的 `pictures` 補一組字。
- **不要改** `id`、`flag`、`place`、`activity`。玩家的存檔認旗標，改了進度會不見。

## 加一關

1. 主線的玩法在 `culture-play-*.json`，支線的在自己那條線的 `line.json` 的 `activities`。加一筆，`type` 選一種；每一筆都要有 `kicker`、`title`、`hint`、`done`、`doneLabel`。
2. 在章節裡加一步：`kind: "activity"`、`activity` 寫剛剛的代號，加上 `place`、`label`、`goal`、`hint`、`intro`、`outro`。
3. 新支線的資料夾怎麼放，看 `src/systems/culture/README.md`。

| `type` | 玩什麼 | 檔案（欄位說明在開頭） |
| --- | --- | --- |
| `frame` | 時光相機：對準、按快門、滑到以前 | `camera.js` |
| `evidence` | 證據板：點開找線索，再挑出能當證據的 | `evidence.js` |
| `timeline` | 排順序：年份或任何短字 | `timeline.js` |
| `mappin` | 地圖：拉年份、指出在哪裡 | `mappin.js` |
| `message` | 明信片：挑一張、貼郵票、寄出去 | `message.js` |
| `pair` | 配對：左右各一張，合得起來就卡在一起 | `pair.js` |
| `assemble` | 拼圖：撕開的照片拼回去，可以要轉 | `assemble.js` |
| `bins` | 分類：一次一張，丟進籃子 | `bins.js` |
| `choose` | 選一個：每個都對，選的會記住 | `choose.js` |
| `exhibit` | 百年展（主線專用） | `exhibit.js` |

- 放錯不扣分、沒有限時。每一張容易放錯的卡都要寫提示（`wrong`、`nudge`、`say`），說「為什麼不是」，不要只說錯了。
- 360 寬的手機也要放得下：`title` 最多 9 個字、卡片標題 7 個字、`text` 12 個字、紙條一行 7 個字。
- `choose` 和支線的 `message` 會存成旗標 `culture_pick_<玩法 id>_<選項 id>`，選項 id 不要有底線，上線之後不要改。
- 自動測試：`scripts/culture-play.mjs` 會讀內容檔把每一種玩法按完，新的一關不用另外寫測試。

要做全新的玩法：寫一支 `openXxx(spec, ctx)`，用 `desk.js` 的 `openDesk()` 開畫面，完成回傳物件、玩家關掉回傳 `null`，再登記到 `index.js` 的 `PLAY`（只有一條支線用的放在那條線的 `plays`）。輸入鎖、焦點、Esc 都由外殼（`shell.js`）處理。手感用同一套才會像同一個遊戲：`grab` 拖曳加點選、`arrows` 方向鍵、`glide` 滑過去、`replay` 重播動畫、`sparkle` 星星、`face` 卡片的圖。主要按鈕加 `data-cu="next"`、可以選的加 `data-cu="pick"`，測試才按得到。動畫只動 `transform`、`translate`、`opacity`，`calm()` 是玩家設定了減少動態。

## 結案卷宗

`casefile.js`，主線和支線共用。`closing.photos` 跟 `facts` 一條對一條，可以是照片、`doc:名字`、紙、四張一組，或 `null`；`closing.photo` 是夾在最上面的那一張。都不寫就只有字，不會出錯。主線的配圖寫在 `culture-play-exhibit.json` 的 `casefile`，靠字比對。

## 插圖

以前的樣子一律是 3D。場景在 `src/world/past/scenes/`，支線的在 `lines/<代號>/`，寫法看 `src/world/past/index.js` 開頭。小照片用 `photo.js` 的 `photo('場景#取景')`，畫好才顯影；時光相機的今昔切割在 `lens.js`，流程和欄位在 `camera.js` 開頭。紙條、文件這種本來就是紙的東西才用平面。

- 平面的只有這些：`desk-art.js` 的設計圖、紀念冊的紙、語音、公文、紙地圖、郵票邊、郵戳，還有內容檔裡寫的 `paper`（`paper.js`）。不要在這裡畫風景、建築、人物。
- 人物去背用 `photo('people#…', { clear: true })`，場景是 `world/past/scenes/people.js`。
- 照文字想像做的，畫面上一定要看得到「示意」（`photo()` 會自己標；拍今天校園的不標）。真實人物不做成認得出來的樣子。

## 史實與虛構

- **史實只寫查得到的**：四篇政大校友服務網文章（八角亭、思賢橋、木校牌、精神堡壘，網址在每張卡的 `sources`），加上原本的 `stories.json`。要多引用一篇，先打開原文核對，再把編號、日期、新年份加進測試開頭的清單。
- **不確定就寫出來**：來源說「大約」「據說」，遊戲裡也要說。例如橋的位置是「大約」，亭子名字的由來是「據說」。
- **虛構要標明**：五位人物、百年展、咖啡都是編的，寫在每章 `closing.fiction`。可以讓他們開玩笑，不要讓他們說出來源沒有的年份、人名、地點。
- **真人不編話**：葉慶賢是真實校友，只寫報導有的事，不寫他說了什麼、想什麼。
- **過去的事寫過去式**：2024 年的特展已經結束，寫「展出過」。
- 容易寫錯：木校牌掛在「校門側面」（來源沒有「舊校門」）；河道整治只知道是「1980 年代」；1977 年的颱風名稱各資料不同，寫「9 月的大水」；精神堡壘是「兩座拱」，碑是中間那塊大理石。
