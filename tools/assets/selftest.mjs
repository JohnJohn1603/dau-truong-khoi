// Tự kiểm bộ kiểm tra: mỗi thư mục trong fixtures/ là một content/ hỏng cố ý, expect.json ghi mã lỗi phải bắt được.
// Thêm mã lỗi mới thì thêm một mẫu ở đây, để chắc nó thật sự bắt được lỗi.
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const FIX = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

export async function selftest(run) {
  let ok = true;
  const line = (pass, name, detail) => { console.log(`${pass ? '✓' : '✗'} ${name}${detail ? ': ' + detail : ''}`); if (!pass) ok = false; };
  for (const name of readdirSync(FIX).sort()) {
    const dir = join(FIX, name);
    const expect = JSON.parse(readFileSync(join(dir, 'expect.json'), 'utf8'));
    const rep = await run({ contentDir: join(dir, 'content') });
    const got = rep.items.filter(i => i.level === 'error').map(i => i.code);
    if (!expect.codes.length) { line(got.length === 0, name, got.length ? `không mong có lỗi, nhận ${got.join(', ')}` : 'không lỗi'); continue; }
    const missing = expect.codes.filter(c => !got.includes(c));
    line(!missing.length, name, missing.length ? `thiếu mã ${missing.join(', ')} (nhận: ${got.join(', ') || 'không lỗi'})` : expect.codes.join(', '));
  }
  // GEN_STALE: file sinh ra bị sửa tay, thiếu, hoặc còn model cũ không dùng
  const tmp = mkdtempSync(join(tmpdir(), 'dtk-assets-'));
  try {
    const content = join(FIX, 'glb-ok', 'content'), gen = join(tmp, 'shared', 'src', 'content.gen.ts');
    await run({ contentDir: content, outRoot: tmp, mode: 'write' });
    const fresh = await run({ contentDir: content, outRoot: tmp, mode: 'check' });
    line(!fresh.errors.length, 'gen-fresh', fresh.errors.length ? 'file vừa sinh lại bị báo lệch: ' + fresh.errors.map(e => e.msg).join('; ') : 'vừa sinh thì khớp');
    writeFileSync(gen, readFileSync(gen, 'utf8').replace(/dmg: \d+/, 'dmg: 999'));
    const stale = await run({ contentDir: content, outRoot: tmp, mode: 'check' });
    line(stale.items.some(i => i.code === 'GEN_STALE'), 'gen-stale', 'GEN_STALE khi file sinh ra bị sửa');
    await run({ contentDir: content, outRoot: tmp, mode: 'write' });
    writeFileSync(join(tmp, 'client', 'public', 'assets', 'weapons', 'old-00000000.glb'), 'x');
    const extra = await run({ contentDir: content, outRoot: tmp, mode: 'check' });
    line(extra.items.some(i => i.code === 'GEN_STALE'), 'gen-extra', 'GEN_STALE khi còn model cũ');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log(ok ? '\n✓ Bộ kiểm tra bắt đúng mọi mẫu hỏng.' : '\n✗ Có mẫu không bị bắt.');
  return ok;
}
