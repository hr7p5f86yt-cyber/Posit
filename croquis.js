// croquis.js — 30秒ドローイング（クロッキー）の進行
import { POSE_PRESETS } from './poses.js';

// v97: 1 枚の時間と枚数は、iPhone のタイマーのように指で回すホイールで選ぶ
//   時間: 分（0〜60）と秒（0〜59）を別々に。いちばん短くて 5 秒
//   枚数: 1〜100 枚と「∞（制限なし）」。0 = 制限なし
export const CROQUIS_MIN_SECONDS = 5;
export const CROQUIS_MAX_MINUTES = 60;
export const CROQUIS_MAX_COUNT = 100;

/** 保存してある秒数を確かめる（前の版の 30・45・60・90・120・300 もそのまま使える） */
export function cleanCroquisSeconds(v) {
  return Number.isInteger(v) && v >= CROQUIS_MIN_SECONDS && v <= CROQUIS_MAX_MINUTES * 60 + 59 ? v : 30;
}
/** 保存してある枚数を確かめる（前の版の 5・10・20・制限なし もそのまま使える） */
export function cleanCroquisCount(v) {
  return Number.isInteger(v) && v >= 0 && v <= CROQUIS_MAX_COUNT ? v : 10;
}

/** 秒数を「30秒」「1分30秒」「10分」のように書く */
export function croquisTimeLabel(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  if (!m) return `${s}秒`;
  return s ? `${m}分${s}秒` : `${m}分`;
}

/** 合計の時間を「12分」「約 1時間5分」のように書く（枚数が制限なしなら null） */
export function croquisTotalLabel(sec, count) {
  if (!count) return null;
  const total = sec * count;
  if (total < 60) return `${total}秒`;
  const min = Math.round(total / 60);
  const h = Math.floor(min / 60), m = min % 60;
  const t = h ? (m ? `${h}時間${m}分` : `${h}時間`) : `${m}分`;
  return total % 60 ? `約 ${t}` : t;
}

export class CroquisSession {
  /**
   * @param {{history:import('./history.js').PoseHistory,
   *          onPose:(pose:object, index:number)=>void,
   *          onTick:(remain:number, total:number)=>void,
   *          onFinish:(count:number)=>void}} deps
   */
  constructor(deps) {
    this.history = deps.history;
    this.onPose = deps.onPose || (() => {});
    this.onTick = deps.onTick || (() => {});
    this.onFinish = deps.onFinish || (() => {});

    this.running = false;
    this.paused = false;
    this.seconds = 30;
    this.count = 10;
    this.categories = null;      // null = 全カテゴリ
    this.index = 0;
    this.used = new Set();
    this._timer = null;
    this._deadline = 0;
    this._remain = 0;
  }

  /** 候補のうち、履歴と今回で未使用のものから選ぶ。尽きたら今回分だけ除外して選び直す */
  _pick() {
    // 決まった順番（前回と同じ出題）
    const all = this.extra && this.extra.length ? [...POSE_PRESETS, ...this.extra] : POSE_PRESETS;
    if (this.sequence) {
      const s = this.sequence[this.index];
      // 小物だけ・石膏像は、出題の中身（オブジェクト）をそのまま出す
      return s && typeof s === 'object' ? s : all.find(p => p.id === s) || null;
    }
    // 小物だけ・石膏像: 毎回作る
    if (this.gen) return this.gen(this.index);
    // 2人のポーズはクロッキーには出さない（1体だけで描く）
    let pool = all.filter(p => !p.duo);
    if (this.categories && this.categories.size) {
      pool = pool.filter(p => this.categories.has(p.category));
    }
    if (!pool.length) pool = all.filter(p => !p.duo);

    const recent = this.history ? this.history.recentIds() : new Set();
    let candidates = pool.filter(p => !this.used.has(p.id) && !recent.has(p.id));
    if (!candidates.length) candidates = pool.filter(p => !this.used.has(p.id));
    if (!candidates.length) { this.used.clear(); candidates = pool; }

    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  start(config = {}) {
    this.seconds = config.seconds || this.seconds;
    this.count = config.count === undefined ? this.count : config.count;
    this.categories = config.categories || null;
    this.extra = config.extra || null;   // マイポーズ（分類は 'mine'）
    this.sequence = config.sequence && config.sequence.length ? config.sequence.slice() : null;
    this.gen = config.gen || null;     // () => 出題（小物だけ・石膏像）
    if (this.sequence) this.count = this.sequence.length;
    this.index = 0;
    this.used = new Set();
    this.running = true;
    this.paused = false;
    this._next();
    this._timer = setInterval(() => this._tick(), 100);
  }

  _next() {
    if (this.count > 0 && this.index >= this.count) { this.finish(); return; }
    const pose = this._pick();
    if (!pose) { this.finish(); return; }
    this.used.add(pose.id);
    this.index += 1;
    this._remain = this.seconds * 1000;
    this._deadline = performance.now() + this._remain;
    this.onPose(pose, this.index);
    this.onTick(this._remain, this.seconds * 1000);
  }

  _tick() {
    if (!this.running || this.paused) return;
    const remain = this._deadline - performance.now();
    this._remain = remain;
    if (remain <= 0) { this._next(); return; }
    this.onTick(remain, this.seconds * 1000);
  }

  skip() { if (this.running) this._next(); }

  setPaused(on) {
    if (!this.running) return;
    this.paused = on;
    if (!on) this._deadline = performance.now() + Math.max(this._remain, 0);
  }

  togglePause() { this.setPaused(!this.paused); }

  finish() {
    const done = this.index;
    this.running = false;
    this.paused = false;
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
    this.onFinish(done);
  }
}

// ===== croquis.js ここまで =====
