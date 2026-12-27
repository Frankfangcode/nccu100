/**
 * 桌上玩法專用的插圖。只留本來就是紙或介面的東西：設計圖、紀念冊的那一頁、語音、公文、弄到咖啡的卡片、校區圖、舊地圖與描圖紙、郵票邊、郵戳、貼滿明信片的牆。
 * 風景、建築、人物一律用 3D 照片（photo.js），不要在這裡畫。
 * 全部是程式畫的 SVG 字串，沒有 DOM，Node 也能載入（測試會檢查地圖的方位）。
 */
const INK = '#2A2C4A', W = '#FBF8F0', RED = '#C23B2E', BLUE = '#1F3C8F', WATER = '#7CC0DA', FOAM = '#DDF1F6', LEAF = ['#4C9A47', '#5CB150', '#6BC35B'];
const SERIF = 'font-family="Noto Serif TC,Songti TC,serif" font-weight="900"', SANS = 'font-family="Noto Sans TC,PingFang TC,sans-serif" font-weight="900"', OFF = 'stroke="none"';
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const path = (d, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const dot = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const line = (d, color, w, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" ${extra}`);
const text = (t, x, y, size, fill = INK, font = SANS, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${fill}" ${OFF} ${font} ${extra}>${t}</text>`;
const at = (x, y, body, more = '') => `<g transform="translate(${x} ${y}) ${more}">${body}</g>`;
const svg = (w, h, title, body, extra = '') => `<svg viewBox="0 0 ${w} ${h}" ${title ? `role="img" aria-label="${title}（示意圖）"` : 'aria-hidden="true"'} ${extra}><g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;

/* ---------- 證據：庭園設計圖（360 × 270） ---------- */
function blueprint() {
  const steps = n => Array.from({ length: n }, (_, i) => (i + 1) * 18);
  const grid = line(steps(14).map(y => `M0 ${y}H360`).join('') + steps(19).map(x => `M${x} 0V270`).join(''), '#4568B8', .9);
  const bed = (x, y, s = 1) => at(x, y, path('M-36 8Q-40 -20 -8 -20Q28 -22 36 -4Q36 10 14 8Q-4 6 -12 18Q-30 26 -36 8Z') + [[-24, -4], [-10, -10], [6, -10], [21, -6], [-20, 10], [2, 0]].map(([a, b]) => dot(a, b, 3.4, 'none', 'stroke-width="1.6"')).join(''), `scale(${s})`);
  const tree = (x, y, r = 14) => dot(x, y, r, 'none', 'stroke-width="1.8" stroke-dasharray="6 3.4"') + dot(x, y, 2, '#fff', OFF);
  const pavilion = at(300, 204, path('M-22 -22H22V22H-22ZM-22 -22L22 22M22 -22L-22 22M0 -22L22 0L0 22L-22 0Z'));
  return svg(360, 270, '庭園設計圖', rect(0, 0, 360, 270, '#2D4F9E', OFF) + grid
    + `<g fill="none" stroke="#F1F5FF" stroke-width="2.2">${path('M10 10H350V260H10Z')}${path('M96 20H246V58H96ZM163 58V100M179 58V100')}`
    + `${dot(171, 138, 38, 'none')}${dot(171, 138, 28, 'none')}${dot(171, 138, 7, 'none')}${path(Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `M${(171 + c * 13).toFixed(1)} ${(138 + s * 13).toFixed(1)}L${(171 + c * 22).toFixed(1)} ${(138 + s * 22).toFixed(1)}`; }).join(''))}`
    + `${path('M10 130H134M10 146H134M208 130H350M208 146H292V182M308 182V146H350')}${bed(70, 92)}${bed(70, 184, .92)}${bed(262, 92)}${bed(228, 204, .74)}${pavilion}${tree(36, 36)}${tree(70, 34, 11)}${tree(274, 38)}${tree(334, 92)}${tree(336, 170, 11)}</g>`
    + text('學生活動中心', 171, 44, 14.5, '#fff') + rect(20, 214, 166, 38, '#fff', OFF) + text('學生活動中心庭園佈置工程', 103, 230, 12.5, BLUE) + text('1965 年 10 月', 103, 246, 13, BLUE));
}

/* ---------- 證據：畢業紀念冊的一頁（360 × 270）。中間那張照片是洞，放 3D 照片 ---------- */
const HOLE = [35, 33, 200, 156];
function yearbook() {
  const corner = (x, y, r) => at(x, y, path('M0 0H17L0 17Z', '#6A4638', 'stroke-width="2"'), `rotate(${r})`);
  const sign = (x, y, r, d, color) => at(x, y, line(d, color, 2.6), `rotate(${r})`);
  return svg(360, 270, '畢業紀念冊', rect(0, 0, 360, 270, '#8A5A48', OFF) + rect(10, 9, 340, 252, '#F1E3C3', 'rx="4"') + rect(14, 9, 336, 246, '#FBF3DF', 'rx="4"')
    + rect(27, 25, 216, 172, '#fff') + rect(...HOLE, '#EFE8D8') + corner(24, 22, 0) + corner(246, 22, 90) + corner(246, 200, 180) + corner(24, 200, 270)
    + sign(262, 50, -8, 'M0 0q8 -14 12 0t12 -2t10 0q8 -14 12 2t18 -4', '#3C719B') + sign(264, 84, 5, 'M0 0q4 -16 10 -4q-2 14 8 4t12 0q10 -12 8 2q8 6 20 -4', '#A8372B') + sign(262, 118, -4, 'M0 0h14M7 -8v18M22 -6q-4 14 6 12t8 -14M46 -8q8 10 0 18M58 4q10 -8 12 4', INK) + sign(264, 152, 6, 'M0 2q12 -18 18 -2t16 -2q-6 14 8 8t24 -10', '#2F7A5E')
    + path('M296 176q-9 -11 -16 -2q-4 9 16 20q20 -11 16 -20q-7 -9 -16 2Z', '#E7A39A', 'stroke-width="2"')
    + text('畢業紀念冊', 96, 230, 19, INK, SERIF) + line('M34 240H262', '#B9A67C', 2) + `<ellipse cx="312" cy="234" rx="27" ry="15" fill="#fff" stroke="#B9A67C" stroke-width="2"/>` + text('1970', 312, 240, 16.5, INK, SERIF));
}

/* ---------- 小文件（160 × 120） ---------- */
const ORANGE = '#D95F45', tube = (d, color, w) => line(d, INK, w + 5.4) + line(d, color, w);
const mini = (title, bg, inner) => svg(160, 120, title, `<g stroke-width="3">${rect(0, 0, 160, 120, bg, OFF)}${inner}</g>`);
const voice = () => mini('手機裡的語音訊息', '#F6E3C5', rect(46, 6, 68, 108, '#3B4263', 'rx="12"') + rect(52, 16, 56, 84, '#EAF2EE', 'rx="4" stroke-width="2"') + path('M60 24H98Q102 24 102 28V46Q102 50 98 50H72L64 58V50H60Q56 50 56 46V28Q56 24 60 24Z', '#fff', 'stroke-width="2"') + line('M62 37v0M68 32v10M74 28v18M80 33v8M86 29v16M92 34v6M97 37v0', '#D7884D', 3.4)
    + rect(57, 68, 47, 20, '#A8DAB0', 'rx="5" stroke-width="2"') + text('真的假的', 80.5, 81.5, 9.6, INK) + text('？', 28, 74, 44, ORANGE, SERIF) + text('？', 134, 60, 34, ORANGE, SERIF));
const decide = () => mini('決議興建的文件', '#EADFC6', `<g transform="rotate(-4 80 60)">${rect(36, 10, 76, 98, '#FFFDF5')}${line('M48 26H100M48 38H100M48 50H86', '#B9B4A6', 3.4)}<g fill="none" stroke="#2D4F9E" stroke-width="2.6"><path d="M58 94V74Q58 62 72 62V70Q66 70 66 78V94M90 94V74Q90 62 76 62V70Q82 70 82 78V94M50 94H98"/></g></g>` + `<g transform="translate(116 82) rotate(12)">${dot(0, 0, 19, '#FFF7E0', 'stroke="#C23B2E" stroke-width="4"')}${text('決議', 0, 5, 14, '#C23B2E', SERIF)}</g>`);
const coffee = () => mini('泡了咖啡的卡片', '#E9CFA0', `<g transform="rotate(-5 66 60)">${rect(18, 18, 100, 80, '#FFFDF5', 'rx="5"')}${text('1977 年', 54, 44, 15, INK, SERIF)}${line('M28 58H66M28 72H58M28 86H88', '#CBBFA6', 4)}</g>` + path('M66 50C88 36 126 44 128 68S104 104 82 96S50 60 66 50Z', '#B07A4B', `${OFF} opacity=".45"`) + dot(98, 70, 19, 'none', 'stroke="#8A5A34" stroke-width="4" opacity=".55"') + path('M108 34L144 24L152 54Q136 66 118 60Z', W) + path('M146 32Q160 32 156 44T149 49', 'none') + path('M108 34L144 24Q148 32 130 38T108 34Z', '#8A5A34'));
const maps = () => mini('兩張校區圖', '#D9C08F', [[6, '1974', 'M22 -4C22 16 56 14 56 34S14 48 16 64S40 78 40 92'], [84, '1988', 'M30 -4C30 20 36 60 38 92']].map(([x, year, d]) => `<svg x="${x}" y="8" width="70" height="86" viewBox="0 0 70 86">${rect(0, 0, 70, 86, '#EFE4C6')}${tube(d, WATER, 8)}${rect(6, 24, 15, 12, W, 'stroke-width="2"') + rect(46, 52, 16, 12, W, 'stroke-width="2"')}${rect(0, 0, 70, 86, 'none', 'stroke-width="5"')}</svg>${text(year, x + 35, 111, 15, INK, SERIF)}`).join(''));

const DOCS = { blueprint, yearbook, voice, decide, coffee, maps };
/** 文件的圖（SVG 字串），都是 4：3；不認得的名字回空字串 */
export const docArt = name => DOCS[name]?.() || '';
export const voiceArt = voice;
/** 文件上要放 3D 照片的洞：{ photo, at: [左, 上, 寬, 高]（百分比） }。沒有洞就是 undefined */
export const docPhoto = name => ({ yearbook: { photo: 'old-garden#yearbook', at: [HOLE[0] / 3.6, HOLE[1] / 2.7, HOLE[2] / 3.6, HOLE[3] / 2.7] } })[name];

/* ---------- 舊地圖（360 × 300）。北方在上，往右是東，跟遊戲裡的地圖同方向 ---------- */
export const MAP_SIZE = [360, 300];
/** 今天的溪（1980 年代拉直以後），由東往西流。彎道的脖子從 NEW_CUT 那一段切過去 */
export const RIVER_NOW = [[374, 208], [330, 218], [276, 230], [206, 243], [159, 257], [121, 278], [89, 297], [62, 316]];
/** 1974 年：同一條溪，在東邊往北繞一大圈才回來 */
export const RIVER_OLD = [[374, 208], [352, 192], [350, 150], [338, 104], [302, 82], [264, 90], [240, 116], [232, 148], [217, 182], [222, 214], [206, 243], [159, 257], [121, 278], [89, 297], [62, 316]];
/** 四維道，往東接到井塘樓的路 */
export const ROAD = [[-10, 109], [78, 111], [156, 130], [232, 148], [292, 157], [318, 172]];
/** 建築：[中心 x, 中心 y, 寬, 高, 名稱]。相對位置照各建築 index.js 的 map 座標，大小與距離是示意 */
export const PLACES = { '正門': [140, 34, 34, 14], '四維堂': [140, 170, 44, 40], '行政大樓': [88, 158, 52, 32], '圖書館': [186, 190, 40, 32], '法學院': [266, 188, 52, 26], '井塘樓': [320, 190, 46, 24], '操場': [48, 224, 54, 92] };
/** 五個問號的位置 */
export const ZONES = { gate: [140, 62], track: [48, 206], 'siwei-east': [232, 148], jingtang: [318, 152], creek: [284, 232] };

/** 通過每一點的平滑曲線 */
function smooth(p) {
  let d = `M${p[0].join(' ')}`;
  for (let i = 0; i + 1 < p.length; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c, f = v => +v.toFixed(1); d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${c.join(' ')}`; }
  return d;
}
const wave = list => list.map(([x, y, r]) => at(x, y, line('M-9 0q4.5 -4 9 0t9 0', FOAM, 2), `rotate(${r})`)).join('');
const river = (d, w = 15) => line(d, INK, w + 4) + line(d, WATER, w);
const tag = (t, x, y, w, extra = '') => at(x, y, rect(-w / 2, -11, w, 22, W, 'rx="6" stroke-width="1.6"') + text(t, 0, 4.5, 12.5), extra);
const block = (name, fill = '#EAD9BE') => { const [x, y, w, h] = PLACES[name]; return rect(x - w / 2, y - h / 2, w, h, fill) + text(name, x, y + 4.5, name.length > 3 ? 12 : 12.5); };

/** 今天的校園 */
export function mapNow() {
  const road = smooth(ROAD), [tx, ty] = PLACES['操場'], lot = (x, y, w, h) => rect(x, y, w, h, '#EFE4CF', 'stroke="#B9A98C" stroke-width="1.6"');
  return svg(...MAP_SIZE, '今天的校園地圖', rect(0, 0, 360, 300, '#DDE8B8', OFF)
    + line('M-10 14H370', '#C9B68F', 19) + line('M-10 14H370', '#FFF9E8', 14) + text('指南路', 46, 18.5, 11.5, '#6B5B3C')
    + line('M140 20V146', '#C9B68F', 15) + line('M140 20V146', '#FFF9E8', 11)
    + river(smooth(RIVER_NOW)) + wave([[318, 221, -12], [246, 236, -10], [182, 250, -18], [106, 287, -31]]) + text('醉夢溪', 176, 282, 12.5, '#2F6F8C')
    + line(road, '#B98468', 17) + line(road, '#E7B597', 12.5) + text('四維道', 100, 104, 12.5, '#7A3F27', SANS, 'transform="rotate(10 100 104)"')
    + lot(60, 52, 48, 32) + lot(172, 52, 40, 42) + lot(232, 48, 56, 26) + lot(18, 58, 26, 26) + lot(306, 52, 36, 24)
    + at(tx, ty, `<ellipse rx="26" ry="45" fill="#7FA9D6"/><ellipse rx="17" ry="35" fill="#A6CF7E" stroke-width="1.8"/>`, 'rotate(9)') + text('操場', tx, ty + 24, 12.5)
    + block('行政大樓') + block('四維堂', '#D9D4C5') + block('圖書館') + block('法學院') + block('井塘樓')
    + rect(121, 27, 8, 15, '#84485A') + rect(151, 27, 8, 15, '#84485A') + tag('正門', 184, 34, 36)
    + [[24, 142], [206, 226], [298, 262], [240, 268]].map(([x, y], i) => at(x, y, path('M-9 0Q-14 -9 -5 -12Q0 -20 6 -12Q14 -9 9 0Z', LEAF[i % 3], 'stroke-width="1.8"'))).join('')
    + at(336, 272, dot(0, 0, 15, W, 'stroke-width="1.8"') + path('M0 -11L4.5 3L0 0L-4.5 3Z', RED, 'stroke-width="1.2"') + text('北', 0, 12, 8.5)));
}
/** 描圖紙：半透明的紙，底下今天的地圖還隱約看得到 */
const tracing = (year, body) => svg(...MAP_SIZE, '', rect(5, 5, 350, 290, '#FFFDF3', 'rx="3" stroke="#B9A67C" stroke-width="1.6" fill-opacity=".74"') + body
  + [[30, 7, -24], [330, 7, 22]].map(([x, y, r]) => at(x, y, rect(-22, -7, 44, 14, '#F2D98B', `${OFF} opacity=".85"`), `rotate(${r})`)).join('') + text(year, 48, 48, 30, RED, SERIF, 'transform="rotate(-4 48 48)"'));
const pencil = d => line(d, '#6E6A7A', 2.2, 'stroke-dasharray="7 5"');
export const mapOld = () => tracing('1974', `<path d="${smooth(RIVER_OLD)}L374 208Z" fill="none" stroke="none"/>` + river(smooth(RIVER_OLD), 17) + wave([[350, 168, -84], [320, 90, 30], [250, 102, -50], [220, 200, 80], [182, 250, -18], [106, 287, -31]]) + pencil(smooth(ROAD)) + tag('這一岸', 62, 90, 48) + tag('對岸', 304, 111, 38));
export const mapStraight = () => tracing('1988', line(smooth(RIVER_OLD.slice(0, 11)), '#5E9A4C', 19, 'stroke-dasharray="3 6" stroke-linecap="butt"') + line(smooth(RIVER_OLD.slice(0, 11)), '#BFDDA0', 14) + river(smooth(RIVER_NOW), 17) + wave([[318, 221, -12], [246, 236, -10], [182, 250, -18], [106, 287, -31]]) + pencil(smooth(ROAD)) + tag('舊河道填平', 301, 105, 74));

/* ---------- 寄語：郵票、郵戳、貼滿明信片的牆 ---------- */
/** 郵票的齒邊與面額；中間的圖是 3D 照片（desk.css 的 .ms-stamp .cu-photo） */
export function stampFrame() {
  const teeth = []; for (let i = 0; i <= 6; i++) teeth.push([4 + i * 8, 4], [4 + i * 8, 60]); for (let i = 1; i < 7; i++) teeth.push([4, 4 + i * 8], [52, 4 + i * 8]);
  return svg(56, 64, '百年郵票', rect(4, 4, 48, 56, '#fff', OFF) + teeth.map(([x, y]) => dot(x, y, 3.2, '#fff', OFF)).join('') + rect(9, 9, 38, 46, '#CFE6EE', 'stroke-width="1.6"') + text('百年', 28, 52.5, 9.5, BLUE, SERIF));
}
export const postmarkArt = () => svg(120, 56, '郵戳', `<g fill="none" stroke="${INK}" stroke-width="2">${dot(30, 28, 25, 'none')}${dot(30, 28, 18, 'none', 'stroke-width="1.4"')}${path('M58 14q7 -6 14 0t14 0t14 0t14 0M58 24q7 -6 14 0t14 0t14 0t14 0M58 34q7 -6 14 0t14 0t14 0t14 0M58 44q7 -6 14 0t14 0t14 0t14 0')}</g>` + text('木柵', 30, 26, 10.5, INK, SERIF) + text('政大', 30, 38, 10.5, INK, SERIF));
/** 一整面牆（1080 × 620），放在正中央，畫面多大就露出多少；中間空一格給玩家那一張 */
export function wallArt() {
  const PIC = ['#9CC9DD', '#A9CF8C', '#E7B597', '#D9C6E0', '#F2D98B', '#A8D3C4'], cards = [];
  const card = (x, y, r, i) => at(x, y, rect(-40, -28, 80, 56, W, 'rx="2" stroke-width="2"') + (i % 2 ? rect(-34, -22, 33, 44, PIC[i % 6], 'stroke-width="1.6"') + line('M7 -13H32M7 -3H32M7 7H24', '#B9B4A6', 2.6) : rect(-34, -22, 68, 31, PIC[i % 6], 'stroke-width="1.6"') + line('M-28 17H20', '#B9B4A6', 2.6)) + rect(-13, -34, 26, 11, '#F2D98B', `${OFF} opacity=".9"`), `rotate(${r})`);
  for (let row = 0; row < 7; row++) for (let col = 0; col < 11; col++) {
    const i = row * 11 + col, x = 540 + (col - 5) * 100 + (row % 2 ? 0 : 50) + Math.sin(i * 7) * 7, y = 310 + (row - 3) * 88 + Math.cos(i * 5) * 7;
    if (Math.abs(x - 540) > 142 || Math.abs(y - 310) > 84) cards.push(card(x.toFixed(0), y.toFixed(0), (Math.sin(i * 3) * 7).toFixed(1), i));
  }
  return svg(1080, 620, '貼滿明信片的牆', rect(0, 0, 1080, 620, '#D7E1E4', OFF) + line(Array.from({ length: 9 }, (_, i) => `M0 ${i * 70}H1080`).join(''), '#C7D3D7', 2) + cards.join(''));
}
