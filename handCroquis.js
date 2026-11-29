// handCroquis.js — クロッキーの「手だけ」: 手の形・手首の向き・持つ物を毎回作る
import { HAND_SHAPES, parseFingerSpec } from './poses.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const FINGERS = ['index', 'middle', 'ring', 'pinky'];

// 混ぜて中間の形を作ってよい形（指どうしがぶつかりにくい組み合わせ）
const SOFT = ['relaxed', 'open', 'hold', 'grip', 'pinch', 'claw', 'press', 'fist', 'knife'];
// 持たせる物（手の中に収まる大きさの物）
export const HAND_HOLDS = [
  { type: 'pen', name: 'ペン' },
  { type: 'cup', name: 'コップ' },
  { type: 'phone', name: 'スマホ' },
  { type: 'ball', name: 'ボール', size: 0.5 },
];

const shapeOf = id => HAND_SHAPES.find(h => h.id === id);

/** 指の角度の表 → 書式の文字列 */
function toFingerSpec(m) {
  return Object.entries(m).map(([k, a]) => `${k}:${Math.round(a.x)},${Math.round(a.y)},${Math.round(a.z)}`).join(' ');
}

/** 2 つの形の間（t: 0 で a、1 で b） */
function blend(a, b, t) {
  const A = parseFingerSpec(a), B = parseFingerSpec(b), out = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const p = A[k] || { x: 0, y: 0, z: 0 }, q = B[k] || { x: 0, y: 0, z: 0 };
    out[k] = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t };
  }
  return out;
}

/**
 * 形に自然なゆらぎを足す: 指ごとに曲げを少し変え、伸ばした指は小指の側ほど軽く曲げる（力を抜いた手の流れ）。
 * 親指は小さく動かすだけ（ほかの指に刺さらないように）
 */
function jitter(m, amt = 1) {
  const out = JSON.parse(JSON.stringify(m));
  FINGERS.forEach((f, fi) => {
    const base = out[f + '1'] || { x: 0, y: 0, z: 0 };
    const straight = base.x > -20;
    const d = rand(-9, 9) * amt;
    for (let s = 1; s <= 3; s++) {
      const k = f + s;
      const a = out[k] || { x: 0, y: 0, z: 0 };
      // 伸ばした指: 先の関節ほど、小指の側ほど少し曲げる
      const relax = straight ? -rand(0, 6 + fi * 4) * (s === 1 ? 0.5 : 1) * amt : 0;
      a.x = Math.max(-110, Math.min(12, a.x + d * (s === 1 ? 1 : 0.7) + relax));
      if (s === 1) a.z += rand(-3, 3) * amt;
      out[k] = a;
    }
  });
  for (const k of ['thumb1', 'thumb2', 'thumb3']) {
    const a = out[k] || { x: 0, y: 0, z: 0 };
    a.x += rand(-4, 4) * amt;
    if (k === 'thumb1') a.z += rand(-4, 4) * amt;
    out[k] = a;
  }
  return out;
}

/**
 * 出題を 1 つ作る。
 * @param {{side:'random'|'L'|'R', hold:'none'|'some'|'always', last?:string}} o
 * @returns {{subject:'hands', id:string, name:string, side:'L'|'R', arm:{ux:number,fx:number,fy:number,hx:number,hz:number}, fingers:string, hold:string|null}}
 */
export function genHand(o = {}) {
  const side = o.side === 'L' || o.side === 'R' ? o.side : pick(['L', 'R']);
  // 手首: 手の甲の側・手のひらの側へ曲げる / 親指・小指の側へ倒す / 前腕のひねり（手のひらを上・下へ）
  const arm = {
    ux: rand(-70, -20),
    fx: rand(-110, -50),
    fy: rand(-85, 85),
    hx: Math.random() < 0.25 ? 0 : rand(-55, 45),
    hz: rand(-15, 28),
  };
  const sideName = side === 'L' ? '左手' : '右手';
  const holdOn = o.hold === 'always' || (o.hold === 'some' && Math.random() < 0.25);
  if (holdOn) {
    const h = pick(HAND_HOLDS);
    return { subject: 'hands', id: `hand-${h.type}-${Date.now()}`, name: `${sideName}・${h.name}を持つ`, side, arm, fingers: '', hold: h.type, holdSize: h.size || 1 };
  }
  let m, name;
  if (Math.random() < 0.35) {
    // 2 つの形の中間
    const a = pick(SOFT);
    let b = pick(SOFT);
    for (let k = 0; k < 4 && b === a; k++) b = pick(SOFT);
    const t = rand(0.3, 0.7);
    m = blend(shapeOf(a).spec, shapeOf(b).spec, t);
    name = `${shapeOf(t < 0.5 ? a : b).name}に近い形`;
  } else {
    const pool = HAND_SHAPES.filter(h => h.id !== 'flat' && h.id !== 'pencil' && h.id !== o.last);
    const h = pick(pool);
    m = parseFingerSpec(h.spec);
    name = h.name;
  }
  m = jitter(m);
  return { subject: 'hands', id: `hand-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, name: `${sideName}・${name}`, side, arm, fingers: toFingerSpec(m), hold: null };
}

/** 腕の角度の書式（人形の右を基準に作り、左は y・z を反転） */
export function handArmSpec(d) {
  const s = d.side === 'R' ? 1 : -1, sd = d.side, a = d.arm;
  return `upperArm${sd}:${a.ux.toFixed(1)},0,${(-12 * s).toFixed(1)} forearm${sd}:${a.fx.toFixed(1)},${(a.fy * s).toFixed(1)},0 hand${sd}:${a.hx.toFixed(1)},0,${(a.hz * s).toFixed(1)}`;
}

// ===== handCroquis.js ここまで =====
