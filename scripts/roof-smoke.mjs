/**
 * 屋頂碰撞的瀏覽器驗收：真的開遊戲、真的跑 core/loop.js 的每一幀（只是不畫圖、時間用假的，所以很快）。
 *
 *   node scripts/roof-smoke.mjs                         四張戶外地圖全部檢查
 *     --map down,uphill-teaching,uphill-campus,dah-hsian  只跑幾張（down 是山下）
 *     --only drop,dash,rise,play,tents,time             只跑幾種檢查
 *     --trace 檔案.json                                 不檢查，只把固定亂數的走路路線存下來（比對改前改後用；沒變雄鷹的四段要完全一樣）
 *     --verbose                                         每一群建築都列出來
 *   ROOF_BASE=http://127.0.0.1:5204/   用已經開著的 vite 開發伺服器；不寫就自己開一個
 *   ROOF_BROWSER=/usr/bin/google-chrome 指定瀏覽器；不寫就用 playwright 自己的，沒裝的話找系統的 Chrome
 *
 * 檢查什麼：
 *   drop  每一群建築挑十幾到四十個點（最高點、最低點、中心、八個角、隨機），從上方丟下去。
 *         站的高度要等於模型真正的面（直接對三角形算，不經過查詢表；差 20 公分以內），不能停在室內
 *   dash  從四個方向、兩種高度水平衝進去，身體中心不能穿過任何一面牆
 *   rise  從建築旁邊、騎樓雨遮底下的地面起飛，一直往上要出得去，不能卡住
 *   play  站在屋頂上存檔再讀檔、脫困、進出室內、走出邊緣、站在會隱藏的屋頂上
 *   tents 包種茶節搭帳篷之後，帳篷頂也站得上去；收掉之後恢復
 *   time  每一幀多花的時間、查詢表大小
 * 建築怎麼來：另外寫一份正上方的高度圖（不經過 core/roof-index.js），把連在一起、比地面高 2.2 公尺以上的地方算一群。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(`--${n}`); return i < 0 ? '' : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true; };
const MAPS = String(opt('map') || 'down,uphill-teaching,uphill-campus,dah-hsian').split(','), ONLY = opt('only') ? String(opt('only')).split(',') : null, want = k => !ONLY || ONLY.includes(k);
const NAME = { down: '山下', 'uphill-teaching': '教學區', 'uphill-campus': '宿舍區', 'dah-hsian': '達賢' };

let base = process.env.ROOF_BASE, server = null;
if (!base) { const { createServer } = await import('vite'); server = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } }); await server.listen(); base = `http://127.0.0.1:${server.httpServer.address().port}/`; }
const browser = await chromium.launch({ executablePath: process.env.ROOF_BROWSER || (fs.existsSync(chromium.executablePath()) ? undefined : ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(f => fs.existsSync(f))), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const errors = [];

/** 開遊戲，換成手動推進時間。亂數固定，樹的位置和路人每次都一樣 */
async function open(save = null, query = '?debug&culture=0') {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(240000);
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 300)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await page.addInitScript(save => { let s = 12345; window.__reseed = n => { s = n; }; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; if (save) localStorage.setItem('nccu100-save', JSON.stringify(save)); }, save);
  await page.goto(base + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && !document.body.classList.contains('loading'));
  await page.evaluate(async () => {
    const real = performance.now.bind(performance), hold = []; let queue = []; window.requestAnimationFrame = f => { queue.push(f); return queue.length; };
    for (let i = 0; i < 300 && !queue.length; i++) await new Promise(r => setTimeout(r, 50));
    const [E, { POST }, I, G, R, P, T, B] = await Promise.all(['/src/core/engine.js', '/src/render/post.js', '/src/core/input.js', '/src/core/gameplay.js', '/src/core/rooms.js', '/src/core/roof.js', '/node_modules/.vite/deps/three.js', '/src/world/registry.js'].map(u => import(u).catch(() => ({}))));
    if (POST) POST.render = () => {}; E.renderer.render = (s, c) => { s.onBeforeRender?.(E.renderer, s, c, null); };
    let t = real(), out = false; const wait = window.setTimeout.bind(window);
    window.setTimeout = (f, ms = 0, ...a) => { if (!out) return wait(f, ms, ...a); hold.push({ at: t + ms, f, a }); return 1e6 + hold.length; };   // 轉場的計時也跟著假時間走
    const S = window.S = { E, I, G, R, P, T, game: window.__game, state: window.__game.state, real, heightAt: (x, z) => (S.state.room ? R.rooms[S.state.room].def.heightAt : B.heightAt)(x, z) };
    S.clock = fake => { out = fake; performance.now = fake ? () => t : real; }; S.clock(true);
    S.step = (dt = 1 / 30, n = 1) => { for (let i = 0; i < n; i++) { t += dt * 1000; const q = queue; queue = []; for (const f of q) f(t); for (let k = hold.length - 1; k >= 0; k--) if (hold[k].at <= t) hold.splice(k, 1)[0].f(); } };
    document.querySelector('#go').click(); S.step(1 / 30, 3);
    S.stop = () => { for (const k in I.keys) I.keys[k] = false; S.state.stickV = { x: 0, y: 0 }; S.state.flyHeld = false; G.vel.set(0, 0, 0); };
    S.put = (x, y, z) => { S.stop(); S.game.pos.set(x, y, z); S.state.vy = 0; S.state.grounded = false; G.camT.set(x, y + 0.9, z); S.state.camD = S.state.dist; };
    S.at = () => ({ x: S.game.pos.x, y: S.game.pos.y, z: S.game.pos.z });
    S.go = id => { R.switchTo(id); S.state.room = id; G.camT.copy(S.game.pos); S.game.state.busy = false; };
    S.eagle = () => { if (!S.state.isEagle) S.game.becomeEagle(); };
    S.table = id => { S.go(id); S.eagle(); const d = id ? R.rooms[id].def.spawn : { x: -2, z: 21 }; S.put(d.x, S.heightAt(d.x, d.z) + 4, d.z); let n = 0; do P.roofBegin(true); while (!S.game.roof().idle && n++ < 9999); return S.game.roof(); };
    /* ---------- 獨立的正上方高度圖：每 0.5 公尺一點，看得到的網格全部畫進去 ---------- */
    const SKIP = /遠山|木柵市街|貓空|天空|sky|外山坡|遠看版|植栽|竹葉|朱蕉|灌木|共用樹|leaves|草葉|umbrella/;
    const path = o => { let s = ''; for (let q = o; q; q = q.parent) s += q.name + '/'; return s; };
    const moving = o => { for (let q = o; q; q = q.parent) if (q.userData.noOcc && !q.userData.baked && !q.userData.prefab && Math.abs(q.matrixWorld.elements[12]) + Math.abs(q.matrixWorld.elements[14]) > 1e-6 && !/^bz26-(tents|programs-tent|radio-booth)$/.test(q.name)) return !/^bz26-(tents|programs-tent|radio-booth)/.test(path(o).split('/').slice(-4).join('/')); return false; };
    S.solids = sc => { sc.updateMatrixWorld(true); const list = []; sc.traverse(o => { if (!o.isMesh || !(o.layers.mask & 1)) return; const roof = /屋頂/.test(path(o)); for (let q = o; q; q = q.parent) if (!q.visible && !roof) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.side !== T.BackSide && !o.geometry.attributes.aFade && !SKIP.test(path(o)) && !moving(o)) list.push(o); }); return list; };
    S.raw = (list, B, cell) => {
      const nx = Math.ceil((B.x1 - B.x0) / cell), nz = Math.ceil((B.z1 - B.z0) / cell), top = new Float32Array(nx * nz).fill(-1e9), who = new Int32Array(nx * nz).fill(-1), M = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
      list.forEach((o, id) => {
        const g = o.geometry, P = g.attributes.position, ix = g.index, n = (ix ? ix.count : P.count) / 3;
        for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
          if (o.isInstancedMesh) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); } else M.copy(o.matrixWorld);
          for (let t = 0; t < n; t++) {
            for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, ix ? ix.getX(t * 3 + k) : t * 3 + k).applyMatrix4(M);
            const [a, b, c] = v, D = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(D) < 1e-9) continue;
            const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - B.x0) / cell - .5)), i1 = Math.min(nx - 1, Math.floor((Math.max(a.x, b.x, c.x) - B.x0) / cell - .5)), j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - B.z0) / cell - .5)), j1 = Math.min(nz - 1, Math.floor((Math.max(a.z, b.z, c.z) - B.z0) / cell - .5));
            for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const x = B.x0 + (k + .5) * cell, z = B.z0 + (j + .5) * cell, u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / D, w = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / D; if (u < 0 || w < 0 || u + w > 1) continue; const y = u * a.y + w * b.y + (1 - u - w) * c.y, q = j * nx + k; if (y > top[q]) { top[q] = y; who[q] = id; } }
          }
        }
      });
      return { nx, nz, top, who };
    };
    S.groups = id => {
      const st = S.table(id), sc = id ? R.rooms[id].scene : E.scene, B = id ? R.rooms[id].def.bounds : { x0: -265, x1: 212, z0: -242, z1: 78 }, cell = 0.5, list = S.solids(sc), { nx, nz, top, who } = S.raw(list, B, cell);
      const X = q => B.x0 + (q % nx + .5) * cell, Z = q => B.z0 + ((q / nx | 0) + .5) * cell, hi = new Uint8Array(nx * nz), lab = new Uint8Array(nx * nz), out = [];
      // 比地面高 2.2 公尺以上；四周都比它低的孤立小點（燈頭、旗桿頂）在後面用大小濾掉
      for (let q = 0; q < hi.length; q++) if (top[q] > -1e8 && st.index.floor(X(q), Z(q), 300) > S.heightAt(X(q), Z(q)) + 2.2) hi[q] = 1;
      for (let s = 0; s < hi.length; s++) {
        if (!hi[s] || lab[s]) continue; const l = [s]; lab[s] = 1; for (let h = 0; h < l.length; h++) { const q = l[h], i = q % nx; for (const r of [i + 1 < nx ? q + 1 : -1, i ? q - 1 : -1, q + nx, q - nx]) if (r >= 0 && r < hi.length && hi[r] && !lab[r]) { lab[r] = 1; l.push(r); } }
        if (l.length < 12) continue;
        const by = f => l.reduce((a, q) => f(q) > f(a) ? q : a, l[0]), cx = l.reduce((a, q) => a + X(q), 0) / l.length, cz = l.reduce((a, q) => a + Z(q), 0) / l.length, tally = {};
        for (const q of l) { let n = ''; for (let o = list[who[q]]; o && !n; o = o.parent) n = o.name; tally[n] = (tally[n] || 0) + 1; }
        const e = [by(X), by(q => -X(q)), by(Z), by(q => -Z(q))], pts = new Set([by(q => top[q]), by(q => -top[q]), by(q => -Math.hypot(X(q) - cx, Z(q) - cz)), ...e, by(q => X(q) + Z(q)), by(q => X(q) - Z(q)), by(q => Z(q) - X(q)), by(q => -X(q) - Z(q))]), n = Math.min(l.length, 11 + Math.min(30, l.length / 60 | 0));
        while (pts.size < n) pts.add(l[Math.random() * l.length | 0]);
        out.push({ zone: G.zoneOf({ x: cx, y: 0, z: cz }), model: Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0], area: l.length * cell * cell, x0: X(e[1]), x1: X(e[0]), z0: Z(e[3]), z1: Z(e[2]), cx, cz, top: top[by(q => top[q])], pts: [...pts].map(q => [X(q), Z(q), top[q]]) });
      }
      S.list = list; return out;
    };
    /** 一群建築附近的全部三角形，直接從模型抄出來（不經過屋頂查詢表） */
    S.soup = g => {
      const M = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3()), x0 = g.x0 - 6, x1 = g.x1 + 6, z0 = g.z0 - 6, z1 = g.z1 + 6, box = new T.Box3(), out = [];
      for (const o of S.list) {
        const G = o.geometry, P = G.attributes.position, ix = G.index, n = (ix ? ix.count : P.count) / 3;
        if (!o.isInstancedMesh) { if (!G.boundingBox) G.computeBoundingBox(); box.copy(G.boundingBox).applyMatrix4(o.matrixWorld); if (box.max.x < x0 || box.min.x > x1 || box.max.z < z0 || box.min.z > z1) continue; }
        for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
          if (o.isInstancedMesh) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); if (!G.boundingBox) G.computeBoundingBox(); box.copy(G.boundingBox).applyMatrix4(M); if (box.max.x < x0 || box.min.x > x1 || box.max.z < z0 || box.min.z > z1) continue; } else M.copy(o.matrixWorld);
          for (let t = 0; t < n; t++) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, ix ? ix.getX(t * 3 + k) : t * 3 + k).applyMatrix4(M); const [a, b, c] = v; if (Math.max(a.x, b.x, c.x) < x0 || Math.min(a.x, b.x, c.x) > x1 || Math.max(a.z, b.z, c.z) < z0 || Math.min(a.z, b.z, c.z) > z1) continue; out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
        }
      }
      S.near = Float64Array.from(out);
    };
    /** 腳下真正的面：對附近每一個三角形算垂直線的交點，取最接近腳的。剛好踩在邊上的時候，前後左右 3 公分都算 */
    S.foot = (x, y, z) => {
      let best = -1e9; const s = S.near;
      for (const [ex, ez] of [[0, 0], [.03, 0], [-.03, 0], [0, .03], [0, -.03]]) for (let i = 0; i < s.length; i += 9) {
        const X = x + ex, Z = z + ez, D = (s[i + 5] - s[i + 8]) * (s[i] - s[i + 6]) + (s[i + 6] - s[i + 3]) * (s[i + 2] - s[i + 8]); if (Math.abs(D) < 1e-9) continue;
        const u = ((s[i + 5] - s[i + 8]) * (X - s[i + 6]) + (s[i + 6] - s[i + 3]) * (Z - s[i + 8])) / D, w = ((s[i + 8] - s[i + 2]) * (X - s[i + 6]) + (s[i] - s[i + 6]) * (Z - s[i + 8])) / D; if (u < 0 || w < 0 || u + w > 1) continue;
        const h = u * s[i + 1] + w * s[i + 4] + (1 - u - w) * s[i + 7]; if (h < y + 0.45 && Math.abs(h - y) < Math.abs(best - y)) best = h;
      }
      // 縫的規則（core/roof.js 的 floorAt）：前後或左右 20 公分都有面、只有正中間是一條縫，就站在兩側比較低的那一面上
      if (Math.abs(best - y) > 0.2) for (const [gx, gz] of [[.2, 0], [0, .2]]) { const low = Math.min(S.under(x + gx, y, z + gz), S.under(x - gx, y, z - gz)); if (Math.abs(low - y) < Math.abs(best - y)) best = low; }
      return best;
    };
    /** 這一點不高於腳（加一階）的最高面，一樣直接從模型的三角形算 */
    S.under = (X, y, Z) => {
      let top = -1e9; const s = S.near;
      for (let i = 0; i < s.length; i += 9) {
        const D = (s[i + 5] - s[i + 8]) * (s[i] - s[i + 6]) + (s[i + 6] - s[i + 3]) * (s[i + 2] - s[i + 8]); if (Math.abs(D) < 1e-9) continue;
        const u = ((s[i + 5] - s[i + 8]) * (X - s[i + 6]) + (s[i + 6] - s[i + 3]) * (Z - s[i + 8])) / D, w = ((s[i + 8] - s[i + 2]) * (X - s[i + 6]) + (s[i] - s[i + 6]) * (Z - s[i + 8])) / D; if (u < 0 || w < 0 || u + w > 1) continue;
        const h = u * s[i + 1] + w * s[i + 4] + (1 - u - w) * s[i + 7]; if (h < y + 0.45 && h > top) top = h;
      }
      return top;
    };
    /** 鏡頭和主角之間有沒有牆 */
    S.camBlocked = () => { const c = E.camera.position, a = G.camT, dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z, l = Math.hypot(dx, dy, dz); return S.game.roof().index.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l) < l - 0.02; };
    S.drop = (x, z, y) => {
      const ix = S.game.roof().index; S.put(x, Math.max(y, ix.floor(x, z, 300)) + 1.5, z); let p = S.at(), jump = 0, n = 0, cam = 0;
      while (n++ < 900) { S.step(); const q = S.at(); jump = Math.max(jump, Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)); p = q; if (n > 1 && S.camBlocked()) cam++; if (S.state.grounded) break; }
      const g = S.heightAt(p.x, p.z), on = p.y > g + 0.9, foot = on ? S.foot(p.x, p.y, p.z) : g;
      return { p, g, on, foot, err: Math.abs(p.y - foot), jump, n, cam, landed: S.state.grounded, cover: ix.ceiling(p.x, p.z, p.y + 1.3, 300), moved: Math.hypot(p.x - x, p.z - z) };
    };
    S.dash = (x, z, y, dx, dz, far) => {
      const ix = S.game.roof().index; S.put(x, y, z); S.state.yaw = Math.atan2(-dx, -dz); I.keys.KeyW = I.keys.ShiftLeft = true; let p = S.at(), cross = 0, jump = 0, cam = 0, n = 0;
      for (; n < far / 8.2 * 30 + 30; n++) { S.game.pos.y = Math.max(y, S.heightAt(S.game.pos.x, S.game.pos.z) + 0.3); p.y = S.game.pos.y; S.state.vy = 1; S.state.grounded = false; S.step(); const q = S.at(); if (ix.crosses(p.x, p.z, q.x, q.z, p.y + 0.41, p.y + 1.4, S.heightAt(p.x, p.z) + 1)) cross++; jump = Math.max(jump, Math.hypot(q.x - p.x, q.z - p.z)); if (n && S.camBlocked()) cam++; p = q; }
      S.stop(); return { p, cross, jump, cam, n, gone: (p.x - x) * dx + (p.z - z) * dz };
    };
  });
  return page;
}

/** 固定亂數走一大段路，記下每一步的位置。改前改後的版本各跑一次，兩份檔案應該完全一樣 */
async function trace(file) {
  const page = await open(), out = {};
  for (const eagle of [false, true]) for (const map of MAPS) out[`${map}${eagle ? '-eagle' : ''}`] = await page.evaluate(([id, eagle]) => {
    window.__reseed(777); S.state.time = 500;   // 開場前跑了幾幀每次不一樣，進地圖前把亂數和時間都設回固定值
    S.go(id); if (eagle) S.eagle(); let r = 99; const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    const d = id ? S.R.rooms[id].def.spawn : { x: -2, z: 21 }, b = id ? S.R.rooms[id].def.bounds : { x0: -200, x1: 180, z0: -190, z1: 28 }, out = [];
    const spot = () => { for (let i = 0; i < 400; i++) { const q = { x: b.x0 + rnd() * (b.x1 - b.x0), z: b.z0 + rnd() * (b.z1 - b.z0) }; if (S.G.canStand(q)) return q; } return d; };
    for (let run = 0; run < 24; run++) {
      const q = run ? spot() : d; S.stop(); S.game.pos.set(q.x, S.heightAt(q.x, q.z), q.z); S.state.vy = 0; S.state.grounded = true;
      for (let i = 0; i < 260; i++) {
        if (i % 26 === 0) { S.stop(); S.state.yaw = rnd() * 6.283; S.I.keys.KeyW = true; S.I.keys.ShiftLeft = rnd() < .5; }
        if (!eagle && i % 90 === 45) S.G.jump?.();
        S.state.busy = false; S.step(i % 3 ? 1 / 60 : 1 / 25); if (S.state.room !== id) { S.go(id); break; }   // 踩到自動換地圖的入口就換下一段
        out.push(+S.game.pos.x.toFixed(4), +S.game.pos.y.toFixed(4), +S.game.pos.z.toFixed(4));
      }
    }
    return out;
  }, [map === 'down' ? null : map, eagle]);
  fs.writeFileSync(file, JSON.stringify(out)); for (const [k, v] of Object.entries(out)) console.log(`${k}：${v.length / 3} 步`); await page.close();
}

const bad = [], rows = [];
async function buildings(page, map) {
  const id = map === 'down' ? null : map, groups = await page.evaluate(id => S.groups(id), id), sum = { drop: 0, roof: 0, ground: 0, err: 0, jump: 0, dash: 0, over: 0, cross: 0, cam: 0, frames: 0 };
  for (const g of groups) {
    const r = await page.evaluate(([g, drop, dash]) => {
      const o = { drop: 0, roof: 0, ground: 0, err: 0, jump: 0, dash: 0, over: 0, cross: 0, cam: 0, frames: 0, bad: [] };
      if (drop) S.soup(g); if (drop) for (const [x, z, y] of g.pts) {
        const r = S.drop(x, z, y); o.drop++; o.frames += r.n; o.cam += r.cam; const tell = `(${x.toFixed(1)}, ${z.toFixed(1)}) 從 ${y.toFixed(2)} 上方落到 (${r.p.x.toFixed(2)}, ${r.p.y.toFixed(2)}, ${r.p.z.toFixed(2)})，真正的面 ${r.foot.toFixed(2)}`;
        if (!r.landed) o.bad.push('沒有落地 ' + tell); else if (r.on) { o.roof++; o.err = Math.max(o.err, r.err); if (r.err > 0.2) o.bad.push('高度不對 ' + tell); } else o.ground++;
        if (r.on || r.g > -5) o.jump = Math.max(o.jump, r.on ? r.jump : 0);
        if (r.cover < Infinity && r.moved < 0.4) o.bad.push(`掉進頂蓋下面 ${tell}，頭上 ${r.cover.toFixed(2)}`);
      }
      const w = g.x1 - g.x0, d = g.z1 - g.z0;
      if (dash) for (const k of [0.3, 0.75]) for (const [x, z, dx, dz, l] of [[g.x0 - 3, g.cz, 1, 0, w + 6], [g.x1 + 3, g.cz, -1, 0, w + 6], [g.cx, g.z0 - 3, 0, 1, d + 6], [g.cx, g.z1 + 3, 0, -1, d + 6]]) {
        const h = S.heightAt(x, z), y = Math.max(h + 0.5, h + (g.top - h) * k); if (S.game.roof().index.touch(x, z, 0.4, y + 0.4, y + 1.45)) continue;   // 起點本身就貼著隔壁棟
        const r = S.dash(x, z, y, dx, dz, l); o.dash++; o.frames += r.n; o.cam += r.cam; if (r.gone > l - 1) o.over++; if (r.cross) { o.cross += r.cross; o.bad.push(`穿牆 從 (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) 往 (${dx}, ${dz})，停在 (${r.p.x.toFixed(2)}, ${r.p.y.toFixed(2)}, ${r.p.z.toFixed(2)})`); }
      }
      return o;
    }, [g, want('drop'), want('dash')]);
    for (const k in sum) sum[k] = k === 'err' || k === 'jump' ? Math.max(sum[k], r[k]) : sum[k] + r[k];
    if (opt('verbose')) console.log(`  ${g.zone}（${g.model || '沒有名字'}）${g.area.toFixed(0)} 平方公尺，高 ${g.top.toFixed(1)}：丟 ${r.drop}、屋頂 ${r.roof}、地面 ${r.ground}、誤差 ${(r.err * 100).toFixed(0)} 公分；衝 ${r.dash}、穿牆 ${r.cross}`);
    for (const b of r.bad) bad.push(`${NAME[map]} ${g.zone}：${b}`);
  }
  rows.push({ 地圖: NAME[map], 建築群: groups.length, 丟下: sum.drop, 站上屋頂: sum.roof, 滑到地面: sum.ground, '最大誤差(公分)': +(sum.err * 100).toFixed(1), '單幀最大位移(公尺)': +sum.jump.toFixed(2), 水平衝: sum.dash, 穿牆: sum.cross, '鏡頭進牆／幀': `${sum.cam}／${sum.frames}` });
  assert.ok(groups.length >= 3, `${NAME[map]} 只找到 ${groups.length} 群建築`);
  return groups;
}

/** 從建築旁邊和頂蓋底下的地面起飛：只按往上、不控制方向，要自己繞得出去，飛到比建築高的地方 */
async function rise(page, map, groups) {
  const r = await page.evaluate(([groups, id]) => {
    const ix = S.game.roof().index, K = S.I.keys, out = { n: 0, covered: 0, cross: 0, slow: [], stuck: [], jump: 0 }; let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const sky = p => ix.ceiling(p.x, p.z, p.y + 1.3, 300) === Infinity;
    for (const g of groups) for (let k = 0, tries = 0; k < 6 && tries < 80; tries++) {
      const x = g.x0 - 1.5 + rnd() * (g.x1 - g.x0 + 3), z = g.z0 - 1.5 + rnd() * (g.z1 - g.z0 + 3); if (!S.G.canStand({ x, z })) continue; k++; out.n++;
      S.put(x, S.heightAt(x, z), z); S.state.grounded = true; S.step(1 / 30, 2); const under = !sky(S.at()); if (under) out.covered++;
      K.Space = true; let p = S.at(), n = 0; const top = g.top + 3;
      for (; n < 900 && p.y < top; n++) { S.state.busy = false; S.step(); const q = S.at(); out.jump = Math.max(out.jump, Math.hypot(q.x - p.x, q.z - p.z)); if (ix.crosses(p.x, p.z, q.x, q.z, p.y + 0.41, p.y + 1.4, S.heightAt(p.x, p.z) + 1)) out.cross++; p = q; if (S.state.room !== id) break; }
      if (S.state.room !== id) { S.go(id); S.stop(); continue; }
      const where = `${g.zone} (${x.toFixed(1)}, ${z.toFixed(1)})`; if (n >= 900) out.stuck.push(`${where} 停在 (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`); else if (n > 500) out.slow.push(where); S.stop();
    }
    return out;
  }, [groups, map === 'down' ? null : map]);
  console.log(`${NAME[map]}：從地面起飛 ${r.n} 次（頂蓋底下 ${r.covered} 次），出不去 ${r.stuck.length}，穿牆 ${r.cross}，單幀最大平移 ${r.jump.toFixed(2)} 公尺`); r.stuck.forEach(s => bad.push(`${NAME[map]} 起飛卡住：${s}`));
}

/** 每一幀多花的時間，用真的時鐘量 */
async function time(page, map) {
  const r = await page.evaluate(id => {
    const { P, real } = S; S.go(id); S.eagle(); S.state.isEagle = true; const d = id ? S.R.rooms[id].def.spawn : { x: 0, z: -60 }; S.put(d.x, S.heightAt(d.x, d.z), d.z); S.state.grounded = true; S.P.roofBegin(false);
    const med = f => { const a = []; for (let k = 0; k < 9; k++) { const t = real(); for (let i = 0; i < 2000; i++) f(i); a.push((real() - t) / 2000); } return a.sort((x, y) => x - y)[4]; };
    S.state.isEagle = false; late0(); const person = med(() => P.roofBegin(false)); S.state.isEagle = true; function late0() {}
    let n = 0; do P.roofBegin(true); while (!S.game.roof().idle && n++ < 9999); const st = S.game.roof(); st.index.trim();
    const box = id ? S.R.rooms[id].def.bounds : { x0: -200, x1: 180, z0: -190, z1: 28 }, prev = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0 }; let s = 5; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    const spots = Array.from({ length: 2000 }, () => { const x = box.x0 + rnd() * (box.x1 - box.x0), z = box.z0 + rnd() * (box.z1 - box.z0); return [x, S.heightAt(x, z) + rnd() * 20, z]; }), dir = new S.T.Vector3(), eye = new S.T.Vector3();
    const idle = med(i => S.heightAt(spots[i][0], spots[i][2])), fly = med(i => { const a = spots[i]; prev.x = a[0]; prev.y = a[1]; prev.z = a[2]; q.x = a[0] + 0.1; q.y = a[1] - 0.04; q.z = a[2] + 0.08; P.roofStep(q, prev, 1 / 60, false); }), cam = med(i => { const a = spots[i]; dir.set(0.8, 0.3, 0.52).normalize(); P.roofCamera(eye.set(a[0], a[1] + 0.9, a[2]), dir, 6, 1 / 60); });
    let worst = 0; for (let i = 0; i < 2000; i++) { const a = spots[i], t = real(); prev.x = a[0]; prev.y = a[1]; prev.z = a[2]; q.x = a[0] + 0.1; q.y = a[1] - 0.04; q.z = a[2] + 0.08; P.roofStep(q, prev, 1 / 60, false); dir.set(0.8, 0.3, 0.52).normalize(); P.roofCamera(eye.set(a[0], a[1] + 0.9, a[2]), dir, 6, 1 / 60); worst = Math.max(worst, real() - t); }
    // 建表：真的時鐘、真的預算，看總共多久、最長的一幀多久
    S.clock(false); S.go(id); st.scan.records.clear(); st.scan.ids = 0; const R2 = new st.scan.constructor(st.scan.root, new st.index.constructor({ x0: st.index.x0, x1: st.index.x1, z0: st.index.z0, z1: st.index.z1 }), { low: st.scan.low }); let total = 0, frames = 0, longest = 0; while (!R2.idle) { const t = real(); R2.work(3, d.x, d.z); const e = real() - t; total += e; longest = Math.max(longest, e); frames++; }
    R2.restart(); let again = 0; while (!R2.idle) { const t = real(); R2.work(3, d.x, d.z); again += real() - t; } S.clock(true);
    return { person, idle, fly, cam, worst, total, frames, longest, again, tri: st.triangles, mb: st.index.bytes / 1e6 };
  }, map === 'down' ? null : map);
  console.log(`${NAME[map]}：沒變雄鷹每幀 ${(r.person * 1000).toFixed(3)} 微秒；飛行每幀 移動 ${r.fly.toFixed(4)} 毫秒（其中查地面高度 ${r.idle.toFixed(4)}）、鏡頭 ${r.cam.toFixed(4)} 毫秒，最慢一幀 ${r.worst.toFixed(2)}；建表共 ${r.total.toFixed(0)} 毫秒分 ${r.frames} 幀，最長一幀 ${r.longest.toFixed(1)}，重新巡一次 ${r.again.toFixed(1)}；${r.tri} 個三角形，${r.mb.toFixed(2)} MB`);
}

/** 站在屋頂上會遇到的事 */
async function play() {
  const page = await open(), ok = (v, m) => { console.log(`  ${v ? '過' : '沒過'}　${m}`); if (!v) bad.push(m); };
  const r = await page.evaluate(() => {
    const o = {}, K = S.I.keys; S.table(null); S.state.haveMap = true;
    const land = (x, z, y = 60) => { S.put(x, y, z); let n = 0; while (!S.state.grounded && n++ < 1500) S.step(); return S.at(); };
    // 先在圖書館前面的地面站一下再起飛，然後站上屋頂：站穩、走路、存檔
    S.put(-40, 0, -72); S.state.grounded = true; S.step(1 / 30, 10); window.dispatchEvent(new Event('pagehide')); o.before = JSON.parse(localStorage.getItem('nccu100-save')).spot;
    const lib = land(-46, -112); o.lib = lib; o.on = S.game.roof().on; S.step(1 / 30, 60); o.still = S.at();
    window.dispatchEvent(new Event('pagehide')); o.saved = JSON.parse(localStorage.getItem('nccu100-save'));
    // 走出邊緣：往下飄，速度跟飛行一樣，不會被拉回去
    S.state.yaw = Math.PI; K.KeyW = true; let edge = null, maxDrop = 0, back = 0, p = S.at(); for (let i = 0; i < 700; i++) { S.step(); const q = S.at(); if (!edge && !S.state.grounded) edge = q; if (edge) { maxDrop = Math.max(maxDrop, p.y - q.y); if (q.z < p.z - 0.05) back++; } p = q; if (edge && S.state.grounded) break; } S.stop();
    o.edge = edge; o.end = S.at(); o.maxDrop = maxDrop; o.back = back; o.endG = S.heightAt(o.end.x, o.end.z);
    // 脫困
    land(-46, -112); const t = S.G.recoveryTarget(false); o.rescue = S.G.recoverPlayer(t); S.step(1 / 30, 5); o.rescued = S.at(); o.rescuedG = S.heightAt(o.rescued.x, o.rescued.z); o.rescuedOn = S.game.roof().on;
    // 四維堂正面屋頂：Wenz 躲在這裡（登記過高度的平台），站的高度要跟以前一樣
    o.siwei = land(0, -77.5, 30); S.step(1 / 30, 30); o.siwei2 = S.at();
    // 從屋頂進室內再出來
    land(0, -90, 40); S.G.enterRoom('siwei-hall'); S.step(1 / 30, 90); o.room = S.state.room; o.inside = S.at(); S.G.exitRoom(); S.step(1 / 30, 90); o.out = S.at(); o.outRoom = S.state.room; o.outG = S.heightAt(o.out.x, o.out.z); o.outGround = S.state.grounded;
    return o;
  });
  const near = (a, b, d = 0.05) => Math.abs(a - b) < d;
  ok(r.on && r.lib.y > 10 && near(r.still.y, r.lib.y, 0.01) && near(r.still.x, r.lib.x, 0.01), `圖書館屋頂站得住（高 ${r.lib.y.toFixed(2)}，兩秒後沒有移動）`);
  ok(r.edge && r.maxDrop < 0.1 && r.back === 0 && near(r.end.y, r.endG, 0.01), `走出邊緣往下飄到地面（每幀最多降 ${(r.maxDrop * 100).toFixed(0)} 公分，沒有被拉回）`);
  ok(r.rescue && !r.rescuedOn && near(r.rescued.y, r.rescuedG, 0.01), `在屋頂上按脫困，回到地面 (${r.rescued.x.toFixed(1)}, ${r.rescued.z.toFixed(1)})`);
  ok(near(r.siwei2.y, 12, 0.01), `四維堂正面屋頂高度不變（${r.siwei2.y.toFixed(2)}）`);
  ok(r.room === 'siwei-hall' && r.outRoom === null && r.outGround && near(r.out.y, r.outG, 0.01), '從屋頂進室內再出來，站在門口地面');
  ok(r.before && r.saved.spot && r.saved.spot.x === r.before.x && r.saved.spot.z === r.before.z, `站在屋頂時存檔，記的是最後站過的地面（${r.saved.spot?.x}, ${r.saved.spot?.z}）`);
  await page.close();
  const again = await open({ ...r.saved, isEagle: true }), a = await again.evaluate(() => { S.step(1 / 30, 30); const p = S.at(); return { p, g: S.heightAt(p.x, p.z), grounded: S.state.grounded, stand: S.G.canStand(p), eagle: S.state.isEagle }; });
  ok(a.eagle && a.grounded && a.stand && near(a.p.y, a.g, 0.01) && near(a.p.x, r.saved.spot?.x ?? 0, 0.5), `讀檔後站在地面 (${a.p.x.toFixed(1)}, ${a.p.y.toFixed(1)}, ${a.p.z.toFixed(1)})`);
  // 九舍大廳：鏡頭在上方時屋頂會藏起來，人在屋頂上時要留著
  const c = await again.evaluate(() => { S.table('uphill-campus'); S.put(31, 40, -28); let n = 0; while (!S.state.grounded && n++ < 900) S.step(); const roof = S.R.rooms['uphill-campus'].scene.getObjectByName('九舍大廳屋頂'); S.step(1 / 30, 10); const top = S.at(), seen = roof?.visible; S.G.recoverPlayer(S.G.recoveryTarget(false)); S.step(); return { top, seen, has: !!roof }; });
  ok(!c.has || c.seen && c.top.y > 18, `九舍大廳屋頂站得上去也看得到（高 ${c.top.y.toFixed(2)}）`);
  await again.close();
}

/** 包種茶節：帳篷搭起來之後站得上去，收掉之後恢復 */
async function tents() {
  const page = await open(), r = await page.evaluate(() => {
    S.table(null); const g = S.E.scene.getObjectByName('bz26-tents'); if (!g) return null; g.updateMatrixWorld(true);
    const spots = g.children.map(c => [c.matrixWorld.elements[12], c.matrixWorld.elements[14], c.name]), before = [], after = [], gone = []; const land = (x, z) => { S.put(x, 9, z); let n = 0; while (!S.state.grounded && n++ < 400) S.step(); return S.at().y - S.heightAt(x, z); };
    for (const [x, z] of spots) before.push(land(x, z)); g.visible = true; S.put(0, 20, -40); S.state.vy = 0; for (let i = 0; i < 90; i++) { S.put(0, 20, -40); S.step(); } for (const [x, z] of spots) after.push(land(x, z)); g.visible = false; for (let i = 0; i < 90; i++) { S.put(0, 20, -40); S.step(); } for (const [x, z] of spots) gone.push(land(x, z));
    return { spots, before, after, gone };
  });
  if (!r) { console.log('  沒有包種茶節的帳篷，略過'); await page.close(); return; }
  const up = r.after.filter(h => h > 2).length, same = r.gone.every((h, i) => Math.abs(h - r.before[i]) < 0.05); console.log(`  帳篷 ${r.spots.length} 頂：搭起來後站得上去 ${up} 頂（高 ${Math.min(...r.after).toFixed(2)} 到 ${Math.max(...r.after).toFixed(2)}），收掉後${same ? '恢復' : '沒有恢復'}`);
  if (up < r.spots.length) bad.push(`有 ${r.spots.length - up} 頂帳篷站不上去：${r.after.map((h, i) => h > 2 ? '' : r.spots[i][2]).filter(Boolean).join('、')}`); if (!same) bad.push('帳篷收掉之後高度沒有恢復'); await page.close();
}

try {
  if (opt('trace')) await trace(String(opt('trace')));
  else {
    if (['drop', 'dash', 'rise', 'time'].some(want)) { const page = await open(); for (const map of MAPS) { let groups = null; if (want('drop') || want('dash')) groups = await buildings(page, map); if (want('rise')) await rise(page, map, groups || await page.evaluate(id => S.groups(id), map === 'down' ? null : map)); if (want('time')) await time(page, map); } await page.close(); }
    if (rows.length) console.table(rows);
    if (want('play')) { console.log('站在屋頂上：'); await play(); }
    if (want('tents')) { console.log('包種茶節：'); await tents(); }
    bad.slice(0, 80).forEach(b => console.log('沒過　' + b)); assert.equal(bad.length, 0, `${bad.length} 項沒過`); assert.deepEqual(errors, [], '遊戲丟出錯誤'); console.log('屋頂碰撞檢查全部通過');
  }
} finally { await browser.close(); await server?.close(); }
