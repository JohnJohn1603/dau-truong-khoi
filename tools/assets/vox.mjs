// Đọc / ghi file .vox của MagicaVoxel (định dạng 150 / 200). Chỉ dùng phần cần cho map: các model, vị trí của chúng trong
// cảnh (nút nTRN / nGRP / nSHP), lớp ẩn (LAYR) và bảng màu (RGBA). Bỏ qua chất liệu, camera, ghi chú.
// Toạ độ trả về là toạ độ thế giới của MagicaVoxel: X sang phải, Y ra trước, Z lên trên (đơn vị: khối).

const str4 = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

/** Đọc .vox. Trả về { voxels: [[X, Y, Z, màu 1..255]], palette: ['#rrggbb' × 256] (palette[i] là màu i + 1), models, warnings }.
 *  Ném lỗi (Error với message tiếng Việt) khi file hỏng hoặc dùng tính năng không hỗ trợ. */
export function readVox(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 20 || str4(b, 0) !== 'VOX ') throw new Error('không phải file .vox của MagicaVoxel (thiếu chữ ký "VOX ")');
  if (str4(b, 8) !== 'MAIN') throw new Error('file .vox thiếu khối MAIN');
  const models = [], nodes = new Map(), layers = new Map(), warnings = [];
  let palette = null, size = null;
  let o = 20 + dv.getUint32(12, true); // nội dung của MAIN (thường rỗng), các khối con nằm sau
  const end = Math.min(b.length, 20 + dv.getUint32(12, true) + dv.getUint32(16, true));
  const rdStr = p => { const n = dv.getUint32(p.o, true); p.o += 4; const s = new TextDecoder().decode(b.subarray(p.o, p.o + n)); p.o += n; return s; };
  const rdDict = p => { const n = dv.getUint32(p.o, true); p.o += 4; const d = {}; for (let i = 0; i < n; i++) { const k = rdStr(p); d[k] = rdStr(p); } return d; };
  while (o + 12 <= end) {
    const id = str4(b, o), n = dv.getUint32(o + 4, true), kids = dv.getUint32(o + 8, true), c = o + 12;
    if (c + n > b.length) throw new Error(`file .vox bị cắt cụt ở khối ${id}`);
    const p = { o: c };
    if (id === 'SIZE') size = [dv.getUint32(c, true), dv.getUint32(c + 4, true), dv.getUint32(c + 8, true)];
    else if (id === 'XYZI') {
      if (!size) throw new Error('khối XYZI đứng trước SIZE');
      const cnt = dv.getUint32(c, true), v = [];
      for (let i = 0; i < cnt; i++) { const q = c + 4 + i * 4; v.push([b[q], b[q + 1], b[q + 2], b[q + 3]]); }
      models.push({ size, voxels: v }); size = null;
    } else if (id === 'RGBA') {
      palette = [];
      for (let i = 0; i < 256; i++) { const q = c + i * 4; palette.push('#' + [b[q], b[q + 1], b[q + 2]].map(x => x.toString(16).padStart(2, '0')).join('')); }
    } else if (id === 'nTRN') {
      const nid = dv.getUint32(p.o, true); p.o += 4; const attr = rdDict(p);
      const child = dv.getUint32(p.o, true); p.o += 8; // + id dành riêng
      const layer = dv.getInt32(p.o, true); p.o += 4; const frames = dv.getUint32(p.o, true); p.o += 4;
      const fr = []; for (let i = 0; i < frames; i++) fr.push(rdDict(p));
      nodes.set(nid, { kind: 'trn', child, layer, hidden: attr._hidden === '1', t: fr[0]?._t, r: fr[0]?._r });
    } else if (id === 'nGRP') {
      const nid = dv.getUint32(p.o, true); p.o += 4; const attr = rdDict(p);
      const cnt = dv.getUint32(p.o, true); p.o += 4; const ch = []; for (let i = 0; i < cnt; i++) { ch.push(dv.getUint32(p.o, true)); p.o += 4; }
      nodes.set(nid, { kind: 'grp', children: ch, hidden: attr._hidden === '1' });
    } else if (id === 'nSHP') {
      const nid = dv.getUint32(p.o, true); p.o += 4; const attr = rdDict(p);
      const cnt = dv.getUint32(p.o, true); p.o += 4; const ms = []; for (let i = 0; i < cnt; i++) { ms.push(dv.getUint32(p.o, true)); p.o += 4; rdDict(p); }
      nodes.set(nid, { kind: 'shp', models: ms, hidden: attr._hidden === '1' });
    } else if (id === 'LAYR') {
      const lid = dv.getInt32(p.o, true); p.o += 4; const attr = rdDict(p);
      layers.set(lid, { hidden: attr._hidden === '1', name: attr._name || '' });
    }
    o = c + n + kids; // khối con của khối khác MAIN: không dùng, bỏ qua
  }
  if (!models.length) throw new Error('file .vox không có model nào');
  if (!palette) throw new Error('file .vox thiếu bảng màu (RGBA)');

  // đặt các model theo cây cảnh; file cũ không có cây cảnh: một model ở gốc
  const placed = [];
  const centre = (sz, v) => [v[0] - Math.floor(sz[0] / 2), v[1] - Math.floor(sz[1] / 2), v[2] - Math.floor(sz[2] / 2)];
  if (!nodes.size) { if (models.length > 1) warnings.push('file có nhiều model nhưng không có thông tin vị trí: các model chồng lên nhau ở gốc'); for (const m of models) placed.push({ m, t: [0, 0, 0] }); }
  else {
    const walk = (nid, t, depth) => {
      const nd = nodes.get(nid); if (!nd || depth > 64 || nd.hidden) return;
      if (nd.kind === 'trn') {
        if (layers.get(nd.layer)?.hidden) return;
        if (nd.r && nd.r !== '4') throw new Error('có model bị xoay trong cảnh (thuộc tính _r): MagicaVoxel chưa áp phép xoay vào khối. Hãy bỏ xoay, hoặc dùng Tool → Rotate trên chính model');
        const d = nd.t ? nd.t.split(/\s+/).map(Number) : [0, 0, 0];
        walk(nd.child, [t[0] + d[0], t[1] + d[1], t[2] + d[2]], depth + 1);
      } else if (nd.kind === 'grp') for (const ch of nd.children) walk(ch, t, depth + 1);
      else for (const mi of nd.models) { const m = models[mi]; if (m) placed.push({ m, t }); }
    };
    walk(0, [0, 0, 0], 0);
  }
  const voxels = [];
  for (const { m, t } of placed) for (const v of m.voxels) { const c = centre(m.size, v); voxels.push([c[0] + t[0], c[1] + t[1], c[2] + t[2], v[3]]); }
  return { voxels, palette, models: placed.length, warnings };
}

/** Ghi một model .vox (định dạng 150, không cây cảnh). voxels: [[x, y, z, màu 1..255]] trong khoảng [0, size); palette: 255 màu '#rrggbb' (màu 1..255). */
export function writeVox(size, voxels, palette) {
  const chunk = (id, content, kids = new Uint8Array(0)) => {
    const out = new Uint8Array(12 + content.length + kids.length), dv = new DataView(out.buffer);
    for (let i = 0; i < 4; i++) out[i] = id.charCodeAt(i);
    dv.setUint32(4, content.length, true); dv.setUint32(8, kids.length, true);
    out.set(content, 12); out.set(kids, 12 + content.length); return out;
  };
  const sz = new Uint8Array(12); new DataView(sz.buffer).setUint32(0, size[0], true); new DataView(sz.buffer).setUint32(4, size[1], true); new DataView(sz.buffer).setUint32(8, size[2], true);
  const xyzi = new Uint8Array(4 + voxels.length * 4); new DataView(xyzi.buffer).setUint32(0, voxels.length, true);
  voxels.forEach((v, i) => xyzi.set(v, 4 + i * 4));
  const rgba = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) { const h = palette[i] || '#000000'; const n = parseInt(h.slice(1), 16); rgba.set([n >> 16 & 255, n >> 8 & 255, n & 255, 255], i * 4); }
  const kids = [chunk('SIZE', sz), chunk('XYZI', xyzi), chunk('RGBA', rgba)];
  const all = new Uint8Array(kids.reduce((s, k) => s + k.length, 0)); let p = 0; for (const k of kids) { all.set(k, p); p += k.length; }
  const main = chunk('MAIN', new Uint8Array(0), all);
  const head = new Uint8Array(8); for (let i = 0; i < 4; i++) head[i] = 'VOX '.charCodeAt(i); new DataView(head.buffer).setUint32(4, 150, true);
  const out = new Uint8Array(8 + main.length); out.set(head); out.set(main, 8); return out;
}
