#!/usr/bin/env node
// Cổng nhập tài sản: kiểm tra content/ rồi sinh file cho lõi và client.
//   npm run assets            kiểm tra + ghi file sinh ra (shared/src/content.gen.ts, client/src/content.gen.js, client/public/assets/{weapons,characters}/*.glb, maps/*.bin)
//   npm run assets:check      kiểm tra + so file sinh ra với bản đã commit, không ghi (dùng trong CI)
//   npm run assets:selftest   chạy bộ kiểm tra trên các mẫu hỏng cố ý trong tools/assets/fixtures/
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';
import { loadContent } from './check.mjs';
import { buildShared, buildClient } from './gen.mjs';
import { packGlb, BUILTIN_GRIP_L } from './glb.mjs';
import { selftest } from './selftest.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_WEAPON = 'sword'; // khớp DEFAULT_WEAPON trong shared/src/data.ts
const DEFAULT_CHARACTER = 'kaykit-knight'; // khớp DEFAULT_CHARACTER trong shared/src/data.ts
const FIXTURE_CHARACTER = 'knight-grey';   // nhân vật mặc định trong các mẫu tools/assets/fixtures/
const ASSET_DIRS = ['client/public/assets/weapons', 'client/public/assets/characters', 'client/public/assets/maps'];
const DEFAULT_MAP = 'arena'; // khớp DEFAULT_MAP trong shared/src/data.ts

/** Kiểm tra một thư mục nội dung và (tuỳ chọn) so / ghi file sinh. outRoot = null: chỉ kiểm tra. Trả về Report. */
export async function run({ contentDir, outRoot = null, mode = 'write', defaultCharacter = FIXTURE_CHARACTER, defaultMap = null }) {
  const { rep, weapons, characters, maps } = await loadContent(contentDir, ROOT);
  if (!rep.errors.length && !weapons.some(w => w.id === DEFAULT_WEAPON))
    rep.error('REF', DEFAULT_WEAPON, '', `thiếu vũ khí mặc định "${DEFAULT_WEAPON}"`, 'lõi dùng nó khi id vũ khí không hợp lệ');
  if (!rep.errors.length && !characters.some(c => c.id === defaultCharacter))
    rep.error('REF', defaultCharacter, '', `thiếu nhân vật mặc định "${defaultCharacter}"`, 'dùng khi id nhân vật không hợp lệ');
  if (!rep.errors.length && defaultMap && !maps.some(m => m.id === defaultMap))
    rep.error('REF', defaultMap, '', `thiếu map mặc định "${defaultMap}"`, 'dùng khi id map không hợp lệ');
  rep.weaponCount = weapons.length; rep.characterCount = characters.length; rep.mapCount = maps.length;
  if (rep.errors.length || !outRoot) return rep;
  const client = await buildClient(weapons, packGlb, BUILTIN_GRIP_L, characters, maps);
  const outputs = [
    { rel: 'shared/src/content.gen.ts', bytes: Buffer.from(buildShared(weapons, characters, maps)) },
    { rel: 'client/src/content.gen.js', bytes: Buffer.from(client.js) },
    ...client.files,
  ];
  const extra = ASSET_DIRS.flatMap(d => existsSync(join(outRoot, d)) ? readdirSync(join(outRoot, d)).filter(f => /\.(glb|bin)$/.test(f) && !outputs.some(o => o.rel === `${d}/${f}`)).map(f => `${d}/${f}`) : []);
  rep.changed = [];
  for (const o of outputs) {
    const file = join(outRoot, o.rel), cur = existsSync(file) ? readFileSync(file) : null;
    if (cur && cur.equals(o.bytes)) continue;
    if (mode === 'check') rep.error('GEN_STALE', 'content', file, cur ? 'file sinh ra không khớp với content/' : 'thiếu file sinh ra', 'chạy `npm run assets` rồi commit cả file sinh ra');
    else { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, o.bytes); rep.changed.push(o.rel); }
  }
  for (const f of extra) {
    if (mode === 'check') rep.error('GEN_STALE', 'content', join(outRoot, f), 'file model cũ không còn dùng', 'chạy `npm run assets` (lệnh tự xoá) rồi commit');
    else { unlinkSync(join(outRoot, f)); rep.changed.push(`xoá ${f}`); }
  }
  return rep;
}

const args = process.argv.slice(2);
if (args.includes('--selftest')) {
  process.exitCode = (await selftest(run)) ? 0 : 1;
} else {
  const mode = args.includes('--check') ? 'check' : 'write';
  const rep = await run({ contentDir: join(ROOT, 'content'), outRoot: ROOT, mode, defaultCharacter: DEFAULT_CHARACTER, defaultMap: DEFAULT_MAP });
  rep.print();
  if (rep.errors.length) {
    console.log(`\n✗ ${rep.errors.length} lỗi, ${rep.warnings.length} cảnh báo.${mode === 'write' ? ' Chưa sinh file.' : ''}`);
    process.exitCode = 1;
  } else {
    console.log(`✓ ${rep.weaponCount} vũ khí, ${rep.characterCount} nhân vật, ${rep.mapCount} map hợp lệ${rep.warnings.length ? `, ${rep.warnings.length} cảnh báo` : ''}.` +
      (mode === 'check' ? ' File sinh ra khớp với content/.' : rep.changed.length ? ` Đã ghi: ${rep.changed.join(', ')}.` : ' File sinh ra không đổi.'));
  }
}
