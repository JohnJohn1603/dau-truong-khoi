#!/usr/bin/env node
// Cổng nhập tài sản: kiểm tra content/ rồi sinh file cho lõi.
//   npm run assets            kiểm tra + ghi file sinh ra
//   npm run assets:check      kiểm tra + so file sinh ra với bản đã commit, không ghi (dùng trong CI)
//   npm run assets:selftest   chạy bộ kiểm tra trên các mẫu hỏng cố ý trong tools/assets/fixtures/
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';
import { loadContent } from './check.mjs';
import { buildShared } from './gen.mjs';
import { selftest } from './selftest.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_WEAPON = 'sword'; // khớp DEFAULT_WEAPON trong shared/src/data.ts

/** Kiểm tra một thư mục nội dung và (tuỳ chọn) so / ghi file sinh. Trả về Report. */
export function run({ contentDir, sharedOut, mode }) {
  const { rep, weapons } = loadContent(contentDir, ROOT);
  if (!rep.errors.length && !weapons.some(w => w.id === DEFAULT_WEAPON))
    rep.error('REF', DEFAULT_WEAPON, '', `thiếu vũ khí mặc định "${DEFAULT_WEAPON}"`, 'lõi dùng nó khi id vũ khí không hợp lệ');
  if (rep.errors.length || !sharedOut) return rep;
  const out = buildShared(weapons);
  const cur = existsSync(sharedOut) ? readFileSync(sharedOut, 'utf8') : null;
  if (mode === 'check') {
    if (cur !== out) rep.error('GEN_STALE', 'content', sharedOut, 'file sinh ra không khớp với content/', 'chạy `npm run assets` rồi commit cả file sinh ra');
  } else if (cur !== out) {
    writeFileSync(sharedOut, out);
    rep.changed = [relative(ROOT, sharedOut)];
  }
  rep.weaponCount = weapons.length;
  return rep;
}

const args = process.argv.slice(2);
if (args.includes('--selftest')) {
  process.exitCode = selftest(run) ? 0 : 1;
} else {
  const mode = args.includes('--check') ? 'check' : 'write';
  const rep = run({ contentDir: join(ROOT, 'content'), sharedOut: join(ROOT, 'shared', 'src', 'content.gen.ts'), mode });
  rep.print();
  if (rep.errors.length) {
    console.log(`\n✗ ${rep.errors.length} lỗi, ${rep.warnings.length} cảnh báo. Chưa sinh file.`);
    process.exitCode = 1;
  } else {
    console.log(`✓ ${rep.weaponCount} vũ khí hợp lệ${rep.warnings.length ? `, ${rep.warnings.length} cảnh báo` : ''}.` +
      (mode === 'check' ? ' File sinh ra khớp với content/.' : rep.changed ? ` Đã ghi ${rep.changed.join(', ')}.` : ' File sinh ra không đổi.'));
  }
}
