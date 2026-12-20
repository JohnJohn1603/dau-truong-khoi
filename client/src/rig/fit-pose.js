// Bộ tư thế hai tay cho nhân vật tỉ lệ chibi (đầu to, chân tay ngắn).
// Bộ gốc (BUILTIN_RIG.twoHand) đặt tay cho hiệp sĩ cao; ở đây mỗi điểm tay được:
//  1. co quanh tâm hai vai theo tỉ lệ độ dài tay (giữ hướng đòn: vung từ phải sang trái, giơ cao, đâm thẳng);
//  2. đẩy ra khỏi hộp đầu (cộng bề dày bàn tay) theo hướng ngắn nhất mà tay phải còn với tới:
//     sang ngang, ra trước, hoặc xuống dưới cằm. Đầu to hơn tầm tay thì đòn "giơ cao" thành nâng kiếm trước ngực, dưới cằm
//     (tay trái cũng phải nắm cán nên không thể đưa tay sang cạnh đầu).
// Kết quả chỉ là hình: tầm đánh và thời điểm chạm của lõi không đổi.
import { BUILTIN_RIG } from './builtin-knight.js';

const KD = BUILTIN_RIG.dims, HAND = .09, cache = new WeakMap();
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);

/** v: dữ liệu nhân vật trong content.gen.js (dims, headBox, torsoBox). Trả về bảng cùng dạng BUILTIN_RIG.twoHand, có cache. */
export function fitTwoHand(v) {
  if (cache.has(v)) return cache.get(v);
  const D = v.dims, s = (D.armA + D.armB) / (KD.armA + KD.armB), reach = (D.armA + D.armB) * .93;
  const S0 = [0, KD.torsoY + KD.shY, -KD.shFwd], S1 = [0, D.torsoY + D.shY, -D.shFwd], SR = [D.shX, S1[1], S1[2]];
  const H = v.headBox;
  // chỉ tránh đầu; thân thì để vặn eo + IK lo (tay ngắn vòng qua bụng bằng cách xoay ngực, như hiệp sĩ chibi cũ)
  const boxes = [{ y: D.neckY, b: H, below: true }]; // dưới cằm được
  const ok = p => len(sub(p, SR)) <= reach;
  const out = {};
  for (const [key, p0] of Object.entries(BUILTIN_RIG.twoHand)) {
    let p = S1.map((c, i) => c + (p0[i] - S0[i]) * s);
    for (const { y, b, below } of boxes) {
      const x0 = b.hx + HAND, z0 = b.hz + HAND, lo = y + b.y0 - HAND - .01, hi = y + b.y1 + HAND;
      if (Math.abs(p[0]) >= x0 || Math.abs(p[2]) >= z0 || p[1] <= lo || p[1] >= hi) continue; // không chạm
      const cands = [[p[0] >= -.02 ? x0 : -x0, p[1], p[2]], [p[0], p[1], -z0]];
      if (below) cands.push([p[0], lo, p[2]]);
      cands.sort((a, c) => len(sub(a, p)) - len(sub(c, p)));
      p = cands.find(ok) || cands[0];
    }
    // tay phải không với quá tầm: kéo về phía vai
    const d = sub(p, SR), l = len(d);
    if (l > reach) p = SR.map((c, i) => c + d[i] * reach / l);
    out[key] = p.map(c => +c.toFixed(3));
  }
  cache.set(v, out);
  return out;
}
