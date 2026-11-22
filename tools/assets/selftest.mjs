// Tự kiểm bộ kiểm tra: mỗi thư mục trong fixtures/ là một content/ hỏng cố ý, expect.json ghi mã lỗi phải bắt được.
// Thêm mã lỗi mới thì thêm một mẫu ở đây, để chắc nó thật sự bắt được lỗi.
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const FIX = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

export function selftest(run) {
  let ok = true;
  const line = (pass, name, detail) => { console.log(`${pass ? '✓' : '✗'} ${name}${detail ? ': ' + detail : ''}`); if (!pass) ok = false; };
  for (const name of readdirSync(FIX).sort()) {
    const dir = join(FIX, name);
    const expect = JSON.parse(readFileSync(join(dir, 'expect.json'), 'utf8'));
    const rep = run({ contentDir: join(dir, 'content'), sharedOut: null });
    const got = rep.items.filter(i => i.level === 'error').map(i => i.code);
    if (!expect.codes.length) { line(got.length === 0, name, got.length ? `không mong có lỗi, nhận ${got.join(', ')}` : 'không lỗi'); continue; }
    const missing = expect.codes.filter(c => !got.includes(c));
    line(!missing.length, name, missing.length ? `thiếu mã ${missing.join(', ')} (nhận: ${got.join(', ') || 'không lỗi'})` : expect.codes.join(', '));
  }
  // GEN_STALE: file sinh ra bị sửa tay hoặc quên chạy lại `npm run assets`
  const tmp = mkdtempSync(join(tmpdir(), 'dtk-assets-'));
  try {
    const out = join(tmp, 'content.gen.ts'), content = join(FIX, 'ok', 'content');
    run({ contentDir: content, sharedOut: out, mode: 'write' });
    const fresh = run({ contentDir: content, sharedOut: out, mode: 'check' });
    line(!fresh.errors.length, 'gen-fresh', fresh.errors.length ? 'file vừa sinh lại bị báo lệch' : 'vừa sinh thì khớp');
    writeFileSync(out, readFileSync(out, 'utf8').replace(/dmg: \d+/, 'dmg: 999'));
    const stale = run({ contentDir: content, sharedOut: out, mode: 'check' });
    line(stale.items.some(i => i.code === 'GEN_STALE'), 'gen-stale', 'GEN_STALE');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log(ok ? '\n✓ Bộ kiểm tra bắt đúng mọi mẫu hỏng.' : '\n✗ Có mẫu không bị bắt.');
  return ok;
}
