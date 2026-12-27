/**
 * 公仔角色（src/actors/toy）：每個角色用到的零件都要在零件檔裡，合成出來的網格要完整、面數不超過上限。
 * 改了 looks.js、content 的外觀設定，或重新烘焙 toy.bin 之後，靠這支測試抓出對不上的地方。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = path.join(root, 'src/actors/toy');
const { loadToyParts, toyLib } = await import('../../src/actors/toy/parts.js');
const { toyLook, heroLook, stripLook, HERO_OUTFITS } = await import('../../src/actors/toy/looks.js');
const { buildToyGeometry } = await import('../../src/actors/toy/build.js');
const { CREATURES } = await import('../../src/actors/toy/creature.js');
const { TOY_CATALOG, heroStyleFrom, validateToyLook } = await import('../../src/actors/toy/wardrobe.js');
await loadToyParts('data:application/octet-stream;base64,' + fs.readFileSync(path.join(dir, 'toy.bin')).toString('base64'));

/** content 裡所有有外觀設定的人 */
function people() {
  const out = [], walk = (o, id) => { if (Array.isArray(o)) o.forEach(v => walk(v, id)); else if (o && typeof o === 'object') { const me = o.id || id; if (o.look && typeof o.look === 'object') out.push([me, o.look, o.title || o.tag || '']); Object.values(o).forEach(v => walk(v, me)); } };
  const content = path.join(root, 'src/content');
  for (const f of fs.readdirSync(content).filter(f => f.endsWith('.json'))) walk(JSON.parse(fs.readFileSync(path.join(content, f), 'utf8')), f);
  return out;
}
const festival = [...Array.from({ length: 40 }, (_, i) => `bz26-D${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 13 }, (_, i) => `bz26-C${String(i + 1).padStart(2, '0')}`)];
const missing = look => look.parts.filter(n => !toyLib().parts[n]);

/** 面數上限 [近看, 遠看]，不含描邊。主角同一時間只有一個，給多一點 */
const NPC_LIMIT = [14000, 5000], HERO_LIMIT = [23000, 7000];
function checkMesh(look, name, limits = NPC_LIMIT) {
  for (const [lod, limit] of limits.entries()) {
    const g = buildToyGeometry(look, lod), pos = g.getAttribute('position').array, w = g.getAttribute('skinWeight').array, bone = g.getAttribute('skinIndex').array, n = pos.length / 3, tri = g.index.count / 3;
    assert.ok(tri > 300 && tri <= limit, `${name} 精細度 ${lod}：${tri} 個三角形，上限 ${limit}`);
    assert.ok(pos.every(Number.isFinite), `${name}：頂點座標不完整`);
    assert.ok(g.index.array.every(i => i < n), `${name}：索引超出頂點數`);
    assert.ok(bone.every(b => b < toyLib().bones.length), `${name}：骨頭編號超出範圍`);
    for (let i = 0; i < n; i++) if (w[i * 4] + w[i * 4 + 1] !== 255) assert.fail(`${name}：第 ${i} 個頂點的骨頭權重加起來不是 1`);
    g.dispose();
  }
}

test('每個路人用到的零件都在零件檔裡', () => {
  const list = people(); assert.ok(list.length > 25, `只找到 ${list.length} 個人`);
  for (const [id, look, title] of list) if (look.fur === undefined) assert.deepEqual(missing(toyLook(id, look, { title })), [], id);
  for (const id of festival) for (const hat of [false, true]) assert.deepEqual(missing(toyLook(id, {}, { costume: true, hat })), [], id);
});

test('只有老校長有鬍子，其他戴帽子的路人不會拿到他的頭', () => {
  for (const [id, look, title] of people()) if (look.cap) assert.equal(toyLook(id, look, { title }).parts[0] === 'head.oldcap', id === 'old-principal', id);
});

test('路人、主角每套衣服、動物都能合成完整的網格', () => {
  const seen = new Set();
  for (const [id, look, title] of people()) { if (look.fur !== undefined) continue; const l = toyLook(id, look, { title }), key = l.parts.join(); if (!seen.has(key)) { seen.add(key); checkMesh(l, id); } }
  for (const outfit of Object.keys(HERO_OUTFITS)) for (const hat of [false, true]) checkMesh(heroLook({ outfit, hat }), `主角 ${outfit}`, HERO_LIMIT);
  for (const [kind, c] of Object.entries(CREATURES)) checkMesh({ parts: [c.part], palette: c.palette }, kind);
});

test('換衣間每個選項都有對應的零件，壞掉的設定會被擋下來', () => {
  const base = { schemaVersion: 1, actorId: 'player', slots: {} };
  for (const [slot, items] of Object.entries(TOY_CATALOG)) for (const { id } of items) assert.deepEqual(missing(heroLook(heroStyleFrom(validateToyLook({ ...base, slots: { [slot]: id } })))), [], `${slot}/${id}`);
  assert.deepEqual(validateToyLook(base).slots.outfit, 'default');
  for (const bad of [null, {}, { ...base, actorId: 'cop' }, { ...base, slots: { wings: 'default' } }, { ...base, slots: { top: 'javascript' } }]) assert.throws(() => validateToyLook(bad));
});

test('卸下頭髮或帽子之後，換上的零件也都存在', () => {
  for (const [id, look, title] of people()) if (look.fur === undefined) for (const gone of [{ hair: true }, { headwear: true }, { accessory: true }]) assert.deepEqual(missing(stripLook(toyLook(id, look, { title }), gone)), [], id);
});
