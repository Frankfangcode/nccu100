/**
 * 校園地圖上有哪些地名。只給 scripts/map-shots.mjs 用，不會打包；遊戲讀的是它產生的 src/ui/map/places.json。
 *
 * 加一個地點：在對應的地圖加一筆，再跑 `node scripts/map-shots.mjs --only <地圖>`。
 *   id     代號。山下的跟建築資料夾同名，手帳和測試用這個找地點
 *   n      地圖上寫的字
 *   r      1 最重要（一打開就看得到）、2 次要、3 放大才出現
 *   範圍（擇一，點得到的那一塊，單位公尺）
 *     shape  用建築自己登記的地圖圖示（world.mapShapes 的 label）；寫 true 就是跟 n 同名
 *     at     [中心 x, 中心 z, 寬, 深]
 *     foot   教學區 layout.js 的輪廓代號（可以好幾個）
 *     osm    宿舍區 layout.json 的建物編號（可以好幾個）
 *     poly   [[x, z], …]
 *   flat   在屋簷下、或底下不是房子：範圍只畫地面那一塊
 *   d      門口 [x, z]。不寫就用建築登記的入口；也沒有入口，就找離校門（或下車處）最近、靠近正中間的牆邊
 *   aka    找地點的清單另外列的名字
 *
 * 山上兩張圖和達賢的名字，都取自各地圖自己的區域名稱與建築資料。
 */
const HALL = 'uphill-teaching', DORM = 'uphill-campus', DAH = 'dah-hsian';
/** 教學區的配置是「x 向東、z 向南」，遊戲裡轉了 180 度 */
const W = (x, z) => [-x, -z];

export const PLACES = {
  campus: [
    { id: 'main-gate', n: '校門', r: 1, at: [0, 14, 24, 12], d: [0, 10] },
    { id: 'siwei-hall', n: '四維堂', r: 1, at: [0, -91, 29, 31] },
    { id: 'library', n: '中正圖書館', r: 1, at: [-46, -107, 53, 32], d: [-46, -93.5] },
    { id: 'business-school', n: '商學院', r: 1, at: [-54.7, -36, 32, 26] },
    { id: 'admin-building', n: '行政大樓', r: 1, at: [45, -82, 34, 25], d: [26, -73.5] },
    { id: 'gym', n: '體育館', r: 1, at: [110, -159, 43, 47] },
    { id: 'law-school', n: '法學院', r: 1, shape: true, d: [-88, -100] },
    { id: 'zonghe', n: '綜合院館', r: 1, at: [126, -92, 34, 54], d: [121.5, -61.5] },
    { id: 'track', n: '田徑場', r: 1, at: [80, -126, 53, 72], d: [66, -104] },
    { id: 'computer-center', n: '電算中心', r: 2, shape: true, d: [57.5, -35.5] },
    { id: 'info-building', n: '資訊大樓', r: 2, shape: true, d: [40, -17.5] },
    { id: 'jiying-hall', n: '集英樓', r: 2, at: [117.5, -20, 26, 22], d: [101, -20] },
    { id: 'research-building', n: '研究大樓', r: 2, at: [-24.3, -1, 34, 18], d: [-15.5, 1] },
    { id: 'fengyu-hall', n: '風雩樓', r: 2, shape: true, d: [-15.5, -118.5] },
    { id: 'lohas-hall', n: '樂活館', r: 2, shape: true, d: [28.5, -1.5] },
    { id: 'swimming-hall', n: '游泳館', r: 2, shape: true },
    { id: 'jingtang', n: '井塘樓／教育學院', r: 2, at: [-193, -112.5, 44, 18], d: [-171.5, -115.5] },
    { id: 'shezi', n: '社資中心', r: 2, shape: true, d: [-222.5, -105] },
    { id: 'liyuan', n: '李園', r: 2, shape: true, d: [-151.5, -83] },
    { id: 'zhuangjing-1', n: '莊敬一舍', r: 2, shape: true, d: [-88, -34] },
    { id: 'kindergarten', n: '實小附設幼兒園', r: 2, shape: true, d: [-143.5, -31] },
    { id: 'roman-plaza', n: '羅馬廣場', r: 2, at: [90, -63, 30, 24], d: [71.5, -63] },
    { id: 'octagon-pavilion', n: '八角亭', r: 2, shape: true, d: [41.5, -142.5] },
    { id: 'baseball', n: '棒球場', r: 2, at: [177, -156, 41, 42], d: [156.5, -157] },
    { id: 'bus-stop', n: '公車站', r: 2, at: [32.2, -88.5, 5, 10], d: [32.2, -88.5], aka: '公車站（往山上、達賢）' },
    { id: 'duxian-bridge', n: '渡賢橋', r: 2, at: [88, -203, 7, 20], d: [88, -201.5], aka: '渡賢橋（往山上教學區）' },
    { id: 'gate-bus', n: '達賢公車站', r: 3, at: [8, 17.1, 5, 5], d: [8, 17.1], aka: '校門口公車站（往達賢）' },
    { id: 'lohas-shop', n: '樂活小舖', r: 3, shape: true, d: [59, -1] },
    { id: 'guofu-hall', n: '果夫樓', r: 3, at: [21.5, -32, 21, 36], d: [28, -11] },
    { id: 'zhixi-hall', n: '志希樓', r: 3, at: [-21.3, -32, 20.5, 36], d: [-28, -11] },
    { id: 'daren-hall', n: '大仁樓', r: 3, shape: true, d: [133.5, -24] },
    { id: 'dayong-hall', n: '大勇樓', r: 3, shape: true, d: [128.5, -59.5] },
    { id: 'dazhi-hall', n: '大智樓', r: 3, shape: true, d: [133.5, 7] },
    { id: 'journalism-hall', n: '新聞館', r: 3, shape: true, d: [101.5, -37] },
    { id: 'meiyuan', n: '玫苑', r: 3, shape: true, d: [102.5, 7] },
    { id: 'alumni', n: '校友中心', r: 3, shape: true, d: [17, 10.5] },
    { id: 'xuesi-hall', n: '學思樓', r: 3, shape: true, d: [-51.5, -2] },
    { id: 'yixian-hall', n: '逸仙樓', r: 3, shape: true, d: [-77.5, -17] },
    { id: 'zhuangjing-inner', n: '莊敬內舍', r: 3, at: [-126, -2, 66, 28], d: [-89.5, -2] },
    { id: 'zhuangjing-9', n: '莊敬九舍', r: 3, shape: true, d: [-184, -74.5] },
    { id: 'phoenix', n: '鳳凰林', r: 3, shape: true, d: [-88.5, -88] },
    { id: 'siwei-tennis', n: '四維網球場', r: 3, shape: true, d: [1, -127] },
    { id: 'basketball', n: '籃球場', r: 3, at: [181, -84, 14, 45], d: [180, -60] },
  ],
  [HALL]: [
    { id: 'comm', n: '傳播學院', r: 1, foot: ['comm'] },
    { id: 'daofan', n: '道藩樓', r: 1, foot: ['daofan', 'daofanS'], d: W(79, -85.5) },
    { id: 'bainian', n: '百年樓', r: 1, foot: ['bainian'], d: W(60.5, -2.5) },
    { id: 'jitao', n: '季陶樓', r: 1, foot: ['jitao'] },
    { id: 'intl', n: '國際大樓', r: 1, foot: ['intl', 'intlTower'] },
    { id: 'hall', n: '藝文大禮堂', r: 1, foot: ['hall'] },
    { id: 'arts', n: '藝文中心', r: 1, foot: ['arts', 'artsWing'] },
    { id: 'statue', n: '蔣公銅像', r: 1, at: [...W(-195.6, 116.6), 14, 14], d: W(-187.4, 112.4) },
    { id: 'centennial-plaza', n: '百年樓廣場', r: 2, at: [...W(51, -16), 20, 20], d: [-47.5, 21.9] },
    { id: 'bus-stop', n: '公車站', r: 2, at: [...W(36.4, -28.6), 7, 7], d: W(36.4, -28.6), aka: '公車站（百年樓站）' },
    { id: 'corridor', n: '風雨走廊', r: 2, at: [...W(88, -104), 24, 10], d: W(88, -103.2) },
    { id: 'bridge', n: '渡賢橋', r: 2, at: [...W(107, -139), 12, 16], d: W(103.6, -132.8), aka: '渡賢橋（下山）' },
    { id: 'statue-bus', n: '公車站', r: 3, at: [...W(-171, 97.4), 6, 6], d: W(-171, 97.4), aka: '公車站（銅像旁）' },
  ],
  [DORM]: [
    { id: 'zq5', n: '自強五舍', r: 1, osm: [230992373] },
    { id: 'zq6', n: '自強六舍', r: 1, osm: [230992374] },
    { id: 'zq78', n: '自強七八舍', r: 1, osm: [230992375] },
    { id: 'zq9', n: '自強九舍', r: 1, osm: [510739853], d: [24, -27.8] },
    { id: 'zq10', n: '自強十舍', r: 1, osm: [510739844, 510739845, 510739842, 510739843], d: [60.5, -14.9] },
    { id: 'anjiu', n: '安九食堂', r: 2, at: [34.3, -2, 34, 6], d: [34.3, -0.5] },
    { id: 'shanju', n: '山居學習中心', r: 2, at: [4.2, -5.6, 9.2, 23], d: [4.2, 7] },
    { id: 'bus-stop', n: '公車站', r: 2, at: [5, 8.5, 9, 4], d: [5, 9], aka: '公車站（下山）' },
    { id: 'statue', n: '蔣公銅像', r: 2, at: [-90.6, -31.4, 6, 6], d: [-87, -27] },
    { id: 'viewpoint', n: '觀景步道', r: 2, at: [-73.7, -1.3, 10, 10], d: [-73.7, -1.3] },
    { id: 'zq9d', n: '自強九舍D區', r: 3, osm: [510739854], d: [15.5, -29.5] },
    { id: 'courtyard', n: '自強九舍中庭', r: 3, at: [16.5, -27.4, 17, 7], d: [14, -27.4] },
    { id: 'haohan', n: '好漢坡', r: 3, at: [-44, -42, 12, 8], d: [-43.1, -43.1] },
    { id: 'yixiang', n: '異饗食堂', r: 3, at: [66.8, -43.5, 7, 7], d: [66.8, -43.5] },
    { id: 'service', n: '服務中心', r: 3, at: [72.6, -36.3, 7, 7], d: [72.6, -36.3] },
  ],
  [DAH]: [
    { id: 'dah-hsian', n: '達賢圖書館', r: 1, at: [0, 2, 54, 50], d: [14.2, 7.6] },
    { id: 'house', n: '湖濱悅讀小屋', r: 1, at: [-15.3, -53.2, 22, 26], d: [-23.6, -36.2] },
    { id: 'pond', n: '景觀池畔', r: 2, at: [2, -78, 30, 22], d: [20, -88] },
    { id: 'lawn', n: '入口草坡', r: 2, at: [-2, 62, 40, 40], d: [20, 60] },
    { id: 'bus-stop', n: '公車站', r: 2, at: [30, 91, 8, 6], d: [28, 90.8], aka: '公車站（回山下）' },
    { id: 'lakewalk', n: '湖濱步道', r: 2, at: [24.5, -56, 8, 40], d: [25, -50] },
    { id: 'hotpot', n: '小尚品', r: 3, at: [-5.75, -26.5, 9.5, 4], flat: true, d: [-5.75, -26.4] },
    { id: 'puffin', n: 'PUFFIN', r: 3, at: [-15.25, -26.5, 9.5, 4], flat: true, d: [-15.25, -26.4] },
    { id: 'ruins', n: 'RUINS', r: 3, at: [4.55, -26.5, 11, 4], flat: true, d: [4.55, -27] },
  ],
};

/** 路名、河名、橋名：只是寫在圖上，不能點。deg 是轉幾度（順時針） */
export const LABELS = {
  campus: [
    { n: '指南路二段', x: -118, z: 25, kind: 'road' }, { n: '四維道', x: -44, z: -68.2, kind: 'road' }, { n: '八德道', x: -14, z: -12.8, kind: 'road' },
    { n: '醉夢溪', x: -140, z: -141, kind: 'water' }, { n: '景美溪', x: 212, z: -118, deg: -86, kind: 'water' }, { n: '道南橋', x: 206, z: 25, kind: 'road' }, { n: '濟賢橋', x: -88, z: -150, kind: 'road' }, { n: '往山上校區', x: 97, z: -224, kind: 'road' },
  ],
  [HALL]: [
    { n: '環山一道', x: -48, z: 55, deg: -78, kind: 'road' }, { n: '環山一道', x: 105, z: -72, deg: -24, kind: 'road' }, { n: '指南溪', x: -46, z: 122, deg: -20, kind: 'water' }, { n: '景美溪', x: 55, z: 100, deg: -86, kind: 'water' }, { n: '往宿舍區', x: 52, z: -104, kind: 'road' },
  ],
  [DORM]: [{ n: '環山一道', x: -112, z: 25, deg: -80, kind: 'road' }, { n: '環山二道', x: 20, z: 31, deg: -12, kind: 'road' }],
  [DAH]: [],
};
