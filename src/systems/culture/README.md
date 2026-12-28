# 百年主線與支線：任務系統

負責進度、步驟、互動點、標記、帶路。玩法畫面看 [`src/ui/culture/README.md`](../../ui/culture/README.md)，以前的 3D 場景看 `src/world/past/index.js` 開頭。

一條任務線一個資料夾（`lines/<代號>/`），用到才下載。引擎照內容跑，不認得特定的線，**加一條支線不用改引擎**。

| 檔案 | 做什麼 |
| --- | --- |
| `index.js` | 入口，跟主程式一起下載，只有幾行。別的系統（手帳）一律從這裡匯入 |
| `engine.js` | 接起來：人物、互動點、跑一步、存檔。開場之後才下載 |
| `lines.js` | 哪一條線什麼時候下載、沒下載到再試 |
| `safe.js` | 保護：任務系統丟錯時回傳安全值，不連累手帳、百年秘寶和遊戲主迴圈 |
| `progress.js` | 只用旗標和既有進度推算「現在到哪裡」。純函式，沒有改變就回同一個物件 |
| `runner.js` | 對話、選項、玩法的先後順序，以及輸入鎖、載入失敗、被打斷時的收拾 |
| `npcs.js`、`sets.js`、`choices.js` | 人物（含借用原本的人）；支線自己的道具與房間；玩家在玩法裡選了什麼 |
| `stage.js`、`framing.js` | 對話運鏡：開口前把鏡頭移到兩個人旁邊，講完還回去 |
| `guide.js`、`nav/`、`world-marks.js` | 先去哪裡、真的走得到的路、金色與藍色標記。`nav/` 第一次有目標才下載，其他檔案不要靜態 import 它。足跡一次只有一條，任務、玩家在校園地圖插的旗、包種茶節的攤位輪到誰，由 `src/systems/guide/` 決定，引擎只跟它說要去哪裡 |

## 加一條支線

1. 建 `lines/<代號>/`，代號也是章節 id。先放 `meta.json`（跟主程式一起下載，不要超過 420 位元組）：
   ```json
   { "id": "life", "order": 2, "title": "青春政大", "prefix": "culture_life_", "rumor": "一句傳聞，不說出名字", "start": { "room": null, "x": 0, "z": 0, "name": "風雩樓前" } }
   ```
   玩家走到 `start` 90 公尺內、按手帳的「去看看」，或存檔裡有 `prefix` 開頭的旗標，就會下載。
2. `line.json`：`chapters`（一章）、`npcs`、`places`、`cards`、`activities`。格式跟主線的 `src/content/culture-*.json` 一樣。
3. `index.js` 匯出 `content`，需要才加 `scenes`（3D 場景）、`props`、`rooms`、`plays`（自己的玩法）：
   ```js
   import { chapters, npcs, places, cards, activities } from './line.json';
   export const content = { chapters, npcs, places, cards, activities };   // routes、extras 需要才加
   ```
4. `facts.json`：查核過的網址、年份、尺寸，給內容檢查用，不會打包。`README.md`：史實表，每一句對一個來源。
5. 有自己的玩法（`plays`），在 `smoke.mjs` 匯出測試時的按法，不會打包。
6. 檢查：
   ```
   node --test --test-name-pattern="支線 life" scripts/culture-content.test.mjs     # 一秒，列出所有要改的地方
   node scripts/culture-lines-smoke.mjs --line life --size desk,port                # 真的遊戲從頭玩到尾（用法在檔案開頭）
   ```

一章：`"side": true`、`"kicker": "支線"`、`"requires": []`，步驟 7 到 13 個，用 `part` 分成二到四段，最後一步 `"closing": true` 才會有卷宗。沒接之前不佔目標卡，也不影響「主線完成」。

### 步驟的 `kind`

- `talk`：說話。沒有人物的地點就是「看一看」的觀察點，要寫 `speaker`、`label`、`remind`。
- `activity`：先說 `intro`，玩 `activity` 指的玩法，再說 `outro`。
- `find`：找幾樣東西，順序不拘。每一樣各有旗標 `<步驟旗標>_<東西 id>`，找到 `need` 樣就完成，剩下的收起來。
  - 每一樣：`id`、`place`、`label`、`lines`，可以加 `activity`（找到時玩一下）、`after`（之後說的話）。
  - 不寫步驟的 `place`：直接帶路到最近的一樣；寫 `"order": true` 就照 `items` 的順序帶，玩家先做後面的也算數。寫了：只帶到那一帶，目標卡說「就在這附近，找找看」，地上不標位置，要自己找。那一帶的 `r` 可以大到 20。
- `map`：拿百年秘寶地圖，只有主線用。
- `find` 可以寫 `plus`：前面的步驟已經算了幾個，目標卡和提示的數字接著算（六位同學，第一位在前一步拍，這一步就從 `1／6` 開始）。
- `achieve`：做完這一步拿到的成就，寫 `src/content/achievements.json` 的代號。
- `doneIf`：原本遊戲裡做過就直接算數。`{ "flag": "gymWon" }`、`{ "flags": ["a", "b", "c"], "count": 2 }`、`{ "story": "水晶 id" }`（只有接任務之前撿過的才算）。下一步要有 `skipLines` 或 `skipIntro`，不能說「你剛剛做得好」。

沒有人物的地點，可以在 `places` 那一筆寫 `"look": [相機 x,y,z, 看向 x,y,z]`：說話時鏡頭看著那樣東西，講完還回去。步驟（或 find 的某一樣）自己也可以寫 `look`，有沒有人物都照那個拍。步驟再寫 `"outroLook"`，只換結尾那一段的鏡頭。東西放在畫面上半部，下面是對話框；直式手機會自動退後三成多。

### 人物

`npcs` 的格式看 `src/content/culture-npcs.json`。主線的人（`aye`、`linbo`、`ruozhu`…）直接在步驟寫 `"place": "linbo"` 就能找他。

借用原本遊戲裡的人：`{ "id": "gym-captain", "adopt": true, "place": "sport-marcus", "chapters": ["sport"], "label": "問雄鷹的事" }`，`place` 寫他原本站的位置。有事找他才說這條線的，按鈕的字跟著換；沒事就是原本的對話，原本的劇情不動。

在 `index.js` 可以補兩個函式（JSON 不能寫，`ask` 跟道具的一樣）：`when(ask)` 不成立就不在場，同一個人前後站兩個地方就寫兩筆；`instead(ask)` 給借用的人，原本的對話已經說不通時回傳一組台詞改說那組。

### 道具與房間（`sets.js`）

```js
export const props = [{ id: 'life-box', place: 'life-box', face: 0, solid: [0.5, 0.4], when: ask => ask.step('life') === 'keys', build: ({ THREE, toon, block }) => …, tick: (node, t, dt) => … }];
```

- `when` 每半秒重看一次，也可以看主角走到哪裡。說話、玩玩法的時候先不換，講完才換；想在 `outroLook` 的鏡頭裡就看到它出現，寫 `now: true`。
- `solid`：圓的半徑，或 `[半寬, 半深]`；跟著 `when` 一起開關。`tick` 只在 40 公尺內叫，減少動態時不叫，所以靜止也要看得懂。
- `ask`：`has(旗標)`、`step('life')`（沒開始是空字串，做完是 `done`）、`got('步驟旗標', '東西 id')`、`pick('玩法 id')`。
- `build` 回傳 Object3D；用 `block()`、`mk()` 蓋的不回傳也行，會自動收進同一個群組。
- `rooms`：格式照 `docs/interiors.md`，`entrance` 多一個 `when(ask)`，第一次成立時才登記這個房間，沒接任務的人遊戲裡就沒有它。入口不在山下的，`entrance.room` 和 `returnRoom` 都要寫，`content.routes` 也要寫怎麼去。
- 某一個道具出錯，只少那一個，主控台會有 `[culture] 道具`。

### 額外的小事 `extras`

寫 `lead: true` 的，說完會帶路去這一章開始的地方。搭配 `meta.json` 的 `also`（起點以外、走近也要下載的地方，`[房間, x, z]`），玩家先遇到支線裡的東西也找得到起點。

不是必要步驟，說完就收起來：`{ "id", "flag", "chapter", "place", "label", "lines", "needs": ["旗標"], "unless": ["旗標"] }`。

## 追蹤與標記

- 一次只追一條。剛接下的、最後碰的那一條自動追蹤，也可以在手帳切換。只在記憶體，重新整理後從正在做的開始。主線做完一章會接著帶主線，不會跳去支線。
- 金色：正在追蹤的那一個目標，跟目標卡、足跡指同一個地方。藍色小「！」：還沒接的線從哪裡開始、沒在追蹤的線誰在等，一條線最多一個，90 公尺內才看得到，不管幾個合起來只畫一次。

## 旗標與存檔

- 進度就是旗標，跟著原本的 `nccu100-save` 走，沒有第二份存檔。名稱是 `culture_<章節>_<步驟>`，**上線後不能改名**，改了玩家的進度會不見。
- 步驟依序。後面的旗標有了，前面一律算做過。所以之後可以在中間插步驟，舊存檔不會倒退。
- 選擇存成 `culture_pick_<玩法>_<選項>`（選項 id 不要有底線），主線的展覽與寄語是 `culture_ex_…`、`culture_cover_…`、`culture_note_…`、`culture_msg_…`。重選時旗標總數可能不變，要把 `input.version` 加一，畫面才會更新。

## 關閉與除錯

- 網址加 `?culture=0`：什麼都不下載，人物、標記、手帳都不出現，旗標留在存檔裡，拿掉參數就接著玩。
- 包種茶節進行中（`bz26_active`）自動暫停，山下的道具也先收起來，離開後從同一步繼續。
- 開發模式或 `?debug`：主控台的 `__culture.progress()` 看進度，手動加了旗標後叫 `__culture.refresh()`。
- 開發伺服器看不到新建的資料夾時，存一次 `lines.js` 就會重新讀。
- 改完引擎先跑 `node --test scripts/culture-*.test.mjs`（不開瀏覽器，幾秒），再跑 `scripts/culture-smoke.mjs`（主線）和 `scripts/culture-lines-smoke.mjs`（支線）。
