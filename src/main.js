/**
 * 進入點：依序載入各模組。順序很重要：先引擎與工具，再場景，再角色與系統，最後才啟動遊戲迴圈。
 */
import './ui/styles.css';
import './core/dom.js';
import './core/engine.js';
import './systems/audio.js';
import './render/post.js';
import './render/kit.js';
import './core/collision.js';
import './world/layout.js';
import './world/props.js';
import './world/environment/sky.js';
import './world/terrain/ground.js';
import './render/water.js';
import './world/vegetation.js';
import './actors/police-car.js';
import './world/terrain/fountain.js';
import './world/terrain/avenue.js';
import './world/terrain/zhinan-road.js';
import './world/terrain/zhinan-east.js';
import './world/terrain/campus-roads.js';
import './world/terrain/service-road.js';
import './actors/campus-bus.js';
import './world/lots.js';
import './world/terrain/outer-roads.js';
import './world/terrain/back-road.js';
import './world/terrain/bade-road.js';
import './world/terrain/river.js';
import './world/terrain/creek-road.js';
import './world/terrain/fengyu-corridor.js';
import './world/terrain/levee.js';
import './world/terrain/west-parking.js';
import './world/terrain/riverside.js';
import './world/terrain/side-gate.js';
import './world/terrain/closures.js';
import './world/environment/mountains.js';
import './world/environment/maokong-gondola.js'; // 貓空纜車、指南宮、山上校區宿舍群（遠景）
import './world/buildings/index.js'; // 自動載入 world/buildings/ 底下每一棟建築
import './world/zones.js';
import './world/environment/grass.js';
import './world/environment/particles.js';
import './world/prefabs/flush.js'; // 全部建好後，把工具箱的東西合成一批一批畫（要在所有建築、地形之後）
import './world/bake/flush.js'; // 再把剩下沒名字、純色的小方塊合併成幾個大網格（要在工具箱之後、鏡頭防穿模之前）
import './world/far/index.js'; // 山下、教學區、宿舍區互相看得到：走進那張地圖才下載遠看版（要在建築都蓋好之後）
import './render/mobile-shadows.js'; // 手機：很小的東西不投影，少畫一輪（要在烘焙之後）
import './actors/player.js';
import './actors/pangolin.js';
import './systems/stories.js';
import './ui/dialog.js';
import './core/input.js';
import './core/gameplay.js';
import './actors/npc.js';
import './systems/items.js';
import './ui/achievement.js';   // 獲得成就的畫面（台詞 then 寫 achieve:成就代號）
import './systems/pangolin-grab.js';
import './systems/missionaries/index.js'; // 學生傳教士與寶可夢式戰鬥
import './systems/old-principal/index.js'; // 老校長：騎馬、歷史問答、精神堡壘任務信函
import './systems/weather/index.js'; // 天氣：石獅子、下雨、偷傘、淋雨體力、四維道噴水磁磚
import './systems/swimming/index.js'; // 游泳館：換泳衣、救生員、下水游泳
import './systems/fountain-swim/index.js'; // 穿泳衣出游泳館：路人議論、噴水池噴水游泳、生日快樂、噴水池曝露狂成就
import './systems/naiwa/index.js'; // 奶蛙立牌：校園流動迷因，會自己出沒、自己跳，可以搬著走、打卡拍照
import './systems/wenz/index.js'; // 遊戲製作人 Wenz：好玩嗎？破壞死光、Instagram
import './systems/eagle/index.js'; // 雄鷹吉祥物：收集三個故事後校長的任務，永久變身、飛行、四維堂頂樓躲 Wenz
import './systems/gym/index.js'; // 體育館：打球的人、雄鷹隊長的投籃挑戰、送毛巾、找雄鷹吉祥物支線
import './systems/closures/index.js'; // 濟賢橋、道南橋頭擋路的 NPC
import './systems/baozhong/index.js'; // 包種茶節（T065）：邀請人、40 頂帳篷、系攤集章、學院關主、大會考
import './systems/baozhong/festival-arch.js'; // 會場開時四維堂前的氣球拱門
import './systems/baozhong/entry-radio.js'; // v1.69：邀請人泡泡、開始畫面「參加包種茶節」、政大之聲電台棚
import './systems/baozhong/programs-partners.js'; // v1.70：跨域學程帳篷（校內雙主修）與友校交流大使
import './systems/baozhong/stage2/index.js'; // 兩階段攤位（T074）：預設開啟，?bz26stage2=0 可暫時關閉
import './systems/culture/index.js'; // 百年主線《失落的百年記憶》：任務人物、步驟、標記；網址加 ?culture=0 可關閉
import './systems/save.js'; // 存檔：進度存在玩家瀏覽器，要在所有任務系統之後載入
import './ui/recovery.js';
import './systems/wardrobe/index.js'; // 明確選用的四角色換裝，獨立於遊戲存檔
import './systems/actor-parts/index.js'; // 全角色部件設定，原外觀預設不變，保存獨立
import './systems/selfie/index.js'; // 自拍：走到哪拍到哪，拍完下載或分享
import './ui/journal/index.js'; // 冒險手帳：五個入口與目前目標，要在各系統放好自己的按鈕之後
import './systems/analytics.js'; // 遊玩人數統計（GoatCounter）：瀏覽、開始冒險、進室內、成就；本機與自動測試不送
import './ui/install-hint.js'; // 手機開始畫面：「加到主畫面，全螢幕玩」按鈕與說明
import './systems/police-drive.js';
import './systems/camera-occlusion.js';
import './systems/feel.js';
import { showTitle } from './core/loop.js';
import './core/debug.js';
import { prepareTitle } from './render/warmup.js';
import { savesEnabled } from './systems/cloud-save/config.js';

export async function openTitle() {
  // 選單下載和材質編譯並行。Google SDK 仍等玩家按登入才下載。
  const menu = savesEnabled ? import('./ui/cloud-save/index.js') : null;
  if (!savesEnabled) {
    // 只有未開啟帳號功能的入口需要單機版文案。保留讀檔時已設定的按鈕。
    document.querySelector('#go .ready').textContent ||= '開始冒險';
    document.querySelector('#go small').textContent = 'PRESS START';
    document.querySelector('#intro .howto').hidden = false;
  }
  await Promise.all([menu, prepareTitle()]);
  showTitle();
}
