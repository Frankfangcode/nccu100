/** 支線《政大的動物學生大盤點》：資料對得上，同一個人在兩個地方長得一樣，進度存得進雲端存檔 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toyLook } from '../src/actors/toy/looks.js';
import { validateSnapshot } from '../src/systems/cloud-save/snapshot.js';

const dir = new URL('../src/systems/culture/lines/rollcall/', import.meta.url), json = name => JSON.parse(fs.readFileSync(new URL(name, dir), 'utf8'));
const line = json('line.json'), facts = json('facts.json');

test('六位都有系所、學號、線索、故事和本尊介紹，學號不重複', () => {
  assert.equal(facts.order.length, 6);
  for (const id of facts.order) { const f = facts[id]; for (const key of ['name', 'dept', 'no', 'clue']) assert.ok(f[key], `${id} 少了 ${key}`); assert.equal(f.story.length, 4); assert.equal(f.back.length, 4); }
  assert.equal(new Set(facts.order.map(id => facts[id].no)).size, 6);
});
test('小冊開場和結尾是同一個人，造型要一樣', () => {
  const looks = line.npcs.filter(n => n.name === '小冊').map(n => toyLook(n.id, n.look, { title: n.title }));
  assert.equal(looks.length, 2); assert.deepEqual(looks[0], looks[1]);
});
test('任務進度和成就存得進雲端存檔', () => {
  const flags = ['asked', 'heron', 'five', 'class', ...facts.order.slice(1).map(id => `five_${id}`)].map(s => `culture_rollcall_${s}`).concat('achv_rollcall');
  assert.deepEqual(validateSnapshot({ v: 1, savedAt: 1, game: { v: 1, t: 1, flags, stories: [] } }).game.flags, flags);
});
