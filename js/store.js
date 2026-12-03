import { CATALOG } from '../data/catalog.js';

const WECHAT_ID = CATALOG.brand.wechat || 'xjm666777999';
const BAG_STORAGE_KEY = 'epure_med_bag_v1';
const SHOP_BATCH_SIZE = 24;
const EMPTY_IMG_SRC = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/%3E';

// ==================== 极简支付宝付款规则引擎 ====================
function computePaymentPlan(totalAmount, categories = [], preferredMode = 'deposit') {
  const total = Math.max(0, Number((Number(totalAmount) || 0).toFixed(2)));
  const cats = [...new Set(categories.filter(Boolean))];
  const isHospital = cats.some((c) => c !== 'visiting');
  const tailWhere = isHospital ? '医院体检前付' : '施术前付';

  if (total === 0) {
    return {
      mode: 'free',
      total: 0,
      payNow: 0,
      balance: 0,
      isHospital,
      tailWhere: '',
      actionLabel: '免费预约',
      balanceNotice: ''
    };
  }
  if (total > 2000 && preferredMode === 'deposit') {
    const balance = Number((total - 2000).toFixed(2));
    return {
      mode: 'deposit',
      total,
      payNow: 2000,
      balance,
      isHospital,
      tailWhere,
      actionLabel: '付款',
      balanceNotice: `定金 ¥2,000 · 尾款 ${formatPrice(balance)} ${tailWhere}`
    };
  }
  return {
    mode: 'full',
    total,
    payNow: total,
    balance: 0,
    isHospital,
    tailWhere,
    actionLabel: '付款',
    balanceNotice: ''
  };
}

// 5 个分馆与全站统一 Apple 纯白灰蓝交互色板
const CATEGORY_THEME = {
  surgery: {
    accent: '#1d1d1f',
    pills: ['#1d1d1f', '#515154', '#86868b', '#e5e5ea'],
    enTitle: '01 · SCULPTING',
    stages: ['术前美学测量', '微创精细剥离', '无张力分层缝合']
  },
  dental: {
    accent: '#1d1d1f',
    pills: ['#1d1d1f', '#515154', '#86868b', '#f2f2f7'],
    enTitle: '02 · DENTISTRY',
    stages: ['口扫数字取模', '微米级全瓷贴合', '长期咬合稳定性']
  },
  visiting: {
    accent: '#1d1d1f',
    pills: ['#1d1d1f', '#515154', '#86868b', '#f2f2f7'],
    enTitle: '03 · PRIVATE CARE',
    stages: ['执业医师亲临', '原厂药品核验', '术后一对一随访']
  },
  dermatology: {
    accent: '#1d1d1f',
    pills: ['#1d1d1f', '#515154', '#86868b', '#e5e5ea'],
    enTitle: '04 · DERMATOLOGY',
    stages: ['表皮光热调控', '中胚层复配滋养', '筋膜层胶原新生']
  },
  bone: {
    accent: '#1d1d1f',
    pills: ['#1d1d1f', '#515154', '#86868b', '#e5e5ea'],
    enTitle: '05 · CONTOUR',
    stages: ['3D-CT 骨相建模', '内窥镜精准截骨', '软组织同步防垂']
  }
};

// 从价格说明中解析 GSD 双选年卡价
function parseGsdTier(item) {
  if (!item?.priceDisplay) return null;
  const m = item.priceDisplay.match(/¥([\d,.]+)\/次\s*·\s*¥([\d,.]+)\/年/);
  if (!m) return null;
  const single = Number(m[1].replace(/,/g, ''));
  const annual = Number(m[2].replace(/,/g, ''));
  if (!Number.isFinite(single) || !Number.isFinite(annual)) return null;
  return { single, annual };
}

function formatPrice(val) {
  if (val === 0) return '¥0 礼遇体验';
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '¥0';
  const num = Number(val);
  if (Number.isInteger(num)) {
    return `¥${num.toLocaleString('en-US')}`;
  }
  const fixed = Number(num.toFixed(2));
  const [intPart, decPart] = String(fixed).split('.');
  return `¥${Number(intPart).toLocaleString('en-US')}${decPart ? '.' + decPart : ''}`;
}

function formatItemBadgePrice(item) {
  if (!item) return '';
  if (item.priceDisplay) return item.priceDisplay;
  if (item.category === 'bone') return `${formatPrice(item.price)} 起`;
  return formatPrice(item.price);
}

// ==================== 安全 DOM 构建器 ====================
function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'className') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') {
        el.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === 'dataset' && typeof v === 'object') {
        for (const [dk, dv] of Object.entries(v)) el.dataset[dk] = dv;
      } else if (k === 'value') {
        el.value = v;
      } else {
        el.setAttribute(k, v === true ? '' : String(v));
      }
    }
  }
  const append = (item) => {
    if (item === null || item === undefined || item === false) return;
    if (Array.isArray(item)) item.forEach(append);
    else if (item instanceof Node) el.appendChild(item);
    else el.appendChild(document.createTextNode(String(item)));
  };
  children.forEach(append);
  return el;
}

function mount(target, ...nodes) {
  if (!target) return;
  target.replaceChildren();
  const append = (item) => {
    if (item === null || item === undefined || item === false) return;
    if (Array.isArray(item)) item.forEach(append);
    else if (item instanceof Node) target.appendChild(item);
    else target.appendChild(document.createTextNode(String(item)));
  };
  nodes.forEach(append);
}

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  children.forEach((c) => c && node.appendChild(c));
  return node;
}

// ==================== 全局状态与运行时 ====================
const state = {
  route: { view: 'home', param: '' },
  activeFlyout: null,
  shopCategory: 'ALL',
  shopSubcat: 'ALL',
  shopSearch: '',
  partnerCity: 'ALL',
  partnerInitialSearch: '',
  bag: loadBag(),
  buyConfig: {
    itemId: '',
    directorId: 'jing',
    tier: 'single',
    payMode: 'deposit',
    quantity: 1,
    note: '',
    slideIndex: 0,
    anesthesia: 'local',
    consumables: {},
    comboItemIds: [],
    extraHairUnits: 0,
    otherConsumablesOpen: false
  },
  productDarkMode: false,
  productPhaseOffset: 0,
  productArchTab: 0
};

const runtime = {
  flyoutOpenTimer: 0,
  flyoutCloseTimer: 0,
  activeNavMenuKey: '',
  mobileMenuSubKey: null,
  pendingCategorySubcat: '',
  revealObserver: null,
  homeChapterObserver: null,
  imgRecycleObserver: null,
  shopMoreObserver: null,
  focalDock: null,
  focalScrubbing: false,
  lastHapticAt: 0,
  hapticLabelEl: null,
  audioCtx: null,
  gearSoundMuted: false,
  dialHintTimer: 0,
  scrollTicking: false,
  chromaticMorphUpdater: null,
  waveFrameId: 0,
  waveElements: [],
  cardStackTimer: 0,
  toastTimer: 0,
  selectionTimer: 0,
  lastTouchAt: 0
};

function shortFlyoutTitle(name) {
  return String(name || '')
    .replace(/\s*[\(（][^\)）]*[\)）]\s*/g, '')
    .replace(/\s*·\s*.*$/, '')
    .trim() || String(name || '');
}

function unlockGearAudio() {
  if (runtime.gearSoundMuted) return null;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!runtime.audioCtx) runtime.audioCtx = new Ctx();
    if (runtime.audioCtx.state === 'suspended') {
      runtime.audioCtx.resume().catch(() => {});
    }
    return runtime.audioCtx;
  } catch (_) {
    return null;
  }
}

function playGearAudioTick(kind = 'tick') {
  if (runtime.gearSoundMuted) return;
  try {
    const ctx = unlockGearAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const isDetent = kind === 'detent';
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDetent ? 1850 : 2350, t);
    osc.frequency.exponentialRampToValueAtTime(isDetent ? 820 : 1180, t + (isDetent ? 0.011 : 0.006));
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(isDetent ? 0.11 : 0.068, t + 0.0012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (isDetent ? 0.012 : 0.007));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + (isDetent ? 0.014 : 0.009));
    if (isDetent) {
      const bodyOsc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(380, t);
      bodyOsc.frequency.exponentialRampToValueAtTime(160, t + 0.009);
      bodyGain.gain.setValueAtTime(0.0001, t);
      bodyGain.gain.linearRampToValueAtTime(0.048, t + 0.001);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.01);
      bodyOsc.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      bodyOsc.start(t);
      bodyOsc.stop(t + 0.012);
    }
    window.__auraAudioTickCount = (window.__auraAudioTickCount || 0) + 1;
  } catch (_) {}
}

function ensureHapticSwitch() {
  if (runtime.hapticLabelEl && runtime.hapticLabelEl.isConnected) return runtime.hapticLabelEl;
  let inp = document.getElementById('auraHapticSwitch');
  let lbl = document.getElementById('auraHapticLabel');
  if (!inp || !lbl) {
    inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.setAttribute('switch', '');
    inp.id = 'auraHapticSwitch';
    inp.tabIndex = -1;
    inp.setAttribute('aria-hidden', 'true');
    lbl = document.createElement('label');
    lbl.htmlFor = 'auraHapticSwitch';
    lbl.id = 'auraHapticLabel';
    lbl.setAttribute('aria-hidden', 'true');
    Object.assign(inp.style, {
      position: 'fixed', bottom: '0', left: '0', width: '1px', height: '1px',
      opacity: '0.001', pointerEvents: 'none', margin: '0', zIndex: '-1'
    });
    Object.assign(lbl.style, {
      position: 'fixed', bottom: '0', left: '0', width: '1px', height: '1px',
      opacity: '0.001', pointerEvents: 'none', margin: '0', zIndex: '-1'
    });
    document.body.appendChild(inp);
    document.body.appendChild(lbl);
  }
  runtime.hapticLabelEl = lbl;
  return lbl;
}

function triggerGearHaptic(kind = 'tick') {
  const now = performance.now();
  const minGap = kind === 'detent' ? 14 : 22;
  if (now - runtime.lastHapticAt < minGap) return;
  runtime.lastHapticAt = now;
  window.__auraHapticCount = (window.__auraHapticCount || 0) + 1;
  playGearAudioTick(kind);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(kind === 'detent' ? 12 : 6);
    } else {
      ensureHapticSwitch().click();
    }
  } catch (_) {}
}

function createManagedImg(src, alt, eager = false) {
  return h('img', {
    src: eager ? src : EMPTY_IMG_SRC,
    dataset: { managedSrc: src },
    alt: alt || '',
    loading: eager ? 'eager' : 'lazy',
    decoding: 'async'
  });
}

function observeManagedImages(scopeEl) {
  if (runtime.imgRecycleObserver) {
    runtime.imgRecycleObserver.disconnect();
    runtime.imgRecycleObserver = null;
  }
  const root = scopeEl || document.getElementById('appleViewRoot');
  if (!root) return;
  const imgs = [...root.querySelectorAll('img[data-managed-src]')];
  if (!imgs.length) return;
  if (!('IntersectionObserver' in window)) {
    imgs.forEach((img) => { img.src = img.dataset.managedSrc; });
    return;
  }
  runtime.imgRecycleObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const img = entry.target;
        const realSrc = img.dataset.managedSrc;
        if (!realSrc) continue;
        if (entry.isIntersecting) {
          if (img.getAttribute('src') !== realSrc) img.src = realSrc;
        } else if (img.getAttribute('src') !== EMPTY_IMG_SRC) {
          img.src = EMPTY_IMG_SRC;
        }
      }
    },
    { rootMargin: '900px 0px 900px 0px' }
  );
  imgs.forEach((img) => runtime.imgRecycleObserver.observe(img));
}

function loadBag() {
  try {
    const raw = localStorage.getItem(BAG_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveBag() {
  try {
    localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(state.bag));
  } catch (_) {}
  updateBagBadge();
  if (state.activeFlyout === 'bag') renderBagFlyoutContent();
}

function getCategoryMeta(catKey) {
  return CATALOG.categories.find((c) => c.key === catKey) || CATALOG.categories[0];
}

function getItemsByCategory(catKey) {
  if (!catKey || catKey === 'ALL') return CATALOG.items;
  return CATALOG.items.filter((x) => x.category === catKey);
}

function findItemById(id) {
  return CATALOG.items.find((x) => x.id === id) || CATALOG.items[0];
}

function findDirectorById(id) {
  return CATALOG.directors.find((d) => d.id === id) || CATALOG.directors[0];
}

function getConfiguredUnitPrices(item, config = {}) {
  if (item.category === 'bone' && item.directorPrices) {
    const dId = config.directorId || 'jing';
    const dp = item.directorPrices[dId] || { origPrice: item.origPrice, price: item.price };
    return {
      unitPrice: dp.price,
      origPrice: dp.origPrice,
      specLabel: `${findDirectorById(dId).name} 院长 · 5折专享`
    };
  }
  const gsd = parseGsdTier(item);
  if (gsd) {
    const isAnnual = config.tier === 'annual';
    return {
      unitPrice: isAnnual ? gsd.annual : gsd.single,
      origPrice: null,
      specLabel: isAnnual ? '全年畅享年卡' : '单次标准疗程'
    };
  }
  return {
    unitPrice: item.price,
    origPrice: null,
    specLabel: item.priceNote ? `${item.unit}（${item.priceNote}）` : item.unit
  };
}

function findConsumableById(cid) {
  const groups = CATALOG.consumables || [];
  for (const g of groups) {
    const found = (g.items || []).find((x) => x.id === cid);
    if (found) return { ...found, groupKey: g.key, groupLabel: g.label, groupMode: g.mode || 'multi' };
  }
  return null;
}

function getAnesthesiaFee(mode) {
  const fees = CATALOG.anesthesiaFees || { local: 380, general: 1980, none: 0 };
  return Number(fees[mode] || 0);
}

function serializeConsumablesKey(map = {}) {
  return Object.entries(map)
    .filter(([, q]) => Number(q) > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, q]) => `${id}:${Math.round(Number(q))}`)
    .join(',');
}

function serializeComboIdsKey(ids = []) {
  return [...new Set((ids || []).filter(Boolean))].sort().join(',');
}

function isQuantitySelectableItem(item) {
  if (!item) return true;
  if (item.category === 'bone') return false;
  if (item.category === 'surgery' && (item.anesthesia !== 'none' || item.subcat === '植发')) return false;
  return true;
}

function computeEyeComboPrice(eyeItems) {
  const unique = [];
  const seen = new Set();
  for (const it of eyeItems || []) {
    if (!it || !it.id || seen.has(it.id)) continue;
    seen.add(it.id);
    unique.push(it);
  }
  const n = unique.length;
  const rawSum = Number(unique.reduce((s, x) => s + Number(x.price || 0), 0).toFixed(2));
  if (n < 2) {
    return { items: unique, count: n, rawSum, finalTotal: rawSum, saved: 0 };
  }
  const tiers = CATALOG.eyeComboTiers || { 2: 2750, 3: 3625, 4: 4500, 5: 5375, 6: 6250 };
  const capped = Math.min(6, n);
  let tierPrice = Number(tiers[String(capped)] || rawSum);
  if (n > 6) {
    tierPrice = Number((tierPrice + (n - 6) * 875).toFixed(2));
  }
  const finalTotal = Math.min(rawSum, tierPrice);
  const saved = Number(Math.max(0, rawSum - finalTotal).toFixed(2));
  return { items: unique, count: n, rawSum, finalTotal, saved };
}

function computeExtrasBreakdown(item, config = {}) {
  const { unitPrice, origPrice, specLabel } = getConfiguredUnitPrices(item, config);
  const qty = isQuantitySelectableItem(item) ? Math.max(1, Number(config.quantity) || 1) : 1;

  if (item.category !== 'surgery') {
    const baseTotal = Number((unitPrice * qty).toFixed(2));
    return {
      baseUnit: unitPrice,
      rawBaseTotal: baseTotal,
      baseTotal,
      origPrice,
      specLabel,
      comboItems: [],
      eyeComboSaved: 0,
      anesMode: 'none',
      anesLabel: '',
      anesFee: 0,
      consumableLines: [],
      consumablesTotal: 0,
      itemsOnlyTotal: baseTotal,
      grandTotal: baseTotal,
      fullSpecLabel: specLabel
    };
  }

  let rawBaseTotal = Number((unitPrice * qty).toFixed(2));
  let baseTotal = rawBaseTotal;
  let comboItems = [];
  let eyeComboSaved = 0;

  if (item.eyeComboEligible) {
    const candidateItems = [item];
    const seen = new Set([item.id]);
    for (const cid of config.comboItemIds || []) {
      if (!cid || seen.has(cid)) continue;
      if ((cid === 'surg-1' && seen.has('surg-2')) || (cid === 'surg-2' && seen.has('surg-1'))) continue;
      const cItem = CATALOG.items.find((x) => x.id === cid);
      if (cItem && cItem.eyeComboEligible) {
        seen.add(cid);
        candidateItems.push(cItem);
      }
    }
    if (candidateItems.length >= 2) {
      const comboRes = computeEyeComboPrice(candidateItems);
      comboItems = comboRes.items;
      rawBaseTotal = comboRes.rawSum;
      baseTotal = comboRes.finalTotal;
      eyeComboSaved = comboRes.saved;
    } else {
      comboItems = [item];
    }
  }

  const defaultAnes = item.anesthesia || 'local';
  const anesMode = defaultAnes === 'none'
    ? 'none'
    : (config.anesthesia && config.anesthesia !== 'none' ? config.anesthesia : defaultAnes);
  const anesFee = getAnesthesiaFee(anesMode);
  const anesLabel = anesMode === 'general'
    ? '全麻 · 体检与杂费'
    : anesMode === 'local'
      ? '局麻 · 体检与杂费'
      : '';

  const consumableLines = [];
  for (const [cid, rawQty] of Object.entries(config.consumables || {})) {
    const nQty = Number(rawQty) || 0;
    if (nQty <= 0) continue;
    const sku = findConsumableById(cid);
    if (!sku) continue;
    const q = sku.qtySelectable ? Math.max(1, Math.round(nQty)) : 1;
    const lineTotal = Number((sku.price * q).toFixed(2));
    consumableLines.push({
      id: cid,
      name: sku.name,
      unit: sku.unit || '套',
      price: sku.price,
      qty: q,
      qtySelectable: Boolean(sku.qtySelectable),
      lineTotal
    });
  }

  const consumablesTotal = Number(consumableLines.reduce((s, r) => s + r.lineTotal, 0).toFixed(2));
  const extraUnitRate = Number(item.extraUnitRate || 0);
  const extraHairUnits = extraUnitRate > 0 ? Math.max(0, Math.round(Number(config.extraHairUnits) || 0)) : 0;
  const extraHairFee = Number((extraHairUnits * extraUnitRate).toFixed(2));
  const itemsOnlyTotal = Number((baseTotal + consumablesTotal + extraHairFee).toFixed(2));
  const grandTotal = Number((itemsOnlyTotal + anesFee).toFixed(2));

  const specParts = [];
  if (comboItems.length > 1) {
    specParts.push(`含${comboItems.slice(1).map((x) => x.comboShortName || x.name).join('、')}`);
  }
  if (consumableLines.length) {
    specParts.push(consumableLines.map((c) => `${c.name}${c.qty > 1 ? `×${c.qty}${c.unit}` : ''}`).join('、'));
  }
  if (extraHairUnits > 0) {
    specParts.push(`加选 ${extraHairUnits} 单位`);
  }
  if (item.allInclusive) {
    specParts.push('已含体检全包');
  }
  if (anesMode === 'local') specParts.push('局麻 ¥380');
  else if (anesMode === 'general') specParts.push('全麻 ¥1,980');

  return {
    baseUnit: unitPrice,
    rawBaseTotal,
    baseTotal,
    origPrice,
    specLabel,
    comboItems,
    eyeComboSaved,
    anesMode,
    anesLabel,
    anesFee,
    consumableLines,
    consumablesTotal,
    extraHairUnits,
    extraHairFee,
    itemsOnlyTotal,
    grandTotal,
    fullSpecLabel: specParts.length ? specParts.join(' · ') : (item.unit || '次')
  };
}

function updateBagBadge() {
  const count = state.bag.reduce((sum, x) => sum + (x.quantity || 1), 0);
  const badge = document.getElementById('bagCountBadge');
  if (badge) {
    badge.textContent = String(count);
    badge.dataset.count = String(count);
  }
}

// ==================== UI 4.0 微机械引擎 (零廉价霓虹) ====================

// 6. 可变字体字重光波：逐字符 span 驱动 220..860 连续呼吸
function createWeightWaveNode(text, extraClass = '') {
  const wrap = h('span', { className: `mm-weight-wave ${extraClass}`.trim(), 'aria-label': text });
  const chars = [...text];
  const spans = chars.map((ch, i) => {
    const s = h('span', { className: 'mm-wave-char', dataset: { wi: String(i) } }, ch === ' ' ? '\u00A0' : ch);
    wrap.appendChild(s);
    return s;
  });
  runtime.waveElements.push(spans);
  return wrap;
}

function ensureWaveLoop() {
  if (runtime.waveFrameId) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = (now) => {
    runtime.waveElements = runtime.waveElements.filter((spans) => spans[0]?.isConnected);
    if (!runtime.waveElements.length) {
      runtime.waveFrameId = 0;
      return;
    }
    const phase = reduced ? 0 : (now * 0.0022);
    for (const spans of runtime.waveElements) {
      const len = spans.length || 1;
      const center = ((phase % 6.283) / 6.283) * (len + 4) - 2;
      for (let i = 0; i < len; i += 1) {
        const d = i - center;
        const g = Math.exp(-(d * d) / 4.2);
        const wght = Math.round(240 + g * 620);
        const op = (0.48 + g * 0.52).toFixed(2);
        spans[i].style.setProperty('--wght', String(wght));
        spans[i].style.setProperty('--wop', op);
      }
    }
    if (!reduced) {
      runtime.waveFrameId = requestAnimationFrame(tick);
    }
  };
  runtime.waveFrameId = requestAnimationFrame(tick);
}

// 2. 机械 3D 翻页牌：每格拆分为上下静态层 + 0-50%/50-100% 翻转层
function buildSplitFlapCells(text, prevText = '', compact = false, variantClass = '') {
  const chars = [...String(text)];
  const prevChars = [...String(prevText || text)];
  return h(
    'div',
    { className: 'mm-split-flap-row' },
    chars.map((ch, idx) => {
      const oldCh = prevChars[idx] ?? ch;
      const isSep = ch === ',' || ch === '.' || ch === '¥' || ch === ' ';
      if (isSep) {
        return h('span', { className: `mm-flap-cell is-sep ${compact ? 'compact' : ''}` }, ch === ' ' ? '' : ch);
      }
      const changed = oldCh !== ch;
      const delayMs = Math.min(idx, 7) * 70;
      return h(
        'span',
        { className: `mm-flap-cell ${compact ? 'compact' : ''} ${variantClass}`.trim(), 'aria-hidden': 'true' },
        h('span', { className: 'mm-flap-half mm-flap-top' }, h('span', null, ch)),
        h('span', { className: 'mm-flap-half mm-flap-bottom' }, h('span', null, changed ? oldCh : ch)),
        changed
          ? h('span', { className: 'mm-flap-half mm-flap-flip-top', style: { animationDelay: `${delayMs}ms` } }, h('span', null, oldCh))
          : null,
        changed
          ? h('span', { className: 'mm-flap-half mm-flap-flip-bottom', style: { animationDelay: `${delayMs + 180}ms` } }, h('span', null, ch))
          : null,
        h('span', { className: 'mm-flap-seam' })
      );
    })
  );
}

// 4. 上下文选区悬浮胶囊 (Contextual Selection Floating Pill)
function initSelectionPill() {
  const pill = document.getElementById('appleSelectionPill');
  const copyBtn = document.getElementById('selCopyBtn');
  const consultBtn = document.getElementById('selConsultBtn');
  if (!pill || !copyBtn || !consultBtn) return;

  let activeSelectedText = '';

  const hidePill = () => {
    pill.classList.remove('open');
  };

  const updatePill = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      hidePill();
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 2) {
      hidePill();
      return;
    }
    const root = document.getElementById('appleViewRoot');
    const anchorNode = sel.anchorNode;
    if (!root || !anchorNode || !root.contains(anchorNode)) {
      hidePill();
      return;
    }
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      hidePill();
      return;
    }
    activeSelectedText = text;
    const midX = Math.max(110, Math.min(window.innerWidth - 110, rect.left + rect.width / 2));
    const topY = Math.max(58, rect.top - 42);
    pill.style.left = `${Math.round(midX)}px`;
    pill.style.top = `${Math.round(topY)}px`;
    pill.classList.add('open');
  };

  document.addEventListener('mouseup', () => {
    clearTimeout(runtime.selectionTimer);
    runtime.selectionTimer = setTimeout(updatePill, 20);
  });
  document.addEventListener('keyup', () => {
    clearTimeout(runtime.selectionTimer);
    runtime.selectionTimer = setTimeout(updatePill, 40);
  });
  document.addEventListener('scroll', hidePill, { passive: true });
  document.addEventListener('mousedown', (ev) => {
    if (!pill.contains(ev.target)) hidePill();
  });

  copyBtn.addEventListener('click', () => {
    if (!activeSelectedText) return;
    copyText(activeSelectedText, '已复制选中项目报价文字');
    hidePill();
    window.getSelection()?.removeAllRanges();
  });
  consultBtn.addEventListener('click', () => {
    const payload = `咨询 AURA 素白医美项目：「${activeSelectedText}」\n顾问微信：${WECHAT_ID}`;
    copyText(payload, `已复制所选项目与微信 ${WECHAT_ID}`);
    hidePill();
    window.getSelection()?.removeAllRanges();
  });
}

// ==================== 全局工具：Toast / 复制 / 显影 / 阻尼视差 ====================
function showToast(msg) {
  const el = document.getElementById('appleToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(runtime.toastTimer);
  runtime.toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function copyText(text, successMsg = '已复制') {
  const fallbackCopy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (_) {}
    showToast(successMsg);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

function observeReveals(rootEl) {
  if (runtime.revealObserver) {
    runtime.revealObserver.disconnect();
    runtime.revealObserver = null;
  }
  const scope = rootEl || document;
  const targets = scope.querySelectorAll('[data-reveal], [data-wipe]');
  if (!targets.length) return;
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const vh = window.innerHeight || 800;
  runtime.revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          runtime.revealObserver?.unobserve(entry.target);
        }
      }
    },
    { threshold: 0, rootMargin: '0px 0px -10px 0px' }
  );
  targets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < vh * 0.96) el.classList.add('is-visible');
    else runtime.revealObserver.observe(el);
  });
}

function attachHeroButtonMagnetism() {
  if (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('#viewHome .apple-pill-solid, #viewHome .apple-pill-outline').forEach((btn) => {
    if (btn.dataset.magnetBound === '1') return;
    btn.dataset.magnetBound = '1';
    btn.addEventListener('pointermove', (ev) => {
      const rect = btn.getBoundingClientRect();
      const dx = (ev.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (ev.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      btn.style.transform = `translate3d(${(dx * 3.5).toFixed(2)}px, ${(dy * 2.5).toFixed(2)}px, 0)`;
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.transform = '';
    });
  });
}

const DOCK_SHORT_LABELS = {
  surgery: {
    '自体脂肪': '脂肪',
    '面部除皱': '除皱',
    '私密与唇人中': '私密唇',
    '磨骨取钉': '取钉',
    '术后塑身配套': '塑身衣'
  },
  dental: {
    '矫正隐形牙套': '隐形牙套'
  },
  visiting: {
    '再生材料与玻尿酸精雕': '玻尿酸',
    '中胚层水光与肌底修护': '水光修护',
    '微整抗衰与定制施术': '微整抗衰',
    '精准轮廓与除皱管理': '轮廓除皱'
  },
  dermatology: {
    '特色项目': '特色',
    '肌肤养护-仪器': '养护仪器',
    '抗衰-仪器': '抗衰仪器'
  },
  bone: {
    '轮廓双拼组合': '双拼组合',
    '轮廓三件套': '三件套'
  }
};

const PARTNER_DOCK_REGIONS = [
  { key: '上海', text: '上海', cities: ['上海'] },
  { key: '江苏', text: '江浙', cities: ['江苏', '浙江'] },
  { key: '北京', text: '北京', cities: ['北京', '天津'] },
  { key: '广州', text: '广深', cities: ['广州', '深圳', '广东其他'] },
  { key: '成都', text: '成渝', cities: ['成都', '重庆'] },
  { key: '湖南', text: '华中', cities: ['湖南', '湖北', '河南'] },
  { key: '安徽', text: '华东', cities: ['安徽', '福建', '山东', '江西'] },
  { key: '陕西', text: '西北西南', cities: ['陕西', '云南', '贵州', '广西', '海南', '新疆'] },
  { key: '河北', text: '东北华北', cities: ['河北', '黑龙江', '辽宁', '吉林', '山西'] }
];

function updateFocalWaveVisual(dock, activeIdx, itemCount, explicitPct = null, isScrubbing = false) {
  const readoutRow = dock.querySelector('.home-focal-readout');
  dock.querySelectorAll('.home-focal-readout button').forEach((btn, i) => {
    const isCur = i === activeIdx;
    btn.classList.toggle('is-current', isCur);
    if (isCur && readoutRow) {
      if (activeIdx === 0) readoutRow.scrollLeft = 0;
      else if (readoutRow.scrollWidth > readoutRow.clientWidth + 4) {
        const targetLeft = btn.offsetLeft - (readoutRow.clientWidth - btn.offsetWidth) / 2;
        readoutRow.scrollLeft = Math.max(0, targetLeft);
      }
    }
  });

  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const autoPct = maxScroll > 40
    ? Math.max(0, Math.min(1, (window.scrollY || 0) / maxScroll))
    : (itemCount > 1 ? activeIdx / (itemCount - 1) : 0.5);
  const ratio = explicitPct === null ? autoPct : Math.max(0, Math.min(1, explicitPct));

  const needle = dock.querySelector('.home-focal-ruler-needle');
  if (needle) needle.style.left = `${(ratio * 100).toFixed(2)}%`;

  const ticks = [...dock.querySelectorAll('.home-focal-tick')];
  if (!ticks.length) return;
  const centerIdx = ratio * (ticks.length - 1);
  ticks.forEach((tk, idx) => {
    const dist = Math.abs(idx - centerIdx);
    const g = Math.exp(-(dist * dist) / 10);
    tk.style.height = `${Math.round(5 + g * 14)}px`;
    tk.style.backgroundColor = dist < 2.2 ? (isScrubbing ? '#0071e3' : '#1c1c1a') : 'rgba(28, 28, 26, 0.34)';
    tk.style.opacity = (0.35 + g * 0.65).toFixed(2);
  });
}

function resolveCurrentDockIndex() {
  const ctx = runtime.focalDock;
  let activeIdx = 0;
  let itemCount = 6;

  if (state.route.view === 'category' && ctx && ctx.mode === 'category' && typeof ctx.resolveActiveIndex === 'function') {
    activeIdx = ctx.resolveActiveIndex();
    itemCount = Math.max(1, (ctx.items || []).length);
  } else {
    const sections = [...document.querySelectorAll('#viewHome .wabi-chapter')];
    if (!sections.length) return { activeIdx: 0, itemCount: 6 };
    itemCount = sections.length;
    const vh = window.innerHeight || 800;
    let bestDist = Infinity;
    sections.forEach((sec, idx) => {
      const r = sec.getBoundingClientRect();
      const d = Math.abs(r.top + r.height * 0.45 - vh * 0.48);
      if (d < bestDist) {
        bestDist = d;
        activeIdx = idx;
      }
    });
  }
  return { activeIdx, itemCount };
}

function updateHomeFocalDock() {
  if (runtime.focalScrubbing) return;
  const dock = document.getElementById('homeFocalNav');
  if (!dock) return;
  const active = state.route.view === 'home' || state.route.view === 'category';
  dock.classList.toggle('active', active);
  if (!active) return;

  const { activeIdx, itemCount } = resolveCurrentDockIndex();
  updateFocalWaveVisual(dock, activeIdx, itemCount, null, false);
}

function updateHomeScrollParallax() {
  if (state.route.view !== 'home') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const vh = window.innerHeight || 800;
  document.querySelectorAll('#viewHome .wabi-hero-figure img').forEach((img) => {
    const rect = img.getBoundingClientRect();
    if (rect.bottom < -60 || rect.top > vh + 60) return;
    const progress = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
    const ty = Math.max(-16, Math.min(16, progress * -20));
    const scale = 1.02 - Math.min(0.025, Math.abs(progress) * 0.02);
    img.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  });
}

function updateScrollProgress() {
  const bar = document.getElementById('auraScrollProgress');
  if (!bar) return;
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const ratio = Math.max(0, Math.min(1, (window.scrollY || 0) / max));
  bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
}

function onWindowScroll() {
  const header = document.getElementById('globalnavHeader');
  if (header) header.classList.toggle('scrolled', (window.scrollY || 0) > 10);
  updateScrollProgress();
  if (runtime.scrollTicking) return;
  runtime.scrollTicking = true;
  requestAnimationFrame(() => {
    runtime.scrollTicking = false;
    updateHomeFocalDock();
    updateHomeScrollParallax();
    if (typeof runtime.chromaticMorphUpdater === 'function') runtime.chromaticMorphUpdater();
  });
}

// ==================== 1. Apple.com.cn 1:1 慢速三段式帷幕、搜索与预约清单 ====================
function clearFlyoutTimers() {
  if (runtime.flyoutOpenTimer) {
    clearTimeout(runtime.flyoutOpenTimer);
    runtime.flyoutOpenTimer = 0;
  }
  if (runtime.flyoutCloseTimer) {
    clearTimeout(runtime.flyoutCloseTimer);
    runtime.flyoutCloseTimer = 0;
  }
}

function isTapPreviewMode() {
  const coarse = window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  return window.innerWidth <= 833 || coarse || Date.now() - runtime.lastTouchAt < 900;
}

function syncFlyoutTriggerHighlight(menuKey) {
  const needle = document.getElementById('appleLogoMenuTrigger');
  needle?.classList.toggle('flyout-active', menuKey === 'ALL');
  document.querySelectorAll('#topNavLinks button').forEach((btn) => {
    btn.classList.toggle('flyout-active', Boolean(menuKey && btn.dataset.nav === menuKey));
  });
}

function closeAllFlyouts() {
  clearFlyoutTimers();
  state.activeFlyout = null;
  runtime.activeNavMenuKey = '';
  runtime.mobileMenuSubKey = null;
  syncFlyoutTriggerHighlight('');
  const header = document.getElementById('globalnavHeader');
  header?.classList.remove('curtain-open', 'search-open', 'bag-open', 'mobile-menu-open');
  ['appleNavFlyout', 'appleSearchFlyout', 'appleBagFlyout', 'appleMobileMenu'].forEach((id) => {
    const el = document.getElementById(id);
    el?.classList.remove('open', 'flyout-switching');
    el?.setAttribute('aria-hidden', 'true');
  });
  document.body.classList.remove('menu-scroll-lock');
  document.getElementById('appleCurtainBackdrop')?.classList.remove('open');
  document.getElementById('appleLogoMenuTrigger')?.setAttribute('aria-expanded', 'false');
  document.getElementById('navMenuToggleBtn')?.setAttribute('aria-expanded', 'false');
}

function openCatHospitalOrDoctorModal(catKey) {
  closeAllFlyouts();
  if (catKey === 'visiting') openVisitingDoctorsModal();
  else if (catKey === 'partners') openNationalDoctorsModal();
  else openCategoryHospitalsModal(catKey);
}

function onHeaderMouseEnter() {
  if (runtime.flyoutCloseTimer) {
    clearTimeout(runtime.flyoutCloseTimer);
    runtime.flyoutCloseTimer = 0;
  }
}

function onHeaderMouseLeave() {
  if (isTapPreviewMode()) return;
  if (runtime.flyoutOpenTimer) {
    clearTimeout(runtime.flyoutOpenTimer);
    runtime.flyoutOpenTimer = 0;
  }
  if (state.activeFlyout === 'nav') {
    runtime.flyoutCloseTimer = setTimeout(() => {
      runtime.flyoutCloseTimer = 0;
      if (state.activeFlyout === 'nav') closeAllFlyouts();
    }, 170);
  }
}

function scheduleNavFlyout(menuKey) {
  if (isTapPreviewMode()) return;
  if (runtime.flyoutCloseTimer) {
    clearTimeout(runtime.flyoutCloseTimer);
    runtime.flyoutCloseTimer = 0;
  }
  if (state.activeFlyout === 'nav') {
    if (runtime.activeNavMenuKey === menuKey) return;
    openNavFlyout(menuKey, true);
    return;
  }
  if (runtime.flyoutOpenTimer) clearTimeout(runtime.flyoutOpenTimer);
  runtime.flyoutOpenTimer = setTimeout(() => {
    runtime.flyoutOpenTimer = 0;
    openNavFlyout(menuKey, false);
  }, 65);
}

function onLogoClick() {
  if (window.innerWidth <= 833) {
    navigateHome();
    return;
  }
  if (state.route.view !== 'home') {
    navigateHome();
    return;
  }
  if (state.activeFlyout === 'nav') closeAllFlyouts();
  else openNavFlyout('ALL', false);
}

function onNavItemClick(menuKey) {
  if (window.innerWidth <= 833) {
    if (menuKey === 'ALL') navigateHome();
    else navigateCategory(menuKey);
    return;
  }
  if (isTapPreviewMode()) {
    const alreadySame = state.activeFlyout === 'nav' && runtime.activeNavMenuKey === menuKey;
    if (!alreadySame) {
      openNavFlyout(menuKey, state.activeFlyout === 'nav');
      return;
    }
    closeAllFlyouts();
    if (menuKey === 'ALL') {
      if (state.route.view !== 'home') navigateHome();
      else navigateShop('ALL');
    } else {
      navigateCategory(menuKey);
    }
    return;
  }
  if (menuKey === 'ALL') {
    onLogoClick();
    return;
  }
  closeAllFlyouts();
  navigateCategory(menuKey);
}

function staggerLi(idx, child) {
  return h('li', { className: 'flyout-stagger', style: { '--fi': String(idx) } }, child);
}

function openNavFlyout(menuKey, isSwitching = false) {
  const header = document.getElementById('globalnavHeader');
  const flyout = document.getElementById('appleNavFlyout');
  const content = document.getElementById('appleNavFlyoutContent');
  if (!flyout || !content) return;

  const alreadyOpen = state.activeFlyout === 'nav' && flyout.classList.contains('open');
  runtime.activeNavMenuKey = menuKey;

  ['appleSearchFlyout', 'appleBagFlyout', 'appleMobileMenu'].forEach((id) => {
    const el = document.getElementById(id);
    el?.classList.remove('open');
    el?.setAttribute('aria-hidden', 'true');
  });
  header?.classList.remove('search-open', 'bag-open', 'mobile-menu-open');
  header?.classList.add('curtain-open');
  document.getElementById('appleCurtainBackdrop')?.classList.add('open');
  document.getElementById('appleLogoMenuTrigger')?.setAttribute('aria-expanded', 'true');
  state.activeFlyout = 'nav';
  syncFlyoutTriggerHighlight(menuKey);

  let col1;
  let col2;
  let col3;

  if (menuKey === 'ALL') {
    col1 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '0' } }, '探索 AURA 素白医美'),
      h(
        'ul',
        { className: 'flyout-primary-list' },
        staggerLi(1, h('button', { type: 'button', onClick: () => navigateShop('ALL') }, `探索全馆 ${CATALOG.items.length} 项`)),
        CATALOG.categories.map((c, i) =>
          staggerLi(i + 2, h('button', { type: 'button', onClick: () => navigateCategory(c.key) }, c.shortLabel))
        )
      ),
      h(
        'ul',
        { className: 'flyout-primary-sublinks' },
        staggerLi(8, h('button', { type: 'button', onClick: navigateHome }, '返回官网首页')),
        staggerLi(9, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); openSupportModal(); } }, `专属顾问：${WECHAT_ID}`))
      )
    );

    col2 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '2' } }, '快速工具'),
      h(
        'ul',
        { className: 'flyout-secondary-list' },
        staggerLi(3, h('button', { type: 'button', onClick: () => navigateShop('ALL') }, `全馆 ${CATALOG.items.length} 项索引`)),
        staggerLi(4, h('button', { type: 'button', onClick: () => navigateCategory('partners') }, '全国 645 家院所')),
        staggerLi(5, h('button', { type: 'button', onClick: toggleBagFlyout }, '我的面诊方案单')),
        staggerLi(6, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); openSupportModal(); } }, '联系专属顾问'))
      )
    );

    col3 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '3' } }, '热门直达'),
      h(
        'ul',
        { className: 'flyout-secondary-list' },
        staggerLi(4, h('button', { type: 'button', onClick: () => navigateBuy('bone-7') }, '磨骨 5 折 · 院长选配')),
        staggerLi(5, h('button', { type: 'button', onClick: () => navigateBuy('derm-132') }, '五代热玛吉 · 明码直约')),
        staggerLi(6, h('button', { type: 'button', onClick: () => navigateBuy('surg-132') }, '全包植发套餐')),
        staggerLi(7, h('button', { type: 'button', onClick: () => navigateBuy('derm-106') }, '小气泡 ¥0 体验'))
      )
    );
  } else if (menuKey === 'partners') {
    const regions = CATALOG.partners || [];
    const totalClinics = regions.reduce((s, r) => s + r.count, 0);
    const topCities = regions.slice(0, 6);
    const moreCities = regions.slice(6, 14);

    col1 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '0' } }, '探索 全国院所'),
      h(
        'ul',
        { className: 'flyout-primary-list' },
        staggerLi(1, h('button', { type: 'button', onClick: () => navigateCategory('partners') }, `全国 ${totalClinics} 家医院`)),
        topCities.map((reg, i) =>
          staggerLi(i + 2, h('button', { type: 'button', onClick: () => { state.partnerCity = reg.city; navigateCategory('partners'); } }, `${reg.city} · ${reg.count} 家`))
        )
      ),
      h(
        'ul',
        { className: 'flyout-primary-sublinks' },
        staggerLi(8, h('button', { type: 'button', onClick: () => { state.partnerCity = 'ALL'; navigateCategory('partners'); } }, `全部 ${regions.length} 个省市`)),
        staggerLi(9, h('button', { type: 'button', onClick: () => openCatHospitalOrDoctorModal('partners') }, '查看全国知名医生'))
      )
    );

    col2 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '2' } }, '直客权益'),
      h(
        'ul',
        { className: 'flyout-secondary-list' },
        staggerLi(3, h('button', { type: 'button', onClick: () => navigateCategory('partners') }, '全院项目皆可预约')),
        staggerLi(4, h('button', { type: 'button', onClick: () => navigateCategory('partners') }, '比团购再低 10%+')),
        staggerLi(5, h('button', { type: 'button', onClick: () => navigateCategory('partners') }, '支持申请案例价')),
        staggerLi(6, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); openSupportModal(); } }, `顾问微信 ${WECHAT_ID}`))
      )
    );

    col3 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '3' } }, '更多省市'),
      h(
        'ul',
        { className: 'flyout-secondary-list' },
        moreCities.map((reg, i) =>
          staggerLi(i + 4, h('button', { type: 'button', onClick: () => { state.partnerCity = reg.city; navigateCategory('partners'); } }, `${reg.city} · ${reg.count} 家`))
        )
      )
    );
  } else {
    const meta = getCategoryMeta(menuKey);
    const catItems = getItemsByCategory(menuKey);
    const seenFlyTitles = new Set();
    const topFive = [];
    for (const it of catItems) {
      const label = shortFlyoutTitle(it.name);
      const base = label.replace(/\s+\d+(?:\.\d+)?ml$/i, '');
      if (!seenFlyTitles.has(base)) {
        seenFlyTitles.add(base);
        topFive.push({ item: it, label });
      }
      if (topFive.length >= 5) break;
    }
    const subcats = [...new Set(catItems.map((x) => x.subcat))].slice(0, 7);

    col1 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '0' } }, `探索 ${meta.shortLabel}`),
      h(
        'ul',
        { className: 'flyout-primary-list' },
        staggerLi(1, h('button', { type: 'button', onClick: () => navigateCategory(menuKey) }, `探索全部 ${meta.shortLabel}`)),
        subcats.map((sub, i) =>
          staggerLi(
            i + 2,
            h('button', {
              type: 'button',
              onClick: () => {
                runtime.pendingCategorySubcat = sub;
                navigateCategory(menuKey);
              }
            }, sub)
          )
        )
      ),
      h(
        'ul',
        { className: 'flyout-primary-sublinks' },
        staggerLi(9, h('button', { type: 'button', onClick: () => navigateCategory(menuKey) }, `浏览本馆全部 ${catItems.length} 项`)),
        staggerLi(10, h('button', { type: 'button', onClick: () => navigateShop('ALL') }, `全馆 ${CATALOG.items.length} 项索引`))
      )
    );

    col2 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '2' } }, `选购 ${meta.shortLabel}`),
      h(
        'ul',
        { className: 'flyout-secondary-list' },
        staggerLi(3, h('button', { type: 'button', onClick: () => navigateCategory(menuKey) }, `查看${meta.shortLabel}全量报价`)),
        staggerLi(4, h('button', { type: 'button', onClick: () => openCatHospitalOrDoctorModal(menuKey) }, menuKey === 'visiting' ? '上门医师履历与覆盖城市' : '合作院区与资质专家')),
        staggerLi(5, h('button', { type: 'button', onClick: toggleBagFlyout }, '我的面诊方案单')),
        staggerLi(6, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); openSupportModal(); } }, `专属顾问：${WECHAT_ID}`))
      )
    );

    col3 = h(
      'div',
      null,
      h('div', { className: 'flyout-col-heading flyout-stagger', style: { '--fi': '3' } }, '热门方案'),
      h(
        'ul',
        { className: 'flyout-secondary-list' },
        topFive.map((entry, i) =>
          staggerLi(
            i + 4,
            h('button', { type: 'button', onClick: () => navigateBuy(entry.item.id) }, entry.label)
          )
        )
      )
    );
  }

  content.scrollTop = 0;
  if (alreadyOpen && isSwitching) {
    flyout.classList.add('flyout-switching');
    mount(content, col1, col2, col3);
    void flyout.offsetWidth;
    requestAnimationFrame(() => {
      flyout.classList.remove('flyout-switching');
    });
  } else {
    flyout.classList.remove('flyout-switching');
    mount(content, col1, col2, col3);
    void flyout.offsetWidth;
    flyout.classList.add('open');
    flyout.setAttribute('aria-hidden', 'false');
  }
}

function renderMobileMenu() {
  const container = document.getElementById('appleMobileMenuContent');
  if (!container) return;
  container.scrollTop = 0;
  const subKey = runtime.mobileMenuSubKey;

  if (!subKey) {
    const primaryList = h(
      'ul',
      { className: 'apple-mm-list' },
      CATALOG.categories.map((c, idx) =>
        h(
          'li',
          { style: { '--mi': String(idx) } },
          h(
            'button',
            {
              type: 'button',
              className: 'apple-mm-row-btn',
              onClick: () => {
                runtime.mobileMenuSubKey = c.key;
                renderMobileMenu();
              }
            },
            h('span', { className: 'apple-mm-row-main' }, c.shortLabel),
            h('span', { className: 'apple-mm-row-chevron', 'aria-hidden': 'true' }, '›')
          )
        )
      )
    );

    const utilityList = h(
      'div',
      { className: 'apple-mm-section' },
      h('div', { className: 'apple-mm-caption' }, '快捷服务'),
      h(
        'ul',
        { className: 'apple-mm-sublist' },
        h('li', null, h('button', { type: 'button', onClick: () => navigateShop('ALL') }, `全馆 ${CATALOG.items.length} 项索引`)),
        h('li', null, h('button', { type: 'button', onClick: navigateHome }, '返回官网首页')),
        h('li', null, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); openSupportModal(); } }, `联系顾问 · 微信 ${WECHAT_ID}`))
      )
    );

    mount(container, primaryList, h('div', { className: 'apple-mm-divider' }), utilityList);
    return;
  }

  const backBtn = h(
    'button',
    {
      type: 'button',
      className: 'apple-mm-back-btn',
      onClick: () => {
        runtime.mobileMenuSubKey = null;
        renderMobileMenu();
      }
    },
    '‹ 全部板块'
  );

  if (subKey === 'partners') {
    const regions = CATALOG.partners || [];
    const totalClinics = regions.reduce((s, r) => s + r.count, 0);
    mount(
      container,
      backBtn,
      h('div', { className: 'apple-mm-caption' }, '探索 全国院所'),
      h('button', { type: 'button', className: 'apple-mm-hero-link', onClick: () => navigateCategory('partners') }, `查看全国 ${totalClinics} 家医院 ›`),
      h(
        'ul',
        { className: 'apple-mm-subgroups' },
        regions.slice(0, 10).map((reg) =>
          h('li', null, h('button', { type: 'button', onClick: () => { state.partnerCity = reg.city; navigateCategory('partners'); } }, `${reg.city} · ${reg.count} 家`))
        )
      ),
      h('div', { className: 'apple-mm-divider' }),
      h(
        'div',
        { className: 'apple-mm-section' },
        h('div', { className: 'apple-mm-caption' }, '相关服务'),
        h(
          'ul',
          { className: 'apple-mm-sublist' },
          h('li', null, h('button', { type: 'button', onClick: () => openCatHospitalOrDoctorModal('partners') }, '全国知名医生名单')),
          h('li', null, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); openSupportModal(); } }, `联系顾问 · 微信 ${WECHAT_ID}`))
        )
      )
    );
    return;
  }

  const meta = getCategoryMeta(subKey);
  const catItems = getItemsByCategory(subKey);
  const subcats = [...new Set(catItems.map((x) => x.subcat))];
  mount(
    container,
    backBtn,
    h('div', { className: 'apple-mm-caption' }, `探索 ${meta.shortLabel}`),
    h('button', { type: 'button', className: 'apple-mm-hero-link', onClick: () => navigateCategory(subKey) }, `浏览全部 ${catItems.length} 项 ›`),
    h(
      'ul',
      { className: 'apple-mm-subgroups' },
      subcats.map((sub) =>
        h(
          'li',
          null,
          h(
            'button',
            {
              type: 'button',
              onClick: () => {
                runtime.pendingCategorySubcat = sub;
                navigateCategory(subKey);
              }
            },
            sub
          )
        )
      )
    ),
    h('div', { className: 'apple-mm-divider' }),
    h(
      'div',
      { className: 'apple-mm-section' },
      h('div', { className: 'apple-mm-caption' }, '相关服务'),
      h(
        'ul',
        { className: 'apple-mm-sublist' },
        h('li', null, h('button', { type: 'button', onClick: () => openCatHospitalOrDoctorModal(subKey) }, subKey === 'visiting' ? '查看上门医师覆盖城市' : '合作院区与资质专家')),
        h('li', null, h('button', { type: 'button', onClick: toggleBagFlyout }, '我的面诊方案单')),
        h('li', null, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); openSupportModal(); } }, `联系顾问 · 微信 ${WECHAT_ID}`))
      )
    )
  );
}

function toggleMobileMenu() {
  const isOpen = state.activeFlyout === 'mobile-menu';
  closeAllFlyouts();
  if (isOpen) return;
  state.activeFlyout = 'mobile-menu';
  runtime.mobileMenuSubKey = null;
  document.getElementById('globalnavHeader')?.classList.add('mobile-menu-open');
  const menu = document.getElementById('appleMobileMenu');
  menu?.classList.add('open');
  menu?.setAttribute('aria-hidden', 'false');
  document.getElementById('navMenuToggleBtn')?.setAttribute('aria-expanded', 'true');
  document.body.classList.add('menu-scroll-lock');
  renderMobileMenu();
}

function toggleSearchFlyout() {
  const isOpen = state.activeFlyout === 'search';
  closeAllFlyouts();
  if (isOpen) return;
  state.activeFlyout = 'search';
  document.getElementById('globalnavHeader')?.classList.add('search-open');
  const el = document.getElementById('appleSearchFlyout');
  el?.classList.add('open');
  el?.setAttribute('aria-hidden', 'false');
  document.getElementById('appleCurtainBackdrop')?.classList.add('open');
  const input = document.getElementById('globalSearchInput');
  if (input) {
    input.value = state.shopSearch || '';
    renderGlobalSearchSuggestions(input.value);
    setTimeout(() => input.focus(), 60);
  }
}

function onGlobalSearchInput(val) {
  renderGlobalSearchSuggestions(val || '');
}

const SEARCH_SYNONYMS = {
  '双眼皮': ['重睑', '眼部', '提肌'],
  '开眼角': ['内眦', '外眦', '眼部'],
  '眼袋': ['下睑', '眶膈', '眶隔', '祛眼袋', '泪沟'],
  '垫下巴': ['下颏', '颏成型', '隆颏', '下巴'],
  '下巴': ['颏成型', '下颏', '环/t'],
  '隆鼻': ['鼻', '肋软骨', '耳软骨', '假体', '膨体'],
  '鼻子': ['鼻', '肋软骨', '耳软骨'],
  '瘦脸': ['肉毒', '保妥适', '衡力', '乐提保', '咬肌', '下颌角'],
  '隆胸': ['隆乳', '傲诺拉', '曼托', '娜绮丽', '娜婍丽', '丰胸'],
  '丰胸': ['隆乳', '傲诺拉', '曼托', '胶原隆胸'],
  '抽脂': ['吸脂', '钻石超塑', '体雕'],
  '拉皮': ['除皱', '提升', '颈阔肌', '小切口'],
  '抗衰': ['热玛吉', '超声炮', '超声刀', '聚拉提', '提升', '除皱', '胶原'],
  '美白': ['超光子', 'm22', 'dpl', '皮秒', '调q', '刷酸', '净斑'],
  '祛斑': ['皮秒', '调q', '超光子', '净斑', '阻断斑'],
  '补水': ['水光', '嗨体', '丽珠兰', '丝丽', '菲洛嘉', '三文鱼'],
  '发际线': ['植发', '分层', '长发', '短发'],
  '植发': ['毛发', '植眉', '分层', '长发', '种植'],
  '整牙': ['隐适美', '时代天使', '矫正', '正畸', '贴面'],
  '矫正': ['隐适美', '时代天使', '正畸'],
  '磨骨': ['颧骨', '下颌角', 'v-line', '双鄂'],
  '削骨': ['磨骨', '颧骨', '下颌角'],
  '玻尿酸': ['乔雅登', '瑞蓝', '润百颜', '艾莉薇', '伊婉', '嗨体']
};

function matchesQueryWithSynonyms(haystackText, rawQuery) {
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  const hay = (haystackText || '').toLowerCase();
  if (hay.includes(q)) return true;
  for (const [key, terms] of Object.entries(SEARCH_SYNONYMS)) {
    if (q.includes(key) || key.includes(q)) {
      if (terms.some((t) => hay.includes(t))) return true;
    }
  }
  return false;
}

function renderGlobalSearchSuggestions(rawQuery) {
  const box = document.getElementById('globalSearchResults');
  if (!box) return;
  const q = rawQuery.trim().toLowerCase();
  const featuredIds = ['surg-1', 'dent-19', 'visit-1', 'surg-135', 'derm-132', 'bone-7'];
  const matches = q
    ? CATALOG.items.filter((p) => matchesQueryWithSynonyms(`${p.name} ${p.subcat} ${p.brandCn} ${p.tagline} ${p.zone || ''} ${p.category}`, q)).slice(0, 6)
    : CATALOG.items.filter((p) => featuredIds.includes(p.id));

  const partnerHits = [];
  let totalPartnerMatches = 0;
  if (q && Array.isArray(CATALOG.partners)) {
    for (const reg of CATALOG.partners) {
      for (const cl of reg.clinics) {
        if (`${reg.city} ${reg.region} ${cl.name}`.toLowerCase().includes(q)) {
          totalPartnerMatches += 1;
          if (partnerHits.length < 4) {
            partnerHits.push({ city: reg.city, clinic: cl.name, featured: cl.featured });
          }
        }
      }
    }
  }

  if (!matches.length && !partnerHits.length) {
    mount(box, h('div', { style: { padding: '14px 12px', fontSize: '13.5px', color: '#86868b' } }, '未找到匹配项目或合作院所，可尝试城市名、项目名称或回全馆目录浏览。'));
    return;
  }

  mount(
    box,
    h('div', { style: { fontSize: '11.5px', color: '#86868b', padding: '0 12px 4px' } }, q ? `匹配项目 ${matches.length} 项 · 合作医院 ${totalPartnerMatches} 家` : '热门精选项目'),
    matches.map((item) => {
      const cat = getCategoryMeta(item.category);
      return h(
        'button',
        {
          type: 'button',
          className: 'apple-search-hit',
          onClick: () => {
            closeAllFlyouts();
            navigateBuy(item.id);
          }
        },
        h(
          'div',
          { className: 'apple-search-hit-left' },
          h('img', { src: item.imageUrl, alt: item.name, decoding: 'async', style: { objectFit: 'contain', borderRadius: '8px' } }),
          h(
            'div',
            null,
            h('div', { style: { fontSize: '14.5px', fontWeight: '600' } }, item.name),
            h('div', { style: { fontSize: '12px', color: '#86868b' } }, `${cat.shortLabel} · ${item.subcat} · ${formatItemBadgePrice(item)}`)
          )
        ),
        h('span', { style: { fontSize: '13px', color: '#0066cc', flexShrink: '0' } }, '配置预约 ›')
      );
    }),
    partnerHits.map((ph) =>
      h(
        'button',
        {
          type: 'button',
          className: 'apple-search-hit',
          onClick: () => {
            closeAllFlyouts();
            openPartnerModal(ph.city, ph.clinic);
          }
        },
        h(
          'div',
          { className: 'apple-search-hit-left' },
          h('img', { src: './assets/heroes/hero_partners.svg', alt: ph.clinic, decoding: 'async', style: { objectFit: 'contain', borderRadius: '8px' } }),
          h(
            'div',
            null,
            h('div', { style: { fontSize: '14.5px', fontWeight: '600' } }, ph.clinic),
            h('div', { style: { fontSize: '12px', color: '#86868b' } }, `全国合作院所 · ${ph.city} · 比美团/新氧再低 10%+`)
          )
        ),
        h('span', { style: { fontSize: '13px', color: '#0071e3', flexShrink: '0' } }, '院区详情 ›')
      )
    ),
    totalPartnerMatches > 4
      ? h(
          'button',
          {
            type: 'button',
            className: 'apple-search-hit',
            onClick: () => {
              state.partnerCity = 'ALL';
              state.partnerInitialSearch = q;
              closeAllFlyouts();
              navigateCategory('partners');
            }
          },
          h('div', { style: { fontSize: '13.5px', fontWeight: '600', color: '#0071e3' } }, `查看全部 ${totalPartnerMatches} 家匹配医院（全国 28 省市检索）`),
          h('span', { style: { fontSize: '13px', color: '#0071e3', flexShrink: '0' } }, '全部展开 ›')
        )
      : null
  );
}

function submitGlobalSearch(e) {
  e.preventDefault();
  const q = document.getElementById('globalSearchInput')?.value.trim() || '';
  closeAllFlyouts();
  state.shopSearch = q;
  state.shopSubcat = 'ALL';
  navigateShop('ALL', { preserveSearch: true });
}

function toggleBagFlyout() {
  const isOpen = state.activeFlyout === 'bag';
  closeAllFlyouts();
  if (isOpen) return;
  state.activeFlyout = 'bag';
  document.getElementById('globalnavHeader')?.classList.add('bag-open');
  const el = document.getElementById('appleBagFlyout');
  el?.classList.add('open');
  el?.setAttribute('aria-hidden', 'false');
  document.getElementById('appleCurtainBackdrop')?.classList.add('open');
  renderBagFlyoutContent();
}

function getHydratedBag() {
  const list = [];
  let itemsAndConsumablesTotal = 0;
  let sumRowEyeBase = 0;
  const allEyeItems = [];
  let rawAnesSum = 0;
  let hasGeneral = false;
  let hasLocal = false;

  state.bag.forEach((entry, idx) => {
    const item = CATALOG.items.find((x) => x.id === entry.itemId);
    if (!item) return;
    const bd = computeExtrasBreakdown(item, entry);
    const itemsOnlySubtotal = bd.itemsOnlyTotal;
    const qty = Math.max(1, entry.quantity || 1);
    const unitPrice = Number((itemsOnlySubtotal / qty).toFixed(2));
    itemsAndConsumablesTotal = Number((itemsAndConsumablesTotal + itemsOnlySubtotal).toFixed(2));

    if (item.eyeComboEligible) {
      sumRowEyeBase = Number((sumRowEyeBase + bd.baseTotal).toFixed(2));
      (bd.comboItems.length ? bd.comboItems : [item]).forEach((ei) => allEyeItems.push(ei));
    }

    if (item.category === 'surgery' && bd.anesFee > 0) {
      rawAnesSum = Number((rawAnesSum + bd.anesFee).toFixed(2));
      if (bd.anesMode === 'general') hasGeneral = true;
      else if (bd.anesMode === 'local') hasLocal = true;
    }

    const rowSpecParts = [];
    if (bd.comboItems.length > 1) rowSpecParts.push(`含${bd.comboItems.slice(1).map((x) => x.comboShortName || x.name).join('、')}`);
    if (bd.consumableLines.length) rowSpecParts.push(bd.consumableLines.map((c) => `${c.name}${c.qty > 1 ? `×${c.qty}${c.unit}` : ''}`).join('、'));
    if (bd.extraHairUnits > 0) rowSpecParts.push(`加选 ${bd.extraHairUnits} 单位`);
    if (item.allInclusive) rowSpecParts.push('含体检全包');
    if (item.category !== 'surgery' && bd.specLabel && bd.specLabel !== item.unit) rowSpecParts.push(bd.specLabel);
    const rowSpec = rowSpecParts.length ? rowSpecParts.join(' · ') : (item.anesthesia === 'general' ? '全麻手术' : item.anesthesia === 'local' ? '局麻手术' : (item.unit || '次'));

    list.push({
      ...entry,
      bagIndex: idx,
      item,
      unitPrice,
      specLabel: rowSpec,
      breakdown: bd,
      subtotal: itemsOnlySubtotal
    });
  });

  let bagEyeSaved = 0;
  if (allEyeItems.length >= 2) {
    const uniqueEye = computeEyeComboPrice(allEyeItems);
    if (uniqueEye.items.length >= 2) {
      bagEyeSaved = Number(Math.max(0, sumRowEyeBase - uniqueEye.finalTotal).toFixed(2));
    }
  }

  let mergedAnesMode = 'none';
  let mergedAnesFee = 0;
  let mergedAnesLabel = '';
  if (hasGeneral) {
    mergedAnesMode = 'general';
    mergedAnesFee = getAnesthesiaFee('general');
    mergedAnesLabel = '同台手术全麻 · 体检与杂费（仅收 1 次）';
  } else if (hasLocal) {
    mergedAnesMode = 'local';
    mergedAnesFee = getAnesthesiaFee('local');
    mergedAnesLabel = '同台手术局麻 · 体检与杂费（仅收 1 次）';
  }
  const savedAnesFee = Number(Math.max(0, rawAnesSum - mergedAnesFee).toFixed(2));
  const total = Number((itemsAndConsumablesTotal - bagEyeSaved + mergedAnesFee).toFixed(2));

  return {
    list,
    itemsAndConsumablesTotal,
    bagEyeSaved,
    mergedAnesMode,
    mergedAnesLabel,
    mergedAnesFee,
    savedAnesFee,
    total
  };
}

function copyBagSchedule() {
  const { list, bagEyeSaved, mergedAnesLabel, mergedAnesFee, savedAnesFee, total } = getHydratedBag();
  if (!list.length) {
    showToast('面诊方案单为空');
    return;
  }
  const plan = computePaymentPlan(total, list.map((r) => r.item.category), 'deposit');
  const lines = [
    '【AURA 素白医美 · 我的面诊方案单】',
    '全项明码公开，到院零额外收费',
    ...list.map((row, idx) => {
      const cat = getCategoryMeta(row.item.category);
      const note = row.note ? ` · 备注：${row.note}` : '';
      return `${idx + 1}. [${cat.shortLabel}] ${row.item.name}（${row.specLabel}）= ${formatPrice(row.subtotal)}${note}`;
    }),
    bagEyeSaved > 0 ? `眼部多选组合立减：-${formatPrice(bagEyeSaved)}` : null,
    mergedAnesFee > 0 ? `${mergedAnesLabel}：${formatPrice(mergedAnesFee)}${savedAnesFee > 0 ? `（合并已省 ${formatPrice(savedAnesFee)}）` : ''}` : null,
    `方案实付总计：${formatPrice(total)}`,
    plan.mode === 'deposit' ? `本次可选定金：${formatPrice(plan.payNow)}（100% 抵扣总额，尾款 ${formatPrice(plan.balance)} ${plan.tailWhere}）` : null,
    `专属顾问微信：${WECHAT_ID}`
  ].filter(Boolean);
  copyText(lines.join('\n'), `已复制面诊方案单与顾问微信 ${WECHAT_ID}`);
}

function prepareBackdropModal(isWide = false) {
  closeAllFlyouts();
  const backdrop = document.getElementById('alipayModalBackdrop');
  const body = document.getElementById('alipayModalBody');
  const modalBox = backdrop?.querySelector('.alipay-modal');
  if (!backdrop || !body) return null;
  if (modalBox) {
    modalBox.classList.toggle('is-wide', Boolean(isWide));
    modalBox.scrollTop = 0;
  }
  return { backdrop, body };
}

function createPinIcon() {
  return svgEl('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [
    svgEl('path', { d: 'M12 21s-6-5.2-6-10.5a6 6 0 1 1 12 0C18 15.8 12 21 12 21z' }),
    svgEl('circle', { cx: 12, cy: 10.5, r: 2.2 })
  ]);
}

function closeAlipayModal() {
  const backdrop = document.getElementById('alipayModalBackdrop');
  if (!backdrop) return;
  backdrop.classList.remove('open');
  backdrop.querySelector('.alipay-modal')?.classList.remove('is-wide');
}

function openAlipayModal(payload) {
  const modalCtx = prepareBackdropModal(false);
  if (!modalCtx) return;
  const { backdrop, body } = modalCtx;

  const plan = computePaymentPlan(payload.total, payload.categories || [], payload.payMode || 'deposit');
  const summaryNoteLines = [
    '【AURA 素白医美 · 支付宝预约凭证】',
    `预约项目：${payload.title}`,
    payload.spec ? `选定规格：${payload.spec}` : null,
    `实付金额：${formatPrice(plan.payNow)}${plan.mode === 'deposit' ? `（总价 ${formatPrice(plan.total)}，尾款 ${formatPrice(plan.balance)} ${plan.tailWhere}）` : ''}`,
    payload.note ? `备注：${payload.note}` : null,
    `顾问微信：${WECHAT_ID}`
  ].filter(Boolean);

  const alipayLogoSvg = h(
    'span',
    { className: 'alipay-brand-badge', 'aria-hidden': 'true' },
    svgEl(
      'svg',
      { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none' },
      [
        svgEl('rect', { x: 1, y: 1, width: 22, height: 22, rx: 5.5, fill: '#1677ff' }),
        svgEl('path', {
          d: 'M7 7.5h10M12 5.2v2.3M8.2 10.6h7.6M15.4 10.6c-.9 3.1-3.1 5.4-6.4 6.6M8.5 12.2c2.1 1.7 5.2 3.3 8.8 4.4',
          stroke: '#ffffff',
          'stroke-width': 1.7,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        })
      ]
    )
  );

  mount(
    body,
    h(
      'div',
      { className: 'alipay-head' },
      h('h3', { className: 'alipay-title' }, '支付宝扫码付款'),
      h(
        'p',
        { className: 'alipay-subtitle' },
        plan.mode === 'deposit' ? '定金全额抵扣总额，未施术 24 小时原路退。' : '付款完成后点击确认，立即对接顾问排期。'
      )
    ),
    h(
      'div',
      { className: 'alipay-pay-card' },
      h('div', { className: 'alipay-pay-label' }, plan.mode === 'deposit' ? '应付定金' : '应付金额'),
      h('div', { className: 'alipay-amount-main' }, formatPrice(plan.payNow)),
      h(
        'div',
        { className: 'alipay-amount-meta' },
        plan.mode === 'deposit'
          ? `${payload.title} · 尾款 ${formatPrice(plan.balance)} ${plan.tailWhere}`
          : payload.title
      ),
      h(
        'div',
        { className: 'alipay-official-poster' },
        h(
          'div',
          { className: 'alipay-poster-brand' },
          alipayLogoSvg,
          h('span', { className: 'alipay-brand-name' }, '支付宝')
        ),
        h(
          'div',
          { className: 'alipay-poster-body' },
          h('div', { className: 'alipay-poster-slogan' }, '推荐使用支付宝'),
          h(
            'div',
            { className: 'alipay-poster-qr-box' },
            h('img', { src: './assets/brand/alipay-qr.png', alt: '支付宝收款二维码（株豪明企）' })
          ),
          h('div', { className: 'alipay-poster-foot' }, '打开支付宝[扫一扫]')
        )
      ),
      h('div', { className: 'alipay-scan-tip' }, `打开支付宝扫一扫支付 ${formatPrice(plan.payNow)}`)
    ),
    h(
      'div',
      { className: 'alipay-actions' },
      h(
        'button',
        {
          type: 'button',
          className: 'buy-btn-primary',
          onClick: () => copyText(summaryNoteLines.join('\n'), `已复制付款凭证与顾问微信 ${WECHAT_ID}`)
        },
        `我已付款，复制凭证并联系微信`
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'buy-btn-secondary',
          onClick: closeAlipayModal
        },
        '取消'
      )
    )
  );
  backdrop.classList.add('open');
}

function renderBagFlyoutContent() {
  const container = document.getElementById('appleBagFlyoutContent');
  if (!container) return;
  const { list, itemsAndConsumablesTotal, bagEyeSaved, mergedAnesLabel, mergedAnesFee, savedAnesFee, total } = getHydratedBag();
  const cats = list.map((r) => r.item.category);
  const depositPlan = computePaymentPlan(total, cats, 'deposit');
  const bagSpecSummary = list.map((r) => r.item.name).join(' + ');

  const mainSection = list.length === 0
    ? h(
        'div',
        null,
        h('div', { className: 'flyout-bag-headline' }, '你的面诊方案单还是空的。'),
        h(
          'div',
          { className: 'flyout-bag-sub' },
          h('button', { type: 'button', onClick: () => { closeAllFlyouts(); navigateShop('ALL'); } }, `浏览全部 ${CATALOG.items.length} 项精选方案 ›`)
        )
      )
    : h(
        'div',
        null,
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: '680px', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' } },
          h(
            'div',
            null,
            h('div', { className: 'flyout-bag-headline', style: { marginBottom: '2px' } }, `我的面诊方案单 · 总额 ${formatPrice(total)}`),
            total > 2000
              ? h('div', { style: { fontSize: '12px', color: '#6e6e73' } }, `支持先付定金 ¥2,000（尾款 ${formatPrice(depositPlan.balance)} ${depositPlan.tailWhere}）或直接付全款`)
              : null
          ),
          h(
            'div',
            { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            total > 2000
              ? [
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'apple-pill-solid sm',
                      onClick: () =>
                        openAlipayModal({
                          title: list.length === 1 ? list[0].item.name : `组合方案 · 共 ${list.length} 项`,
                          spec: `${bagSpecSummary}${mergedAnesFee > 0 ? `（含同台麻检 ¥${mergedAnesFee}）` : ''}`,
                          total,
                          categories: cats,
                          payMode: 'deposit'
                        })
                    },
                    '支付定金 ¥2,000'
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'apple-pill-outline sm',
                      onClick: () =>
                        openAlipayModal({
                          title: list.length === 1 ? list[0].item.name : `组合方案 · 共 ${list.length} 项`,
                          spec: `${bagSpecSummary}${mergedAnesFee > 0 ? `（含同台麻检 ¥${mergedAnesFee}）` : ''}`,
                          total,
                          categories: cats,
                          payMode: 'full'
                        })
                    },
                    '支付全款'
                  )
                ]
              : total > 0
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'apple-pill-solid sm',
                      onClick: () =>
                        openAlipayModal({
                          title: list.length === 1 ? list[0].item.name : `组合方案 · 共 ${list.length} 项`,
                          spec: `${bagSpecSummary}${mergedAnesFee > 0 ? `（含同台麻检 ¥${mergedAnesFee}）` : ''}`,
                          total,
                          categories: cats,
                          payMode: 'full'
                        })
                    },
                    '付款'
                  )
                : null,
            h('button', { type: 'button', className: 'apple-pill-outline sm', onClick: copyBagSchedule }, '复制方案汇总单')
          )
        ),
        h(
          'div',
          { className: 'flyout-bag-items' },
          list.map((row) =>
            h(
              'div',
              { className: 'flyout-bag-row' },
              h(
                'div',
                { className: 'flyout-bag-row-left' },
                h('img', { src: row.item.imageUrl, alt: row.item.name, style: { objectFit: 'cover', borderRadius: '10px' } }),
                h(
                  'div',
                  null,
                  h('div', { style: { fontSize: '15px', fontWeight: '600' } }, row.item.name),
                  h('div', { style: { fontSize: '12.5px', color: '#86868b', marginTop: '2px' } }, `${row.specLabel}${row.note ? ` · ${row.note}` : ''}`)
                )
              ),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: '12px', flexShrink: '0' } },
                isQuantitySelectableItem(row.item)
                  ? h(
                      'div',
                      { className: 'qty-stepper', style: { transform: 'scale(0.86)' } },
                      h('button', { type: 'button', onClick: () => { row.quantity > 1 ? state.bag[row.bagIndex].quantity-- : state.bag.splice(row.bagIndex, 1); saveBag(); } }, '−'),
                      h('span', null, String(row.quantity)),
                      h('button', { type: 'button', onClick: () => { state.bag[row.bagIndex].quantity++; saveBag(); } }, '+')
                    )
                  : null,
                h('strong', { style: { fontSize: '14.5px', fontVariantNumeric: 'tabular-nums' } }, formatPrice(row.subtotal)),
                h('button', { type: 'button', className: 'apple-text-cta', style: { fontSize: '12.5px' }, onClick: () => { state.bag.splice(row.bagIndex, 1); saveBag(); } }, '移除')
              )
            )
          )
        ),
        (mergedAnesFee > 0 || bagEyeSaved > 0)
          ? h(
              'div',
              { className: 'bag-merge-summary', id: 'bagMergeSummary' },
              h('div', { className: 'bag-merge-row' }, h('span', null, '项目与耗材小计'), h('strong', null, formatPrice(itemsAndConsumablesTotal))),
              bagEyeSaved > 0
                ? h('div', { className: 'bag-merge-row is-accent' }, h('span', null, '眼部多选组合立减'), h('strong', null, `-${formatPrice(bagEyeSaved)}`))
                : null,
              mergedAnesFee > 0
                ? h(
                    'div',
                    { className: 'bag-merge-row is-accent' },
                    h('span', null, `${mergedAnesLabel}${savedAnesFee > 0 ? ` · 已省 ${formatPrice(savedAnesFee)}` : ''}`),
                    h('strong', null, `+${formatPrice(mergedAnesFee)}`)
                  )
                : null,
              h('div', { className: 'buy-receipt-divider' }),
              h('div', { className: 'bag-merge-row' }, h('span', null, '行前实付总计（到院零额外收费）'), h('strong', null, formatPrice(total)))
            )
          : null
      );

  const profileSection = h(
    'div',
    { className: 'flyout-profile-section' },
    h('div', { className: 'flyout-col-heading' }, '预约顾问直连'),
    h(
      'ul',
      { className: 'flyout-profile-list' },
      h('li', null, h('button', { type: 'button', onClick: () => copyText(WECHAT_ID, `微信号 ${WECHAT_ID} 已复制`) }, `复制顾问微信：${WECHAT_ID}`)),
      h('li', null, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); navigateCategory('bone'); } }, '韩国磨骨 5 折专场（10 项）')),
      h('li', null, h('button', { type: 'button', onClick: () => { closeAllFlyouts(); navigateCategory('dermatology'); } }, '皮肤光电与针剂（150 项）'))
    )
  );

  mount(container, mainSection, profileSection);
}

function openSupportModal() {
  closeAllFlyouts();
  document.getElementById('supportModalBackdrop')?.classList.add('open');
}

function closeSupportModal() {
  document.getElementById('supportModalBackdrop')?.classList.remove('open');
}

// ==================== 2. 五大视图路由器 ====================
function teardownProductTheater() {
  runtime.chromaticMorphUpdater = null;
  if (runtime.cardStackTimer) {
    clearInterval(runtime.cardStackTimer);
    runtime.cardStackTimer = 0;
  }
}

function syncNavIndicator() {
  const indicator = document.getElementById('auraNavIndicator');
  const container = document.querySelector('.aura-equidistant-nav');
  if (!indicator || !container) return;
  if (window.innerWidth <= 600) {
    indicator.style.opacity = '0';
    return;
  }
  const activeEl = container.querySelector('.nav-eq-item.active');
  if (!activeEl) {
    indicator.style.opacity = '0';
    return;
  }
  const cRect = container.getBoundingClientRect();
  const aRect = activeEl.getBoundingClientRect();
  if (!aRect.width) {
    indicator.style.opacity = '0';
    return;
  }
  const width = Math.max(18, Math.round(aRect.width * 0.72));
  const left = Math.round(aRect.left - cRect.left + (aRect.width - width) / 2);
  indicator.style.width = `${width}px`;
  indicator.style.transform = `translate3d(${left}px, 0, 0)`;
  indicator.style.opacity = '1';
}

function updateNavbarActiveState() {
  const header = document.getElementById('globalnavHeader');
  const darkActive = state.route.view === 'product' && state.productDarkMode;
  header?.classList.toggle('nav-dark', darkActive);
  document.body.classList.toggle('dark-theme-active', darkActive);

  const needleBtn = document.getElementById('appleLogoMenuTrigger');
  needleBtn?.classList.toggle('active', state.route.view === 'home');

  document.querySelectorAll('#topNavLinks button').forEach((btn) => {
    const key = btn.dataset.nav;
    const isActive =
      (state.route.view === 'category' && key === state.route.param) ||
      (state.route.view === 'product' && findItemById(state.route.param)?.category === key) ||
      (state.route.view === 'buy' && findItemById(state.route.param)?.category === key);
    btn.classList.toggle('active', Boolean(isActive));
  });
  requestAnimationFrame(syncNavIndicator);
}

function cleanupBeforeViewSwitch(targetDomId) {
  if (runtime.homeChapterObserver) {
    runtime.homeChapterObserver.disconnect();
    runtime.homeChapterObserver = null;
  }
  if (runtime.revealObserver) {
    runtime.revealObserver.disconnect();
    runtime.revealObserver = null;
  }
  if (runtime.shopMoreObserver) {
    runtime.shopMoreObserver.disconnect();
    runtime.shopMoreObserver = null;
  }
  if (runtime.imgRecycleObserver) {
    runtime.imgRecycleObserver.disconnect();
    runtime.imgRecycleObserver = null;
  }
  if (runtime.waveFrameId) {
    cancelAnimationFrame(runtime.waveFrameId);
    runtime.waveFrameId = 0;
  }
  if (runtime.dialHintTimer) {
    clearTimeout(runtime.dialHintTimer);
    runtime.dialHintTimer = 0;
  }
  runtime.waveElements = [];
  runtime.focalScrubbing = false;
  const dockEl = document.getElementById('homeFocalNav');
  if (dockEl) {
    dockEl.classList.remove('is-scrubbing', 'is-hinting');
    const oldHud = dockEl.querySelector('.home-focal-hud');
    if (oldHud) oldHud.textContent = '';
  }

  document.querySelectorAll('.apple-view').forEach((el) => {
    const active = el.id === targetDomId;
    el.classList.toggle('active', active);
    if (!active && el.childElementCount > 0) {
      el.textContent = '';
    }
  });
}

function switchActiveView(viewId) {
  const map = { home: 'viewHome', category: 'viewCategory', product: 'viewProduct', shop: 'viewShop', buy: 'viewBuy' };
  const targetDomId = map[viewId] || 'viewHome';
  document.body.dataset.view = viewId || 'home';
  cleanupBeforeViewSwitch(targetDomId);
}

function setHashRoute(hash) {
  if (window.location.hash !== hash) window.location.hash = hash;
  else syncFromHash();
}

function navigateHome() {
  closeAllFlyouts();
  setHashRoute('#home');
}

function navigateCategory(catKey) {
  closeAllFlyouts();
  setHashRoute(`#category/${encodeURIComponent(catKey || 'bone')}`);
}

function navigateProduct(itemId) {
  closeAllFlyouts();
  setHashRoute(`#product/${encodeURIComponent(itemId || 'bone-1')}`);
}

function navigateShop(catKey = 'ALL', opts = {}) {
  closeAllFlyouts();
  if (!opts.preserveSubcat) state.shopSubcat = 'ALL';
  if (!opts.preserveSearch) state.shopSearch = '';
  state.shopCategory = catKey || 'ALL';
  setHashRoute(`#shop/${encodeURIComponent(state.shopCategory)}`);
}

function navigateBuy(itemId, preset = {}) {
  closeAllFlyouts();
  const item = findItemById(itemId);
  state.buyConfig.itemId = item.id;
  if (preset.directorId) state.buyConfig.directorId = preset.directorId;
  state.buyConfig.tier = 'single';
  state.buyConfig.payMode = 'deposit';
  state.buyConfig.quantity = 1;
  state.buyConfig.note = '';
  state.buyConfig.slideIndex = 0;
  state.buyConfig.anesthesia = item.category === 'surgery' ? (item.anesthesia || 'local') : 'none';
  state.buyConfig.consumables = {};
  state.buyConfig.comboItemIds = [];
  state.buyConfig.extraHairUnits = 0;
  state.buyConfig.otherConsumablesOpen = false;
  setHashRoute(`#buy/${encodeURIComponent(item.id)}`);
}

function syncFromHash() {
  teardownProductTheater();
  closeAllFlyouts();
  closeAlipayModal();
  closeSupportModal();
  const raw = (window.location.hash || '#home').replace(/^#/, '');
  const slashIdx = raw.indexOf('/');
  const route = slashIdx === -1 ? raw : raw.slice(0, slashIdx);
  const param = slashIdx === -1 ? '' : decodeURIComponent(raw.slice(slashIdx + 1));

  switch (route) {
    case 'category':
      state.route = { view: 'category', param: param || 'bone' };
      switchActiveView('category');
      renderCategoryView(state.route.param);
      break;
    case 'product':
      state.route = { view: 'product', param: param || 'bone-1' };
      switchActiveView('product');
      renderProductView(state.route.param);
      break;
    case 'shop':
      state.route = { view: 'shop', param: param || 'ALL' };
      state.shopCategory = state.route.param;
      switchActiveView('shop');
      renderShopView();
      break;
    case 'buy': {
      const nextParam = param || 'bone-7';
      const switched = state.buyConfig.itemId !== nextParam;
      state.route = { view: 'buy', param: nextParam };
      state.buyConfig.itemId = nextParam;
      if (switched) {
        const nextItem = findItemById(nextParam);
        state.buyConfig.tier = 'single';
        state.buyConfig.payMode = 'deposit';
        state.buyConfig.quantity = 1;
        state.buyConfig.note = '';
        state.buyConfig.slideIndex = 0;
        state.buyConfig.anesthesia = nextItem.category === 'surgery' ? (nextItem.anesthesia || 'local') : 'none';
        state.buyConfig.consumables = {};
        state.buyConfig.comboItemIds = [];
        state.buyConfig.extraHairUnits = 0;
        state.buyConfig.otherConsumablesOpen = false;
      }
      switchActiveView('buy');
      renderBuyView(nextParam);
      break;
    }
    default:
      state.route = { view: 'home', param: '' };
      switchActiveView('home');
      renderHomeView();
      break;
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
  updateNavbarActiveState();
  updateHomeFocalDock();
  requestAnimationFrame(() => {
    observeReveals(document.getElementById('appleViewRoot'));
    observeManagedImages(document.getElementById('appleViewRoot'));
    ensureWaveLoop();
    updateHomeFocalDock();
  });
}

// ==================== 3. VIEW 1: 日式侘寂极简首页 (#home · 6 大美学核心分馆) ====================
// 严格从上到下排序：1 整形手术 -> 2 口腔美学 -> 3 上门医师(江浙沪) -> 4 皮肤光电与针剂 -> 5 韩国院长磨骨 -> 6 全国严选院所
function scrollToDockElement(el) {
  if (!el) return;
  const align = () => {
    const r = el.getBoundingClientRect();
    if (Math.abs(r.top - 84) > 8) window.scrollBy(0, r.top - 84);
    updateHomeFocalDock();
  };
  el.scrollIntoView({ behavior: 'auto', block: 'start' });
  requestAnimationFrame(() => {
    align();
    setTimeout(align, 80);
  });
}

function renderFocalDock(mode, items, onJump, resolveActiveIndex = null) {
  const dock = document.getElementById('homeFocalNav');
  if (!dock || !items || !items.length) return;
  if (runtime.dialHintTimer) {
    clearTimeout(runtime.dialHintTimer);
    runtime.dialHintTimer = 0;
  }
  runtime.focalDock = { mode, items, resolveActiveIndex };
  runtime.focalScrubbing = false;
  dock.classList.remove('is-scrubbing', 'is-hinting');

  const hud = h('div', { className: 'home-focal-hud', 'aria-live': 'off' });
  const readoutRow = h(
    'div',
    { className: 'home-focal-readout' },
    items.map((item, idx) =>
      h('button', {
        type: 'button',
        className: idx === 0 ? 'is-current' : '',
        dataset: { dockIdx: String(idx) },
        onClick: () => {
          unlockGearAudio();
          triggerGearHaptic('detent');
          onJump(idx);
        }
      }, item.text)
    )
  );
  const ticks = [];
  for (let i = 0; i < 33; i += 1) {
    ticks.push(h('span', { className: 'home-focal-tick' }));
  }

  let scrub = null;
  const getPctFromX = (clientX) => {
    const r = ruler.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
  };

  const applyScrubStep = (clientX) => {
    if (!scrub) return;
    const pct = getPctFromX(clientX);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (maxScroll > 0) {
      window.scrollTo({ top: Math.round(pct * maxScroll), behavior: 'auto' });
    }
    const { activeIdx, itemCount } = resolveCurrentDockIndex();
    const tickIdx = Math.round(pct * (ticks.length - 1));
    if (activeIdx !== scrub.lastDetent) {
      scrub.lastDetent = activeIdx;
      scrub.lastTick = tickIdx;
      triggerGearHaptic('detent');
    } else if (tickIdx !== scrub.lastTick) {
      scrub.lastTick = tickIdx;
      triggerGearHaptic('tick');
    }
    const labelTxt = items[activeIdx]?.text || items[Math.round(pct * (items.length - 1))]?.text || '';
    if (labelTxt) hud.textContent = `${labelTxt} · ${Math.round(pct * 100)}%`;
    updateFocalWaveVisual(dock, activeIdx, itemCount, pct, true);
  };

  const endScrub = (ev) => {
    if (!scrub || (ev.pointerId != null && scrub.pointerId != null && ev.pointerId !== scrub.pointerId)) return;
    const wasTap = !scrub.moved;
    const endX = typeof ev.clientX === 'number' ? ev.clientX : scrub.lastX;
    scrub = null;
    runtime.focalScrubbing = false;
    dock.classList.remove('is-scrubbing');
    ruler.classList.remove('is-scrubbing');
    hud.textContent = '';
    try {
      if (ev.pointerId != null && ruler.hasPointerCapture?.(ev.pointerId)) {
        ruler.releasePointerCapture(ev.pointerId);
      }
    } catch (_) {}
    if (wasTap) {
      const pct = getPctFromX(endX);
      triggerGearHaptic('detent');
      onJump(Math.round(pct * Math.max(0, items.length - 1)));
    } else {
      updateHomeFocalDock();
    }
  };

  const ruler = h(
    'div',
    {
      className: 'home-focal-ruler',
      title: '左右拖动拨轮滚动页面，轻点快速定位',
      onPointerdown: (ev) => {
        if (ev.button != null && ev.button !== 0) return;
        ev.preventDefault();
        unlockGearAudio();
        if (runtime.dialHintTimer) {
          clearTimeout(runtime.dialHintTimer);
          runtime.dialHintTimer = 0;
        }
        dock.classList.remove('is-hinting');
        try { sessionStorage.setItem('aura_dial_hint_seen', '1'); } catch (_) {}
        try { ruler.setPointerCapture?.(ev.pointerId); } catch (_) {}
        const initPct = getPctFromX(ev.clientX);
        const { activeIdx } = resolveCurrentDockIndex();
        scrub = {
          pointerId: ev.pointerId,
          startX: ev.clientX,
          lastX: ev.clientX,
          moved: false,
          lastTick: Math.round(initPct * (ticks.length - 1)),
          lastDetent: activeIdx
        };
        runtime.focalScrubbing = true;
        dock.classList.add('is-scrubbing');
        ruler.classList.add('is-scrubbing');
        const initLabel = items[activeIdx]?.text || '';
        if (initLabel) hud.textContent = `${initLabel} · ${Math.round(initPct * 100)}%`;
        triggerGearHaptic('tick');
      },
      onPointermove: (ev) => {
        if (!scrub || (ev.pointerId != null && scrub.pointerId != null && ev.pointerId !== scrub.pointerId)) return;
        scrub.lastX = ev.clientX;
        if (!scrub.moved && Math.abs(ev.clientX - scrub.startX) >= 4) {
          scrub.moved = true;
        }
        if (scrub.moved) {
          ev.preventDefault();
          applyScrubStep(ev.clientX);
        }
      },
      onPointerup: endScrub,
      onPointercancel: endScrub
    },
    h('div', { className: 'home-focal-ruler-needle' }),
    h('div', { className: 'home-focal-ticks' }, ticks)
  );
  ruler.addEventListener(
    'touchmove',
    (ev) => {
      if (runtime.focalScrubbing) ev.preventDefault();
    },
    { passive: false }
  );

  const buildSoundIcon = (muted) =>
    svgEl(
      'svg',
      { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      muted
        ? [
            svgEl('path', { d: 'M11 5 6 9H2v6h4l5 4V5z' }),
            svgEl('line', { x1: 22, y1: 9, x2: 16, y2: 15 }),
            svgEl('line', { x1: 16, y1: 9, x2: 22, y2: 15 })
          ]
        : [
            svgEl('path', { d: 'M11 5 6 9H2v6h4l5 4V5z' }),
            svgEl('path', { d: 'M15.5 8.5a5 5 0 0 1 0 7' }),
            svgEl('path', { d: 'M18.5 5.5a9 9 0 0 1 0 13' })
          ]
    );

  const soundBtn = h(
    'button',
    {
      type: 'button',
      className: `home-focal-sound-btn ${runtime.gearSoundMuted ? 'is-muted' : ''}`,
      'aria-label': runtime.gearSoundMuted ? '开启拨轮机械音效' : '关闭拨轮机械音效',
      title: runtime.gearSoundMuted ? '开启拨轮音效' : '静音拨轮音效',
      onClick: (ev) => {
        ev.stopPropagation();
        runtime.gearSoundMuted = !runtime.gearSoundMuted;
        soundBtn.classList.toggle('is-muted', runtime.gearSoundMuted);
        soundBtn.setAttribute('aria-label', runtime.gearSoundMuted ? '开启拨轮机械音效' : '关闭拨轮机械音效');
        soundBtn.replaceChildren(buildSoundIcon(runtime.gearSoundMuted));
        if (!runtime.gearSoundMuted) {
          unlockGearAudio();
          playGearAudioTick('detent');
        }
      }
    },
    buildSoundIcon(runtime.gearSoundMuted)
  );

  const rulerRow = h('div', { className: 'home-focal-ruler-row' }, ruler, soundBtn);

  mount(dock, hud, readoutRow, rulerRow);
  updateHomeFocalDock();

  try {
    if (!sessionStorage.getItem('aura_dial_hint_seen')) {
      sessionStorage.setItem('aura_dial_hint_seen', '1');
      if (runtime.dialHintTimer) clearTimeout(runtime.dialHintTimer);
      runtime.dialHintTimer = setTimeout(() => {
        if (!hud.isConnected || !dock.isConnected || runtime.focalScrubbing) return;
        hud.textContent = '左右滑动波形可快速浏览';
        dock.classList.add('is-hinting');
        runtime.dialHintTimer = setTimeout(() => {
          dock.classList.remove('is-hinting');
          if (hud.isConnected && !runtime.focalScrubbing) hud.textContent = '';
        }, 2600);
      }, 1500);
    }
  } catch (_) {}
}

function renderHomeFocalDock() {
  const labels = [
    { key: 'surgery', text: '整形' },
    { key: 'dental', text: '口腔' },
    { key: 'visiting', text: '上门' },
    { key: 'dermatology', text: '光电' },
    { key: 'bone', text: '磨骨' },
    { key: 'partners', text: '全国' }
  ];
  const scrollToChapter = (idx) => {
    const secs = document.querySelectorAll('#viewHome .wabi-chapter');
    const target = secs[idx];
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  renderFocalDock('home', labels, scrollToChapter);
}

function renderHomeView() {
  const root = document.getElementById('viewHome');
  if (!root) return;

  const QUICK_EXPLORE_CTA = {
    surgery: { label: '支持的医院', action: () => openCategoryHospitalsModal('surgery') },
    dental: { label: '支持的医院', action: () => openCategoryHospitalsModal('dental') },
    visiting: { label: '全国主要城市均有上门医师合作', action: () => openVisitingDoctorsModal() },
    dermatology: { label: '支持的医院', action: () => openCategoryHospitalsModal('dermatology') },
    bone: { label: '支持的医院', action: () => openCategoryHospitalsModal('bone') },
    partners: { label: '全国知名医生', action: () => openNationalDoctorsModal() }
  };

  const cityStrip = h(
    'div',
    { className: 'aura-city-strip aura-quiet-ribbon', 'aria-label': '按服务城市快速分流' },
    h(
      'button',
      {
        type: 'button',
        className: 'aura-ribbon-link is-primary',
        onClick: () => document.querySelector('#viewHome .wabi-chapter')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      },
      '上海直约'
    ),
    h('span', { className: 'aura-ribbon-sep', 'aria-hidden': 'true' }, '·'),
    h(
      'button',
      { type: 'button', className: 'aura-ribbon-link', onClick: () => navigateCategory('visiting') },
      '主要城市上门'
    ),
    h('span', { className: 'aura-ribbon-sep', 'aria-hidden': 'true' }, '·'),
    h(
      'button',
      { type: 'button', className: 'aura-ribbon-link', onClick: () => navigateCategory('partners') },
      '全国645院低10%+'
    )
  );

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const homeOrder = ['surgery', 'dental', 'visiting', 'dermatology', 'bone', 'partners'];
  const chapters = homeOrder.map((key, idx) => {
    const meta = getCategoryMeta(key);
    const isAltTone = idx % 2 === 1;
    const primaryLabel = key === 'partners'
      ? `查询 ${meta.count} 家合作院所`
      : `浏览全部 ${meta.count} 项`;
    const secondary = QUICK_EXPLORE_CTA[key] || { label: '进一步了解', action: () => navigateCategory(key) };

    const heroImgEl = h('img', {
      src: meta.heroImg,
      alt: meta.label,
      decoding: 'async',
      loading: idx === 0 ? 'eager' : 'lazy',
      fetchpriority: idx === 0 ? 'high' : 'auto'
    });

    const figureWrap = h(
      'div',
      {
        className: 'wabi-hero-figure',
        onClick: () => navigateCategory(key),
        onPointermove: finePointer
          ? (ev) => {
              const r = ev.currentTarget.getBoundingClientRect();
              const nx = ((ev.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
              const ny = ((ev.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
              heroImgEl.style.transform = `perspective(960px) rotateY(${(nx * 3.2).toFixed(2)}deg) rotateX(${(-ny * 2.8).toFixed(2)}deg) scale(1.02)`;
            }
          : undefined,
        onPointerleave: finePointer
          ? () => {
              heroImgEl.style.transform = '';
            }
          : undefined
      },
      heroImgEl
    );

    return h(
      'section',
      {
        className: `wabi-chapter ${isAltTone ? 'tone-mist' : ''} ${idx === 0 ? 'aura-inview' : ''}`.trim(),
        dataset: { category: key },
        'aria-label': meta.label
      },
      h(
        'div',
        { className: 'wabi-chapter-header' },
        h('div', { className: 'wabi-shanghai-whisper' }, meta.badge),
        idx === 0 ? h('h1', { className: 'wabi-title' }, meta.headline) : h('h2', { className: 'wabi-title' }, meta.headline),
        h('p', { className: 'wabi-subline' }, meta.tagline),
        h(
          'div',
          { className: 'wabi-cta-row' },
          h('button', { type: 'button', className: 'wabi-btn-solid', onClick: () => navigateCategory(key) }, primaryLabel),
          h('button', { type: 'button', className: 'wabi-btn-outline', onClick: secondary.action }, secondary.label)
        )
      ),
      figureWrap
    );
  });

  const brandMetrics = h(
    'section',
    { className: 'aura-brand-metrics', 'aria-label': '平台服务保障指标' },
    [
      { val: `${CATALOG.items.length}`, unit: '项', label: '全系明码直约项目' },
      { val: '16', unit: '家', label: '沪上直约认证院区' },
      { val: '645', unit: '家', label: '全国 28 省市合作院所' },
      { val: '0', unit: '元', label: '到院额外隐形加价' }
    ].map((m) =>
      h(
        'div',
        { className: 'aura-metric-cell' },
        h('div', { className: 'aura-metric-num' }, m.val, h('span', null, m.unit)),
        h('div', { className: 'aura-metric-lbl' }, m.label)
      )
    )
  );

  mount(root, cityStrip, h('div', { className: 'wabi-home-stack' }, chapters, brandMetrics));
  renderHomeFocalDock();

  if (runtime.homeChapterObserver) runtime.homeChapterObserver.disconnect();
  if ('IntersectionObserver' in window) {
    runtime.homeChapterObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('aura-inview');
            runtime.homeChapterObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    root.querySelectorAll('.wabi-chapter:not(.aura-inview)').forEach((sec) => runtime.homeChapterObserver.observe(sec));
  } else {
    root.querySelectorAll('.wabi-chapter').forEach((sec) => sec.classList.add('aura-inview'));
  }
}

// ==================== 4A. 全国合作院所纯白动效档案弹窗与专页 (#category/partners) ====================
function findPartnerClinic(city, clinicName) {
  const reg = (CATALOG.partners || []).find((r) => r.city === city);
  const found = reg?.clinics.find((c) => c.name === clinicName);
  return found || {
    name: clinicName,
    featured: false,
    address: `${city}核心商圈认证合作院区（预约确认后发送精准导航）`,
    scaleLabel: '认证直连 · 正规合作院区',
    intro: `具备正规执业资质的${city}直连合作美学院区，享专属团购折上再减通道。`,
    highlights: [
      '该院能做的任何项目均可通过我们预约，实付比美团、新氧团购价再低至少 10%（30 天内退还差价）。',
      '到院享同款执业医师与原厂扫码验真耗材，与直接到院诊疗完全一致。',
      '条件适合医院案例标准时，顾问直接为您对接院方，申请比常规价更低的专属案例价。'
    ]
  };
}

function buildThreeStepStrip(steps, extraClass = '') {
  return h(
    'div',
    { className: `aura-flow-strip ${extraClass}`.trim() },
    steps.map((txt, idx) => [
      idx > 0 ? h('span', { className: 'aura-flow-arrow' }, '→') : null,
      h('div', { className: 'aura-flow-step' }, h('span', { className: 'aura-step-dot' }, String(idx + 1)), h('span', null, txt))
    ])
  );
}

function openPartnerModal(city, clinicName) {
  const modalCtx = prepareBackdropModal(false);
  if (!modalCtx) return;
  const { backdrop, body } = modalCtx;

  const clinic = findPartnerClinic(city, clinicName);
  const highlights = Array.isArray(clinic.highlights) && clinic.highlights.length
    ? clinic.highlights
    : [
        '该院能做的任何项目均可通过我们预约，实付比美团、新氧团购价再低至少 10%（30 天内退还差价）。',
        '到院享同款执业医师与原厂扫码验真耗材，与直接到院诊疗完全一致。',
        '条件适合医院案例标准时，顾问直接为您对接院方，申请比常规价更低的专属案例价。'
      ];

  const normalOrderText = [
    '【AURA 素白医美 · 全国合作院所预约】',
    `意向城市：${city}`,
    `意向医院：${clinic.name}`,
    `院区地址：${clinic.address}`,
    '专享权益：比美团/新氧团购价再低至少 10%（30 天内退还差价）',
    `顾问微信：${WECHAT_ID}`
  ].join('\n');

  const caseOrderText = [
    '【AURA 素白医美 · 更低案例价评估申请】',
    `意向城市：${city}`,
    `意向医院：${clinic.name}`,
    `院区地址：${clinic.address}`,
    '申请权益：形象契合医院案例要求，申请低于常规折上折的专属案例价',
    `请附素颜正侧面照片发顾问微信：${WECHAT_ID}`
  ].join('\n');

  const flapBadgeMount = h('div', { className: 'partner-dossier-flap' },
    buildSplitFlapCells('00%', '00%', true, 'is-light is-accent'),
    h('span', { className: 'partner-dossier-flap-sub' }, '比美团/新氧团购再低')
  );

  const pinSvg = createPinIcon();

  mount(
    body,
    h(
      'div',
      { className: 'partner-dossier' },
      h(
        'div',
        { className: 'partner-dossier-head partner-dossier-reveal', style: { '--stagger': '0' } },
        h(
          'div',
          null,
          h('span', { className: 'partner-dossier-badge' }, `${city} · ${clinic.scaleLabel || '合作院区'}`),
          h('h3', { className: 'partner-dossier-title' }, clinic.name)
        ),
        flapBadgeMount
      ),
      h(
        'div',
        { className: 'partner-address-bar partner-dossier-reveal', style: { '--stagger': '1' } },
        h('div', { className: 'partner-address-left' }, pinSvg, h('span', null, clinic.address)),
        h('button', { type: 'button', className: 'partner-copy-addr', onClick: () => copyText(clinic.address, `已复制 ${clinic.name} 地址`) }, '复制地址')
      ),
      h('p', { className: 'partner-intro-text partner-dossier-reveal', style: { '--stagger': '2' } }, clinic.intro),
      h(
        'div',
        { className: 'partner-highlights-list partner-dossier-reveal', style: { '--stagger': '3' } },
        highlights.map((hl, idx) =>
          h(
            'div',
            { className: 'partner-highlight-row' },
            h('span', { className: 'partner-highlight-idx' }, `0${idx + 1}`),
            h('span', null, hl)
          )
        )
      ),
      h(
        'div',
        { className: 'partner-dossier-reveal', style: { '--stagger': '3.5' } },
        buildThreeStepStrip(['选院发项目', '到院核验施术', '30天内退差价'], 'partner-flow-steps')
      ),
      h(
        'div',
        { className: 'partner-dossier-actions partner-dossier-reveal', style: { '--stagger': '4' } },
        h('button', { type: 'button', className: 'buy-btn-primary', onClick: () => copyText(normalOrderText, `已复制 ${clinic.name} 预约与微信 ${WECHAT_ID}`) }, `团购再低 10%+ 预约 · 微信 ${WECHAT_ID}`),
        h('button', { type: 'button', className: 'buy-btn-secondary', onClick: () => copyText(caseOrderText, `已复制 ${clinic.name} 案例价申请与微信 ${WECHAT_ID}`) }, '条件合适 · 申请更低案例价')
      )
    )
  );
  backdrop.classList.add('open');

  // Trigger Split-Flap mechanical kinetic flip from 00% to -10%+ seamlessly inside modal
  setTimeout(() => {
    if (!flapBadgeMount.isConnected) return;
    mount(
      flapBadgeMount,
      buildSplitFlapCells('-10%+', '00%', true, 'is-light is-accent'),
      h('span', { className: 'partner-dossier-flap-sub' }, '比美团/新氧团购再低 · 30天退差')
    );
  }, 90);
}

// ==================== 4A-2. 首页六大板块：支持的医院 / 上门合作医师 / 全国知名医生弹层 ====================
function openCategoryHospitalsModal(catKey) {
  const modalCtx = prepareBackdropModal(true);
  if (!modalCtx) return;
  const { backdrop, body } = modalCtx;

  const hospitals = (CATALOG.supportedHospitals || {})[catKey] || [];
  const meta = getCategoryMeta(catKey);
  const subtitleMap = {
    surgery: '合作上海 10 家正规整形医疗机构 · 附院区地址、简介与整形外科主诊专家，面诊预约零隐形加价。',
    dental: '支持在上海 10 家合作院区美容牙科面诊施术 · 含全瓷贴面、正畸及美学口腔执业团队介绍。',
    dermatology: '含 10 家合作综合院区与 4 家皮肤科专诊（共 14 家）· 全系光电探头与针剂当面扫码验真。',
    bone: '仅选具备国家卫健委四级高难度颌面轮廓手术资质的合作医院 · 韩国院长限时 5 折亲诊。'
  };
  const badgeMap = {
    surgery: `上海合作院区 · ${hospitals.length} 家`,
    dental: `口腔美学合作院区 · ${hospitals.length} 家`,
    dermatology: `含 4 家皮肤科专诊 · 共 ${hospitals.length} 家`,
    bone: `上海四级颌面资质 · ${hospitals.length} 家`
  };

  let activeShort = 'ALL';
  const filterBarMount = h('div', { className: 'hosp-filter-bar' });
  const listMount = h('div', { className: 'hosp-modal-list' });

  function renderFilterAndList() {
    if (hospitals.length >= 4) {
      const chips = [{ key: 'ALL', label: `全部 (${hospitals.length})` }].concat(
        hospitals.map((hp) => ({ key: hp.shortName, label: hp.shortName }))
      );
      mount(
        filterBarMount,
        chips.map((c) =>
          h(
            'button',
            {
              type: 'button',
              className: `hosp-filter-chip ${activeShort === c.key ? 'active' : ''}`,
              onClick: () => {
                activeShort = c.key;
                renderFilterAndList();
              }
            },
            c.label
          )
        )
      );
    } else {
      mount(filterBarMount);
    }

    const visibleHospitals = activeShort === 'ALL'
      ? hospitals
      : hospitals.filter((hp) => hp.shortName === activeShort);

    mount(
      listMount,
      visibleHospitals.map((hp, idx) =>
        h(
          'article',
          { className: 'hosp-card', style: { '--stagger': String(Math.min(idx, 8)) } },
          h(
            'div',
            { className: 'hosp-card-head' },
            h(
              'div',
              { className: 'hosp-card-titles' },
              h('span', { className: 'hosp-card-short' }, hp.shortName),
              h('h4', { className: 'hosp-card-name' }, hp.name)
            ),
            h('span', { className: 'hosp-card-tag' }, hp.tag || '')
          ),
          h(
            'div',
            { className: 'hosp-card-addr' },
            h('div', { className: 'hosp-card-addr-text' }, createPinIcon(), h('span', null, hp.address)),
            h(
              'button',
              {
                type: 'button',
                className: 'partner-copy-addr',
                onClick: () => copyText(hp.address, `已复制 ${hp.shortName} 地址`)
              },
              '复制地址'
            )
          ),
          h('p', { className: 'hosp-card-intro' }, hp.intro),
          h(
            'div',
            { className: 'hosp-doc-section' },
            h('div', { className: 'hosp-doc-sec-title' }, catKey === 'dental' ? '口腔科 / 牙科医师介绍' : catKey === 'bone' ? '四级磨骨 / 颌面专家团队' : catKey === 'dermatology' ? '皮肤光电与微整专家' : '整形外科核心专家团队'),
            h(
              'div',
              { className: 'hosp-doc-list' },
              (hp.doctors || []).map((doc) =>
                h(
                  'div',
                  { className: 'hosp-doc-row' },
                  h(
                    'div',
                    { className: 'hosp-doc-meta' },
                    h('span', { className: 'hosp-doc-name' }, doc.name),
                    h('span', { className: 'hosp-doc-title' }, doc.title)
                  ),
                  h('div', { className: 'hosp-doc-spec' }, doc.specialty)
                )
              )
            )
          )
        )
      )
    );
  }

  renderFilterAndList();

  mount(
    body,
    h(
      'div',
      { className: 'hosp-modal-wrap' },
      h(
        'div',
        { className: 'hosp-modal-head' },
        h('span', { className: 'partner-dossier-badge' }, badgeMap[catKey] || `合作院区 · ${hospitals.length} 家`),
        h('h3', { className: 'partner-dossier-title' }, `${meta.label} · 支持的医院`),
        h('p', { className: 'hosp-modal-sub' }, subtitleMap[catKey] || '')
      ),
      filterBarMount,
      listMount,
      h(
        'div',
        { className: 'hosp-modal-foot' },
        h(
          'button',
          {
            type: 'button',
            className: 'buy-btn-primary',
            onClick: () => {
              closeAlipayModal();
              navigateCategory(catKey);
            }
          },
          `浏览该板块全部 ${meta.count} 项 ›`
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'buy-btn-secondary',
            onClick: () => {
              closeAlipayModal();
              openSupportModal();
            }
          },
          `微信预约与院区排班 · ${WECHAT_ID}`
        )
      )
    )
  );
  backdrop.classList.add('open');
}

function openVisitingDoctorsModal() {
  const modalCtx = prepareBackdropModal(true);
  if (!modalCtx) return;
  const { backdrop, body } = modalCtx;

  const data = CATALOG.visitingDoctors || {};
  const cities = data.cities || [];
  const doctors = data.doctors || [];

  mount(
    body,
    h(
      'div',
      { className: 'hosp-modal-wrap' },
      h(
        'div',
        { className: 'hosp-modal-head' },
        h('span', { className: 'partner-dossier-badge' }, '全国主要城市合作 · 当面扫码验真'),
        h('h3', { className: 'partner-dossier-title' }, data.headline || '全国主要城市均有上门医师合作'),
        h('p', { className: 'hosp-modal-sub' }, data.subtitle || '')
      ),
      h(
        'div',
        { className: 'vdoc-cities-row' },
        cities.map((c) => h('span', { className: 'vdoc-city-pill' }, c)),
        h('span', { className: 'vdoc-city-pill is-more' }, '等一二线主要城市')
      ),
      h(
        'div',
        { className: 'vdoc-rule-banner' },
        h('span', { className: 'vdoc-rule-title' }, '执业保密与动态派诊说明'),
        h('p', { className: 'vdoc-rule-text' }, data.rule || '')
      ),
      h(
        'div',
        { className: 'vdoc-grid' },
        doctors.map((doc) =>
          h(
            'article',
            { className: 'vdoc-card' },
            h(
              'div',
              { className: 'vdoc-card-head' },
              h('span', { className: 'vdoc-name' }, doc.name),
              h('span', { className: 'vdoc-title' }, doc.title)
            ),
            h('div', { className: 'vdoc-resume' }, doc.resume),
            h('div', { className: 'vdoc-cert' }, doc.cert),
            h('p', { className: 'vdoc-spec' }, doc.specialty)
          )
        )
      ),
      h(
        'div',
        { className: 'hosp-modal-foot' },
        h(
          'button',
          {
            type: 'button',
            className: 'buy-btn-primary',
            onClick: () => {
              closeAlipayModal();
              navigateCategory('visiting');
            }
          },
          `浏览上门项目与明码价目 (${getCategoryMeta('visiting').count} 项) ›`
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'buy-btn-secondary',
            onClick: () => {
              closeAlipayModal();
              openSupportModal();
            }
          },
          `发城市匹配同城上门医师 · ${WECHAT_ID}`
        )
      )
    )
  );
  backdrop.classList.add('open');
}

function openNationalDoctorsModal() {
  const modalCtx = prepareBackdropModal(true);
  if (!modalCtx) return;
  const { backdrop, body } = modalCtx;

  const data = CATALOG.nationalDoctors || {};
  const doctors = data.doctors || [];
  const moreCities = data.moreCities || [];
  const groups = ['ALL', '北京', '上海', '广州', '深圳', '杭州', '成渝', '宁汉'];
  let activeGroup = 'ALL';

  const filterBarMount = h('div', { className: 'hosp-filter-bar ndoc-filter-bar' });
  const gridMount = h('div', { className: 'ndoc-grid' });

  function renderList() {
    mount(
      filterBarMount,
      groups.map((g) => {
        const count = g === 'ALL' ? doctors.length : doctors.filter((d) => d.group === g).length;
        const label = g === 'ALL' ? `全部节选 (${count}+)` : `${g} (${count})`;
        return h(
          'button',
          {
            type: 'button',
            className: `hosp-filter-chip ${activeGroup === g ? 'active' : ''}`,
            onClick: () => {
              activeGroup = g;
              renderList();
            }
          },
          label
        );
      }),
      h('span', { className: 'ndoc-filter-more' }, '+ 其余 19 省市未尽录…')
    );

    const visibleDocs = activeGroup === 'ALL'
      ? doctors
      : doctors.filter((d) => d.group === activeGroup);

    mount(
      gridMount,
      visibleDocs.map((doc) =>
        h(
          'article',
          { className: 'ndoc-card' },
          h(
            'div',
            { className: 'ndoc-card-top' },
            h(
              'div',
              { className: 'ndoc-card-id' },
              h('span', { className: 'ndoc-city-badge' }, doc.city),
              h('span', { className: 'ndoc-name' }, doc.name)
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'partner-copy-addr',
                onClick: () =>
                  copyText(
                    `【AURA 素白医美 · 全国名医档期咨询】\n意向城市：${doc.city}\n意向医院：${doc.hospital}\n意向医生：${doc.name}（${doc.title}）\n顾问微信：${WECHAT_ID}`,
                    `已复制 ${doc.name} 预约与顾问微信`
                  )
              },
              '问档期'
            )
          ),
          h('div', { className: 'ndoc-title-hosp' }, `${doc.title} · ${doc.hospital}`),
          h('p', { className: 'ndoc-spec' }, doc.specialty)
        )
      )
    );
  }

  renderList();

  mount(
    body,
    h(
      'div',
      { className: 'hosp-modal-wrap' },
      h(
        'div',
        { className: 'hosp-modal-head' },
        h('span', { className: 'partner-dossier-badge' }, data.totalLabel || '全国 645 家合作院所 · 2,800+ 位在职名医'),
        h('h3', { className: 'partner-dossier-title' }, '全国知名医生（仅节选 36 位代表）'),
        h('p', { className: 'hosp-modal-sub' }, '覆盖北京、上海、广州、深圳、杭州、成都、重庆、南京、武汉等核心名医，645 家合作院所全院专家皆可预约享团购再低 10%+。')
      ),
      filterBarMount,
      gridMount,
      h(
        'div',
        { className: 'ndoc-overflow-more' },
        h(
          'div',
          { className: 'ndoc-fade-preview', 'aria-hidden': 'true' },
          h('div', { className: 'ndoc-ghost-card' }, '西安 · 郭树忠 / 卢涛 · 西安国医整形医院'),
          h('div', { className: 'ndoc-ghost-card' }, '长沙 · 周巍 / 肖征刚 · 长沙雅美 / 美莱')
        ),
        h('div', { className: 'ndoc-overflow-badge' }, '篇幅所限 · 名医库持续展开'),
        h('p', { className: 'ndoc-overflow-note' }, data.overflowNote || ''),
        h(
          'div',
          { className: 'ndoc-more-cities' },
          `未完全列出城市：${moreCities.join(' · ')} 等全国 28 省市 645 家合作院所（有指定医生可直接发名字给顾问微信 ${WECHAT_ID} 查档期与折后价）`
        )
      ),
      h(
        'div',
        { className: 'hosp-modal-foot' },
        h(
          'button',
          {
            type: 'button',
            className: 'buy-btn-primary',
            onClick: () => {
              closeAlipayModal();
              navigateCategory('partners');
            }
          },
          '浏览全国 645 家合作院所 ›'
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'buy-btn-secondary',
            onClick: () => {
              closeAlipayModal();
              openSupportModal();
            }
          },
          `发医生名字查折后价 · ${WECHAT_ID}`
        )
      )
    )
  );
  backdrop.classList.add('open');
}

function renderPartnersCategoryView(root, meta) {
  const regions = CATALOG.partners || [];
  const totalClinics = regions.reduce((s, r) => s + r.count, 0);
  if (!state.partnerCity || (state.partnerCity !== 'ALL' && !regions.some((r) => r.city === state.partnerCity))) {
    state.partnerCity = 'ALL';
  }
  let partnerQuery = state.partnerInitialSearch || '';
  state.partnerInitialSearch = '';

  const headerWrap = h(
    'div',
    { className: 'cat-header-wrap' },
    h('div', { className: 'wabi-shanghai-whisper', style: { justifyContent: 'center', marginBottom: '6px' } }, `全国 ${regions.length} 省市 · ${totalClinics} 家医院全项可约`),
    h('h1', { className: 'cat-display-title' }, meta.headline),
    h('p', { className: 'cat-header-tagline' }, '医院能做的任何项目，这里全都能约——实付比美团、新氧团购价再低 10%+，条件合适还能帮您申请更低案例价。')
  );

  const perksSection = h(
    'section',
    { className: 'partner-perks-wrap' },
    h(
      'div',
      { className: 'partner-perks-grid' },
      [
        { title: '医院能做的，这里全能约', desc: '整形手术、皮肤光电、口腔、植发、眼科等院内全项目覆盖，到院享受同款医师与正品耗材。' },
        { title: '比外面团购价再低 10%+', desc: '所有需付费项目，均在美团、新氧团购价基础上至少再省 10%，核验后 30 天内退还差价。' },
        { title: '还能帮您申请更低案例价', desc: '条件适合医院案例标准时，顾问直接对接院方，帮您争取低于常规价的专属案例名额。' }
      ].map((pk) =>
        h(
          'article',
          { className: 'partner-perk-card' },
          h('h2', { className: 'partner-perk-title' }, pk.title),
          h('p', { className: 'partner-perk-desc' }, pk.desc)
        )
      )
    )
  );

  const directoryRoot = h('section', { className: 'ject-directory-section' });
  const filterMount = h('div', { className: 'ject-filter-toolbar' });
  const listMount = h('div', {
    className: 'ject-groups-stack',
    onPointermove: (ev) => {
      const card = ev.target.closest?.('.partner-clinic-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${ev.clientX - rect.left}px`);
      card.style.setProperty('--my', `${ev.clientY - rect.top}px`);
    }
  });
  const countBadge = h('span', { className: 'shop-count-label' });

  const searchInput = h('input', {
    type: 'search',
    value: partnerQuery,
    placeholder: `在 ${regions.length} 省市 ${totalClinics} 家合作院所中搜索城市或医院名称…`,
    onInput: (ev) => {
      partnerQuery = ev.target.value;
      renderPartnerGroups();
    }
  });

  function renderPartnerFilters() {
    mount(
      filterMount,
      h(
        'div',
        { className: 'ject-sub-pills' },
        [{ city: 'ALL', count: totalClinics }, ...regions].map((reg) =>
          h(
            'button',
            {
              type: 'button',
              className: `shop-subcat-pill ${state.partnerCity === reg.city ? 'active' : ''}`,
              onClick: () => {
                state.partnerCity = reg.city;
                renderPartnerFilters();
                renderPartnerGroups();
              }
            },
            reg.city === 'ALL' ? `全部省市 (${reg.count})` : `${reg.city} (${reg.count})`
          )
        )
      ),
      h(
        'div',
        { className: 'shop-search-row', style: { marginTop: '12px' } },
        h(
          'div',
          { className: 'shop-inline-search' },
          svgEl('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: '#86868b', 'stroke-width': 2 }, [
            svgEl('circle', { cx: 11, cy: 11, r: 7 }),
            svgEl('path', { d: 'm20 20-3.5-3.5' })
          ]),
          searchInput
        ),
        countBadge
      )
    );
  }

  function renderPartnerGroups() {
    const q = (partnerQuery || '').trim().toLowerCase();
    const targetRegions = state.partnerCity === 'ALL' ? regions : regions.filter((r) => r.city === state.partnerCity);
    let shown = 0;

    const groupNodes = targetRegions
      .map((reg) => {
        const hits = reg.clinics.filter((cl) => !q || `${reg.city} ${reg.region} ${cl.name}`.toLowerCase().includes(q));
        if (!hits.length) return null;
        shown += hits.length;
        return h(
          'div',
          { className: 'ject-cat-group', dataset: { dockKey: reg.city } },
          h(
            'div',
            { className: 'ject-group-header' },
            h(
              'div',
              null,
              h('h2', { className: 'ject-group-title' }, `${reg.city}`),
              h('p', { className: 'ject-group-sub' }, `${reg.region} · 比美团、新氧团购价再低 10%+ · 30 天退差`)
            ),
            h('span', { className: 'ject-group-count' }, `${hits.length} 家院所`)
          ),
          h(
            'div',
            { className: 'partner-city-grid' },
            hits.map((cl, ci) =>
              h(
                'button',
                {
                  type: 'button',
                  className: `partner-clinic-card ${cl.featured ? 'is-featured' : ''}`,
                  style: { '--ci': String(ci) },
                  onClick: () => openPartnerModal(reg.city, cl.name)
                },
                h(
                  'div',
                  { className: 'partner-clinic-top' },
                  h('span', { className: 'partner-clinic-city' }, cl.featured ? `${reg.city} · 重点旗舰` : reg.city),
                  h('span', { className: 'partner-clinic-dot' })
                ),
                h('strong', { className: 'partner-clinic-name' }, cl.name),
                h('span', { className: 'partner-clinic-perk' }, `${cl.scaleLabel ? `${cl.scaleLabel} · ` : ''}查看地址与详情 ›`)
              )
            )
          )
        );
      })
      .filter(Boolean);

    countBadge.textContent = `当前显示 ${shown} / ${totalClinics} 家认证直连院所`;
    if (!groupNodes.length) {
      mount(listMount, h('div', { style: { textAlign: 'center', padding: '48px 16px', color: '#706f6a' } }, '未检索到匹配医院，请尝试输入城市名或连锁品牌简称。'));
      return;
    }
    mount(listMount, groupNodes);
  }

  renderPartnerFilters();
  renderPartnerGroups();
  mount(directoryRoot, filterMount, listMount);
  mount(root, headerWrap, perksSection, directoryRoot);

  renderFocalDock(
    'category',
    PARTNER_DOCK_REGIONS,
    (idx) => {
      const target = PARTNER_DOCK_REGIONS[idx];
      if (!target) return;
      if (state.partnerCity !== 'ALL' || partnerQuery.trim()) {
        state.partnerCity = 'ALL';
        partnerQuery = '';
        searchInput.value = '';
        renderPartnerFilters();
        renderPartnerGroups();
      }
      const el = [...listMount.querySelectorAll('.ject-cat-group')].find((g) => target.cities.includes(g.dataset.dockKey));
      scrollToDockElement(el);
    },
    () => {
      if ((window.scrollY || 0) <= 80) return 0;
      const groups = [...listMount.querySelectorAll('.ject-cat-group')];
      if (!groups.length) return 0;
      let curEl = groups[0];
      for (const g of groups) {
        const r = g.getBoundingClientRect();
        if (r.height === 0 && r.top === 0) continue;
        if (r.top <= 160) curEl = g;
      }
      const city = curEl.dataset.dockKey || '';
      const found = PARTNER_DOCK_REGIONS.findIndex((r) => r.cities.includes(city));
      return found >= 0 ? found : 0;
    }
  );
}

// ==================== 4. VIEW 2: 分馆全量画廊大展页 (#category/<key>) ====================
// 融合 Ever/Body 无重边框网格 + JECT 极简 1px 解剖分组线 + Apple 展示级排版（全量无截断）
function renderCategoryView(catKey) {
  const root = document.getElementById('viewCategory');
  if (!root) return;
  const meta = getCategoryMeta(catKey);
  if (meta.key === 'partners') {
    renderPartnersCategoryView(root, meta);
    return;
  }
  const items = getItemsByCategory(meta.key);
  const subcats = [...new Set(items.map((x) => x.subcat))];
  let activeSubFilter = 'ALL';
  let catSearchQuery = '';

  const headerWrap = h(
    'div',
    { className: 'cat-header-wrap' },
    h('div', { className: 'cat-eyebrow' }, meta.badge),
    h('h1', { className: 'cat-display-title' }, meta.headline),
    h('p', { className: 'cat-header-tagline' }, meta.tagline)
  );

  // 顶部精简解剖部位快捷索引胶囊
  const directoryRoot = h('section', { className: 'ject-directory-section', id: 'catDirectoryRoot' });
  const filterBarMount = h('div', { className: 'ject-filter-toolbar' });
  const groupsMount = h('div', {
    className: 'ject-groups-stack',
    onPointermove: (ev) => {
      const card = ev.target.closest?.('.ject-proc-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${ev.clientX - r.left}px`);
      card.style.setProperty('--my', `${ev.clientY - r.top}px`);
    }
  });
  const countBadge = h('span', { className: 'shop-count-label' });

  const searchInput = h('input', {
    type: 'search',
    placeholder: `在 ${meta.shortLabel} 中按名称或部位筛选…`,
    onInput: (ev) => {
      catSearchQuery = ev.target.value;
      renderCatGroups();
    }
  });

  function renderCatFilterBar() {
    mount(
      filterBarMount,
      h(
        'div',
        { className: 'ject-sub-pills' },
        ['ALL', ...subcats].map((sub) => {
          const cnt = sub === 'ALL' ? items.length : items.filter((x) => x.subcat === sub).length;
          return h(
            'button',
            {
              type: 'button',
              className: `shop-subcat-pill ${activeSubFilter === sub ? 'active' : ''}`,
              onClick: () => {
                activeSubFilter = sub;
                renderCatFilterBar();
                renderCatGroups();
              }
            },
            sub === 'ALL' ? `全部 (${cnt})` : `${sub} (${cnt})`
          );
        })
      ),
      h(
        'div',
        { className: 'shop-search-row', style: { marginTop: '12px' } },
        h(
          'div',
          { className: 'shop-inline-search' },
          svgEl('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: '#86868b', 'stroke-width': 2 }, [
            svgEl('circle', { cx: 11, cy: 11, r: 7 }),
            svgEl('path', { d: 'm20 20-3.5-3.5' })
          ]),
          searchInput
        ),
        countBadge
      )
    );
  }

  function renderCatGroups() {
    const q = (catSearchQuery || '').trim().toLowerCase();
    const targetSubcats = activeSubFilter === 'ALL' ? subcats : [activeSubFilter];
    let shownCount = 0;

    const groupNodes = targetSubcats
      .map((sub, gIdx) => {
        const subItems = items.filter((it) => {
          if (it.subcat !== sub) return false;
          if (q && !matchesQueryWithSynonyms(`${it.name} ${it.zone || ''} ${it.mechanism || ''} ${it.tagline || ''}`, q)) return false;
          return true;
        });
        if (!subItems.length) return null;
        shownCount += subItems.length;
        const chapterNum = String(gIdx + 1).padStart(2, '0');

        return h(
          'div',
          { className: 'ject-cat-group', dataset: { dockKey: sub } },
          h(
            'div',
            { className: 'ject-group-header' },
            h(
              'div',
              { className: 'ject-group-title-block' },
              h('span', { className: 'ject-group-kicker' }, `${chapterNum} · ${meta.shortLabel}`),
              h(
                'div',
                { className: 'ject-group-heading-row' },
                h('h2', { className: 'ject-group-title' }, sub),
                h('span', { className: 'ject-group-count-inline' }, `${subItems.length} 项`)
              )
            )
          ),
          h(
            'div',
            { className: 'ject-gallery-grid' },
            subItems.map((it, cardIdx) =>
              h(
                'article',
                { className: 'ject-proc-card', onClick: () => navigateBuy(it.id) },
                h(
                  'div',
                  { className: 'ject-proc-visual' },
                  createManagedImg(it.imageUrl, it.name, cardIdx < 6)
                ),
                h(
                  'div',
                  { className: 'ject-proc-meta' },
                  h('span', { className: `ject-proc-tag ${meta.key === 'bone' ? 'is-bone' : ''}` }, meta.key === 'bone' ? '5 折礼遇' : (it.zone || it.subcat)),
                  meta.key === 'surgery' && it.allInclusive
                    ? h('span', { className: 'cat-anes-badge is-allin' }, '含体检全包')
                    : (meta.key === 'surgery' && it.anesthesia && it.anesthesia !== 'none'
                        ? h(
                            'span',
                            { className: `cat-anes-badge ${it.anesthesia === 'general' ? 'is-general' : 'is-local'}` },
                            it.anesthesia === 'general' ? '全麻 ¥1,980' : '局麻 ¥380'
                          )
                        : null),
                  h('span', { className: 'ject-proc-unit' }, it.unit || '次')
                ),
                h('h3', { className: 'ject-proc-title' }, it.name),
                h('p', { className: 'ject-proc-desc' }, it.mechanism || it.tagline || meta.subtitle),
                h(
                  'div',
                  { className: 'ject-proc-foot' },
                  h(
                    'div',
                    { className: 'ject-proc-price' },
                    formatItemBadgePrice(it),
                    meta.key === 'bone' && it.origPrice ? h('del', null, formatPrice(it.origPrice)) : null
                  ),
                  h(
                    'div',
                    { className: 'ject-proc-btns' },
                    h('button', {
                      type: 'button',
                      className: 'apple-pill-solid sm',
                      onClick: (ev) => { ev.stopPropagation(); navigateBuy(it.id); }
                    }, meta.key === 'bone' ? '选院长' : '选购')
                  )
                )
              )
            )
          )
        );
      })
      .filter(Boolean);

    countBadge.textContent = shownCount === items.length ? `共 ${items.length} 项` : `匹配 ${shownCount} / ${items.length} 项`;
    if (!groupNodes.length) {
      mount(groupsMount, h('div', { style: { textAlign: 'center', padding: '56px 16px', color: '#706f6a' } }, '未找到匹配的细分项目，请尝试清除关键词或切换全部品类。'));
      return;
    }
    mount(groupsMount, groupNodes);
  }

  function renderCatDirectory() {
    renderCatFilterBar();
    renderCatGroups();
  }
  renderCatDirectory();
  mount(directoryRoot, filterBarMount, groupsMount);

  const cleanBottomSteps = h(
    'section',
    { className: 'cat-clean-steps-wrap' },
    h(
      'div',
      { className: 'cat-clean-steps' },
      h(
        'div',
        { className: 'cat-clean-flow' },
        h('div', { className: 'aura-flow-step' }, h('span', { className: 'aura-step-dot' }, '1'), h('span', null, '选好项目与规格')),
        h('span', { className: 'aura-flow-arrow' }, '→'),
        h('div', { className: 'aura-flow-step' }, h('span', { className: 'aura-step-dot' }, '2'), h('span', null, `扫码锁价并加微信 ${WECHAT_ID} 定档`)),
        h('span', { className: 'aura-flow-arrow' }, '→'),
        h('div', { className: 'aura-flow-step' }, h('span', { className: 'aura-step-dot' }, '3'), h('span', null, meta.key === 'visiting' ? '医师携药上门当面扫码验真' : '上海院区核验正品施术'))
      ),
      h('button', { type: 'button', className: 'apple-pill-solid sm', onClick: openSupportModal }, '联系顾问')
    )
  );

  mount(root, headerWrap, directoryRoot, cleanBottomSteps);

  const labelMap = DOCK_SHORT_LABELS[meta.key] || {};
  const catDockItems = subcats.map((sub) => ({ key: sub, text: labelMap[sub] || sub }));
  renderFocalDock(
    'category',
    catDockItems,
    (idx) => {
      const target = catDockItems[idx];
      if (!target) return;
      if (activeSubFilter !== 'ALL' || catSearchQuery.trim()) {
        activeSubFilter = 'ALL';
        catSearchQuery = '';
        searchInput.value = '';
        renderCatDirectory();
      }
      const el = [...groupsMount.querySelectorAll('.ject-cat-group')].find((g) => g.dataset.dockKey === target.key);
      scrollToDockElement(el);
    },
    () => {
      if ((window.scrollY || 0) <= 80) return 0;
      const groups = [...groupsMount.querySelectorAll('.ject-cat-group')];
      if (!groups.length) return 0;
      let curEl = groups[0];
      for (const g of groups) {
        const r = g.getBoundingClientRect();
        if (r.height === 0 && r.top === 0) continue;
        if (r.top <= 160) curEl = g;
      }
      const key = curEl.dataset.dockKey || '';
      const found = catDockItems.findIndex((d) => d.key === key);
      return found >= 0 ? found : 0;
    }
  );

  if (runtime.pendingCategorySubcat) {
    const targetSub = runtime.pendingCategorySubcat;
    runtime.pendingCategorySubcat = '';
    requestAnimationFrame(() => {
      const targetEl = [...groupsMount.querySelectorAll('.ject-cat-group')].find((g) => g.dataset.dockKey === targetSub);
      if (targetEl) scrollToDockElement(targetEl);
    });
  }
}

// ==================== 5. VIEW 3: 单品深研页 (#product/<id>) ====================
// 1:1 复刻 AURA 的 192vh Chromatic 扇形→台阶动画 + 3环建筑结构 + 新增 UI 4.0 微机械 2x2 精密仪表面板
function renderProductView(itemId) {
  const root = document.getElementById('viewProduct');
  if (!root) return;
  const item = findItemById(itemId);
  const meta = getCategoryMeta(item.category);
  const theme = CATEGORY_THEME[item.category] || CATEGORY_THEME.dermatology;
  root.style.setProperty('--prod-accent', theme.accent);
  root.classList.toggle('detail-dark', state.productDarkMode);

  const siblings = getItemsByCategory(item.category);
  const deckItems = [item];
  for (const s of siblings) {
    if (deckItems.length >= 6) break;
    if (s.id !== item.id) deckItems.push(s);
  }
  while (deckItems.length < 6) deckItems.push(item);

  const cardBgGradients = [
    'linear-gradient(148deg, #1d1d1f 0%, #2c2c2e 100%)',
    '#ffffff',
    'linear-gradient(148deg, #0071e3 0%, #0a4b8f 100%)',
    '#ffffff',
    'linear-gradient(148deg, #2b2d30 0%, #141416 100%)',
    '#ffffff'
  ];

  // Topbar
  const ribbon = h(
    'div',
    { className: 'prod-detail-ribbon' },
    `${meta.label} · ${item.subcat} · 标价 ${formatItemBadgePrice(item)}`,
    h('button', { type: 'button', onClick: () => navigateBuy(item.id) }, '直接进入方案配置 ›')
  );

  const fanCards = deckItems.map((it, i) => {
    const isLight = cardBgGradients[i] === '#ffffff';
    return h(
      'div',
      {
        className: `chrom-fan-card ${isLight ? 'light-card' : ''}`,
        style: isLight ? {} : { background: cardBgGradients[i] },
        onClick: () => {
          if (it.id !== item.id) navigateProduct(it.id);
        }
      },
      h(
        'div',
        { className: 'chrom-card-head' },
        h('span', null, `0${i + 1}`),
        h('span', { className: 'chrom-card-pill' }, it.subcat)
      ),
      h(
        'div',
        { className: 'chrom-card-art' },
        h('div', { className: 'chrom-card-photo-wrap' }, h('img', { src: it.imageUrl, alt: it.name, decoding: 'async' })),
        h('div', { className: 'chrom-card-art-sub' }, it.name.length > 14 ? `${it.name.slice(0, 14)}…` : it.name)
      ),
      h(
        'div',
        { className: 'chrom-card-foot' },
        h('span', null, formatItemBadgePrice(it)),
        h('span', null, '查看 ›')
      )
    );
  });

  const headEl = h(
    'div',
    { className: 'chrom-hero-head' },
    h(
      'div',
      null,
      h('div', { className: 'chrom-hero-eyebrow' }, h('i'), `${meta.shortLabel} · ${item.subcat}`),
      h('h1', { className: 'chrom-hero-h1' }, item.name, h('span', null, formatItemBadgePrice(item)))
    ),
    h(
      'div',
      { className: 'chrom-hero-aside' },
      h('div', { className: 'chrom-palette-dots' }, theme.pills.map((col) => h('span', { style: { background: col } }))),
      h('strong', null, item.tagline || meta.subtitle),
      h('small', null, theme.enTitle)
    )
  );

  const leftPanel = h(
    'div',
    { className: 'chrom-stair-left' },
    h(
      'div',
      { className: 'chrom-stair-copy' },
      h('div', { className: 'chrom-stair-eyebrow' }, `${meta.label} · ${item.subcat}`),
      h('h2', { className: 'chrom-stair-title' }, item.name, h('br'), h('em', null, formatItemBadgePrice(item))),
      h('p', { className: 'chrom-stair-body' }, `${meta.note} 本页提供三维临床参数调校与透明价格配置。`)
    ),
    h(
      'div',
      { className: 'chrom-stair-actions' },
      h('button', { type: 'button', className: 'chrom-btn-primary', onClick: () => navigateBuy(item.id) }, item.category === 'bone' ? '选择韩国院长并配置 ›' : '进入方案配置 ›'),
      h('button', { type: 'button', className: 'chrom-btn-secondary', onClick: () => navigateShop(item.category) }, `查看全部 ${meta.count} 项`)
    ),
    h(
      'div',
      { className: 'chrom-stair-stats' },
      h('div', null, h('div', { className: 'chrom-stat-val' }, formatItemBadgePrice(item)), h('div', { className: 'chrom-stat-lbl' }, item.category === 'bone' ? '5 折专享价' : '全项公开价')),
      h('div', null, h('div', { className: 'chrom-stat-val' }, item.unit || '次'), h('div', { className: 'chrom-stat-lbl' }, '计价单位')),
      h('div', null, h('div', { className: 'chrom-stat-val' }, `${meta.count} 项`), h('div', { className: 'chrom-stat-lbl' }, `${meta.shortLabel}总目录`))
    )
  );

  const activeCaptionEl = h(
    'div',
    { className: 'chrom-active-caption' },
    h('strong', { id: 'chromActiveTitle' }, deckItems[0].name),
    h('span', { id: 'chromActiveSub' }, formatItemBadgePrice(deckItems[0]))
  );

  const stairControls = h(
    'div',
    { className: 'chrom-stair-controls' },
    h('button', { type: 'button', className: 'chrom-step-btn', 'aria-label': '切换上一张卡片', onClick: () => stepDeck(-1) }, '⌃'),
    h('button', { type: 'button', className: 'chrom-step-btn', 'aria-label': '切换下一张卡片', onClick: () => stepDeck(1) }, '⌄')
  );

  const heroFoot = h(
    'div',
    { className: 'chrom-hero-foot' },
    h('p', { className: 'chrom-hero-subcopy' }, '向下滚动即可触发 6 张真实医疗方案卡片从扇形展开为斜向展示台阶；下方集成「UI 4.0 瑞士微机械精密仪表面板」。'),
    h(
      'div',
      { className: 'chrom-cta-row' },
      h('button', { type: 'button', className: 'chrom-btn-primary', onClick: () => navigateBuy(item.id) }, '配置并预约此项目 ›'),
      h('button', { type: 'button', className: 'chrom-btn-secondary', onClick: () => navigateCategory(item.category) }, `返回 ${meta.shortLabel} 展馆`)
    )
  );

  const themeBtn = h(
    'button',
    {
      type: 'button',
      className: 'chrom-theme-toggle',
      onClick: () => {
        state.productDarkMode = !state.productDarkMode;
        root.classList.toggle('detail-dark', state.productDarkMode);
        updateNavbarActiveState();
        themeBtn.lastChild.textContent = state.productDarkMode ? '暗夜模式' : '浅色画廊';
      }
    },
    h('span', { className: 'chrom-mode-dot' }),
    h('span', null, state.productDarkMode ? '暗夜模式' : '浅色画廊')
  );

  const stageTopbar = h(
    'div',
    { className: 'chrom-stage-topbar' },
    h(
      'div',
      { className: 'chrom-breadcrumb' },
      h('button', { type: 'button', className: 'chrom-back-link', onClick: () => navigateShop(item.category) }, `‹ ${meta.shortLabel}`),
      h('span', null, `/ ${item.name}`)
    ),
    h('div', { className: 'chrom-topbar-right' }, themeBtn)
  );

  const scrollTrack = h(
    'section',
    { className: 'chrom-scroll-track', id: 'chromScrollTrack' },
    h(
      'div',
      { className: 'chrom-sticky-stage' },
      stageTopbar,
      headEl,
      leftPanel,
      h('div', { className: 'chrom-cards-canvas' }, fanCards),
      stairControls,
      activeCaptionEl,
      heroFoot
    )
  );

  // Chromatic 扇形 -> 台阶平滑驱动函数
  const fanConfigs = [
    { x: -340, y: 38, r: -16, s: 0.92 },
    { x: -206, y: 12, r: -9, s: 0.96 },
    { x: -68, y: 0, r: -3, s: 1.0 },
    { x: 68, y: 0, r: 3, s: 1.0 },
    { x: 206, y: 12, r: 9, s: 0.96 },
    { x: 340, y: 38, r: 16, s: 0.92 }
  ];
  const stairConfigs = [
    { x: 112, y: -62, r: -2, s: 0.92 },
    { x: 162, y: -34, r: -1, s: 0.95 },
    { x: 214, y: -4, r: 0, s: 1.0 },
    { x: 268, y: 28, r: 1, s: 0.97 },
    { x: 320, y: 60, r: 2, s: 0.94 },
    { x: 372, y: 92, r: 3, s: 0.91 }
  ];

  function applyDeckTransforms(t) {
    const mobile = window.innerWidth <= 860;
    const xScale = mobile ? 0.56 : 1;
    const clamped = Math.max(0, Math.min(1, t));
    const headOpacity = Math.max(0, 1 - clamped * 2.4);
    headEl.style.opacity = headOpacity.toFixed(3);
    headEl.style.transform = `translate3d(0, ${(-clamped * 28).toFixed(1)}px, 0)`;
    heroFoot.style.opacity = Math.max(0, 1 - clamped * 2.6).toFixed(3);

    const stairVis = Math.max(0, Math.min(1, (clamped - 0.34) / 0.36));
    leftPanel.style.opacity = mobile ? '0' : stairVis.toFixed(3);
    leftPanel.classList.toggle('interactive', stairVis > 0.55 && !mobile);
    stairControls.classList.toggle('visible', clamped > 0.58);
    activeCaptionEl.classList.toggle('visible', clamped > 0.58);

    fanCards.forEach((card, i) => {
      const slot = (i + state.productPhaseOffset + 6) % 6;
      const f = fanConfigs[i];
      const st = stairConfigs[slot];
      const x = (f.x + (st.x - f.x) * clamped) * xScale;
      const y = f.y + (st.y - f.y) * clamped;
      const r = f.r + (st.r - f.r) * clamped;
      const s = f.s + (st.s - f.s) * clamped;
      card.style.zIndex = clamped > 0.5 ? String(10 - slot) : String(6 - Math.abs(i - 2));
      card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    });
  }

  function stepDeck(delta) {
    state.productPhaseOffset = (state.productPhaseOffset + delta + 6) % 6;
    const frontIdx = (6 - state.productPhaseOffset) % 6;
    const capT = document.getElementById('chromActiveTitle');
    const capS = document.getElementById('chromActiveSub');
    if (capT) capT.textContent = deckItems[frontIdx].name;
    if (capS) capS.textContent = formatItemBadgePrice(deckItems[frontIdx]);
    fanCards.forEach((c, idx) => {
      c.style.setProperty('--cycle-delay', `${idx * 24}ms`);
      c.classList.add('is-cycling');
    });
    updateMorphFromScroll();
  }

  function updateMorphFromScroll() {
    const rect = scrollTrack.getBoundingClientRect();
    const scrollable = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
    const t = Math.max(0, Math.min(1, -rect.top / scrollable));
    applyDeckTransforms(t);
  }
  runtime.chromaticMorphUpdater = updateMorphFromScroll;
  requestAnimationFrame(() => applyDeckTransforms(0));

  // ==================== 6C. 三环同心圆建筑架构 + Cohort 平滑曲线 ====================
  const stages = theme.stages;
  const ringDetails = [
    { label: stages[0], badge: 'PHASE 01 · 评估定位', title: '毫米级术前评估与层次定位', desc: '通过高清影像或皮肤检测锁定解剖层次，拒绝标准化模板操作，精准匹配预算与预期周期。', chips: ['面部三维评估', '层级深度测算', '透明耗材清单'] },
    { label: stages[1], badge: 'PHASE 02 · 施术过程', title: '执业团队核心施术与设备校验', desc: '全部针剂支持原厂扫码验证，外科及颌面项目在规范层流手术室实施，确保稳健安全。', chips: ['原厂正品校验', '精细微创入路', '术中实时监护'] },
    { label: stages[2], badge: 'PHASE 03 · 愈合维养', title: '分阶段追踪随访与稳态美学', desc: '术后建立一对一档案追踪水肿消退、胶原再生与咬合恢复节奏，长效稳态呈现自然高级感。', chips: ['术后愈合追踪', '消肿护理方案', '定期复诊微调'] }
  ];

  const archThumb = h('div', { className: 'apple-seg-thumb' });
  const segBtns = ringDetails.map((r, idx) =>
    h(
      'button',
      {
        type: 'button',
        className: `apple-seg-btn ${idx === 0 ? 'active' : ''}`,
        onClick: () => selectArchTab(idx)
      },
      r.label
    )
  );
  const centerTabEl = h('div', { className: 'apple-rings-center-tab' }, ringDetails[0].label);
  const centerBadgeEl = h('div', { className: 'apple-rings-center-badge' }, ringDetails[0].badge);
  const ringPulse = svgEl('circle', { className: 'apple-ring-pulse', cx: 150, cy: 150, r: 120 });
  const ringOrbits = [132, 98, 64].map((rad, idx) => {
    const c = svgEl('circle', { className: `apple-ring-orbit ${idx === 0 ? 'active' : ''}`, cx: 150, cy: 150, r: rad });
    c.addEventListener('click', () => selectArchTab(idx));
    return c;
  });
  const archSvg = svgEl('svg', { className: 'apple-arch-rings', viewBox: '0 0 300 300' }, [ringPulse, ...ringOrbits]);
  const noteChipsWrap = h('div', { className: 'apple-note-chips' });
  const copyWrap = h('div', { className: 'apple-sensory-copy-wrap' }, h('h3', { className: 'apple-sensory-copy-title' }), h('p', { className: 'apple-sensory-copy-text' }));

  // Cohort 交互式平滑恢复曲线
  const curvePoints = [
    { x: 30, y: 112, label: '即刻', val: '基础成型' },
    { x: 110, y: 82, label: '第 7 天', val: '轻盈消肿' },
    { x: 195, y: 52, label: '第 30 天', val: '贴合自然' },
    { x: 280, y: 28, label: '第 90 天', val: '稳态高峰' },
    { x: 365, y: 24, label: '第 180 天', val: '长效保持' }
  ];
  const curveReadout = h('span', { className: 'apple-curve-readout' }, '第 30 天 · 贴合自然');
  const curveSvg = svgEl('svg', { className: 'apple-curve-svg', viewBox: '0 0 400 148' }, [
    svgEl('path', {
      d: 'M 30 112 C 70 100, 82 90, 110 82 C 148 72, 162 60, 195 52 C 232 42, 250 32, 280 28 C 315 24, 340 24, 365 24',
      fill: 'none',
      stroke: 'var(--prod-accent, #0071e3)',
      'stroke-width': 2.8,
      'stroke-linecap': 'round'
    }),
    ...curvePoints.map((pt, i) => {
      const dot = svgEl('circle', {
        className: 'apple-curve-node',
        cx: pt.x,
        cy: pt.y,
        r: i === 2 ? 6 : 4,
        fill: i === 2 ? 'var(--prod-accent, #0071e3)' : 'var(--pd-card, #ffffff)',
        stroke: 'var(--prod-accent, #0071e3)',
        'stroke-width': 2
      });
      const lbl = svgEl('text', { className: `apple-curve-xlabel ${i === 2 ? 'active' : ''}`, x: pt.x, y: 138 });
      lbl.textContent = pt.label;
      const hit = svgEl('circle', { className: 'apple-curve-node-hit', cx: pt.x, cy: pt.y, r: 18 });
      hit.addEventListener('click', () => {
        curveReadout.textContent = `${pt.label} · ${pt.val}`;
        curveSvg.querySelectorAll('.apple-curve-node').forEach((n, ni) => {
          n.setAttribute('r', ni === i ? '6.5' : '4');
          n.setAttribute('fill', ni === i ? 'var(--prod-accent, #0071e3)' : 'var(--pd-card, #ffffff)');
        });
        curveSvg.querySelectorAll('.apple-curve-xlabel').forEach((l, li) => l.classList.toggle('active', li === i));
      });
      return svgEl('g', {}, [dot, lbl, hit]);
    })
  ]);

  function selectArchTab(idx) {
    state.productArchTab = idx;
    const d = ringDetails[idx];
    archThumb.style.transform = `translate3d(${idx * 100}%, 0, 0)`;
    segBtns.forEach((b, bi) => b.classList.toggle('active', bi === idx));
    ringOrbits.forEach((o, oi) => o.classList.toggle('active', oi === idx));
    ringPulse.classList.remove('pulsing');
    void ringPulse.offsetWidth;
    ringPulse.classList.add('pulsing');
    centerTabEl.textContent = d.label;
    centerBadgeEl.textContent = d.badge;
    mount(noteChipsWrap, d.chips.map((c, ci) => h('span', { className: 'apple-note-chip', style: { '--ci': String(ci) } }, h('i'), c)));
    copyWrap.querySelector('.apple-sensory-copy-title').textContent = d.title;
    copyWrap.querySelector('.apple-sensory-copy-text').textContent = d.desc;
  }
  selectArchTab(0);

  const archSection = h(
    'section',
    { className: 'prod-specs-dark-section' },
    h(
      'div',
      { className: 'prod-specs-dark-inner' },
      h('div', { className: 'prod-chromatic-eyebrow' }, 'CLINICAL ARCHITECTURE'),
      h('h2', { className: 'prod-highlights-h2' }, '三环临床层次与恢复时间曲线'),
      h(
        'div',
        { className: 'apple-arch-panel' },
        h(
          'div',
          { className: 'apple-sensory-top' },
          h('strong', { style: { fontSize: '15px' } }, `${item.name} · 临床方案拆解`),
          h('div', { className: 'apple-seg-control' }, archThumb, segBtns)
        ),
        h(
          'div',
          { className: 'apple-arch-stage' },
          h(
            'div',
            { className: 'apple-rings-col' },
            h('div', { className: 'apple-rings-svg-wrap' }, archSvg, h('div', { className: 'apple-rings-center-readout' }, centerTabEl, centerBadgeEl)),
            noteChipsWrap
          ),
          h(
            'div',
            { className: 'apple-arch-detail-col' },
            copyWrap,
            h(
              'div',
              { className: 'apple-curve-card' },
              h('div', { className: 'apple-curve-head' }, h('span', { className: 'apple-curve-title' }, '点击节点查看术后演变'), curveReadout),
              curveSvg
            )
          )
        )
      )
    )
  );

  // ==================== UI 4.0 · 瑞士/徕卡微机械 2×2 黑白交替精密实验盘 ====================
  // Tile 1 (Light): 光学焦距刻度尺 (Optical Focal-Length Ruler)
  const focalReadout = h('div', { className: 'mm-focal-readout', id: 'mmFocalReadout' }, '3.0', h('span', null, 'mm 精准层次'));
  const focalTicksWrap = h('div', { className: 'mm-focal-ticks' });
  const totalTicks = 41;
  const tickEls = [];
  for (let i = 0; i < totalTicks; i += 1) {
    const t = h('span', { className: 'mm-focal-tick' });
    tickEls.push(t);
    focalTicksWrap.appendChild(t);
  }
  let focalVal = 3.0; // range 1.0 .. 5.0
  function updateFocalRuler(nextVal) {
    focalVal = Math.max(1.0, Math.min(5.0, Number(nextVal.toFixed(1))));
    const norm = (focalVal - 1.0) / 4.0;
    const centerIdx = norm * (totalTicks - 1);
    focalReadout.firstChild.textContent = focalVal.toFixed(1);
    tickEls.forEach((el, idx) => {
      const dist = Math.abs(idx - centerIdx);
      const g = Math.exp(-(dist * dist) / 14);
      const ht = Math.round(12 + g * 38);
      el.style.height = `${ht}px`;
      el.style.backgroundColor = dist < 3.5 ? '#1c1c1a' : '#8e8d87';
      el.style.opacity = (0.32 + g * 0.68).toFixed(2);
    });
  }
  const focalTrack = h('div', { className: 'mm-focal-track', id: 'mmFocalTrack', title: '横向滑动调节层次深度' }, h('div', { className: 'mm-focal-needle' }), focalTicksWrap);
  let focalDragging = false;
  const setFocalFromEvent = (ev) => {
    const r = focalTrack.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width)));
    updateFocalRuler(1.0 + pct * 4.0);
  };
  focalTrack.addEventListener('pointerdown', (ev) => {
    focalDragging = true;
    try { focalTrack.setPointerCapture(ev.pointerId); } catch (_) {}
    setFocalFromEvent(ev);
  });
  focalTrack.addEventListener('pointermove', (ev) => { if (focalDragging) setFocalFromEvent(ev); });
  focalTrack.addEventListener('pointerup', () => { focalDragging = false; });
  updateFocalRuler(3.0);

  const focalTile = h(
    'article',
    { className: 'mm-bento-tile is-light' },
    h('div', { className: 'mm-tile-top' }, h('span', { className: 'mm-tile-label' }, '01 · 光学焦距刻度尺'), h('span', { className: 'mm-tile-label' }, '左右滑动调节')),
    h('div', null, focalReadout, focalTrack),
    h('p', { className: 'mm-tile-caption' }, '中线固定蓝色指示针，刻度按高斯函数随水平距离平滑伸展与羽化。')
  );

  // Tile 2 (Dark): 3D 卡片栈无限洗牌
  const stackData = [
    { tone: 'tone-light', tag: 'PROTOCOL 01', title: '3D-CT 与超声定位', desc: '拒绝盲视经验估算，每台手术与光电疗程精确落层。' },
    { tone: 'tone-dark', tag: 'PROTOCOL 02', title: '原厂扫码当面核验', desc: '针剂与高端探头均支持现场当面拆封与官方扫码验真。' },
    { tone: 'tone-slate', tag: 'PROTOCOL 03', title: '全项明码公开', desc: '所有费用透明公开，手术、耗材与麻检行前一次算清，到院零额外收费。' }
  ];
  let stackOrder = [0, 1, 2];
  const stackCards = stackData.map((d) =>
    h(
      'div',
      { className: `mm-stack-card ${d.tone}` },
      h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', fontWeight: '700', opacity: '0.68' } }, h('span', null, d.tag), h('span', { style: { width: '6px', height: '6px', borderRadius: '50%', background: '#8e8d87' } })),
      h('div', null, h('div', { style: { fontSize: '17px', fontWeight: '700', marginBottom: '4px' } }, d.title), h('div', { style: { fontSize: '12px', opacity: '0.8', lineHeight: '1.45' } }, d.desc))
    )
  );
  function layoutStack() {
    stackOrder.forEach((cardIdx, pos) => {
      const card = stackCards[cardIdx];
      card.classList.remove('pos-0', 'pos-1', 'pos-2', 'shuffling-out');
      card.classList.add(`pos-${pos}`);
    });
  }
  function triggerStackShuffle() {
    const frontCardIdx = stackOrder[0];
    const frontCard = stackCards[frontCardIdx];
    if (frontCard.classList.contains('shuffling-out')) return;
    frontCard.classList.add('shuffling-out');
    stackOrder = [stackOrder[1], stackOrder[2], stackOrder[0]];
    setTimeout(() => {
      frontCard.classList.remove('shuffling-out');
      layoutStack();
    }, 680);
  }
  layoutStack();
  const stackStage = h('div', { className: 'mm-stack-stage', id: 'mmCardStackStage', onClick: triggerStackShuffle }, stackCards);
  runtime.cardStackTimer = setInterval(triggerStackShuffle, 4800);

  const stackTile = h(
    'article',
    { className: 'mm-bento-tile is-dark' },
    h('div', { className: 'mm-tile-top' }, h('span', { className: 'mm-tile-label' }, '02 · 3D 卡片栈洗牌'), h('span', { className: 'mm-tile-label' }, '点击切卡')),
    stackStage,
    h('p', { className: 'mm-tile-caption' }, '三层 1.0 / 0.93 / 0.86 景深叠放，点击顶卡斜上弧线退回栈底。')
  );

  // Tile 3 (Light): 瑞士 270° 精密旋钮表盘 (60 条放射刻度)
  let dialAngle = 24.6; // 12.0° .. 36.0°
  const dialTicks = [];
  const dialSvg = svgEl('svg', { className: 'mm-dial-svg', viewBox: '0 0 200 200' });
  for (let i = 0; i < 60; i += 1) {
    const deg = -135 + (i / 59) * 270;
    const rad = (deg * Math.PI) / 180;
    const r1 = 76;
    const r2 = i % 5 === 0 ? 89 : 84;
    const line = svgEl('line', {
      x1: (100 + r1 * Math.sin(rad)).toFixed(2),
      y1: (100 - r1 * Math.cos(rad)).toFixed(2),
      x2: (100 + r2 * Math.sin(rad)).toFixed(2),
      y2: (100 - r2 * Math.cos(rad)).toFixed(2),
      stroke: '#c7c7cc',
      'stroke-width': i % 5 === 0 ? '2' : '1.4',
      'stroke-linecap': 'round'
    });
    dialTicks.push(line);
    dialSvg.appendChild(line);
  }
  const dialValEl = h('div', { className: 'mm-dial-value', id: 'mmDialReadout' }, '24.6°');
  const dialDotArm = h('div', { className: 'mm-dial-dot-arm' });
  const dialKnob = h('div', { className: 'mm-dial-knob' }, dialDotArm, dialValEl, h('span', { className: 'mm-dial-sub' }, '施术入路角度'));
  dialKnob.style.position = 'absolute';

  function updateRotaryDial(nextDegVal) {
    dialAngle = Math.max(12.0, Math.min(36.0, Number(nextDegVal.toFixed(1))));
    const norm = (dialAngle - 12.0) / 24.0;
    const activeCount = Math.round(norm * 59);
    const armDeg = -135 + norm * 270;
    dialValEl.textContent = `${dialAngle.toFixed(1)}°`;
    dialDotArm.style.transform = `rotate(${armDeg.toFixed(1)}deg)`;
    dialTicks.forEach((ln, idx) => {
      if (idx <= activeCount) {
        const nearHead = activeCount - idx <= 3;
        ln.setAttribute('stroke', nearHead ? '#1c1c1a' : '#4a4944');
      } else {
        ln.setAttribute('stroke', '#d1d0c9');
      }
    });
  }
  const dialWrap = h('div', { className: 'mm-dial-wrap', id: 'mmRotaryDialWrap', title: '点击或拖拽旋转瑞士表盘' }, dialSvg, dialKnob);
  let dialDragging = false;
  const setDialFromEvent = (ev) => {
    const r = dialWrap.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let deg = (Math.atan2(ev.clientX - cx, -(ev.clientY - cy)) * 180) / Math.PI;
    deg = Math.max(-135, Math.min(135, deg));
    const norm = (deg + 135) / 270;
    updateRotaryDial(12.0 + norm * 24.0);
  };
  dialWrap.addEventListener('pointerdown', (ev) => {
    dialDragging = true;
    try { dialWrap.setPointerCapture(ev.pointerId); } catch (_) {}
    setDialFromEvent(ev);
  });
  dialWrap.addEventListener('pointermove', (ev) => { if (dialDragging) setDialFromEvent(ev); });
  dialWrap.addEventListener('pointerup', () => { dialDragging = false; });
  updateRotaryDial(24.6);

  const dialTile = h(
    'article',
    { className: 'mm-bento-tile is-light' },
    h('div', { className: 'mm-tile-top' }, h('span', { className: 'mm-tile-label' }, '03 · 瑞士 270° 旋钮表盘'), h('span', { className: 'mm-tile-label' }, '点击表盘调校')),
    dialWrap,
    h('p', { className: 'mm-tile-caption' }, '60 根放射刻度沿 270° 弧形排布，扫过刻度与中心等宽数字同步联动。')
  );

  // Tile 4 (Dark): 可变字体字重光波（纯黑白高对比，零霓虹）
  const waveTile = h(
    'article',
    { className: 'mm-bento-tile is-dark' },
    h('div', { className: 'mm-tile-top' }, h('span', { className: 'mm-tile-label' }, '04 · 可变字体字重光波'), h('span', { className: 'mm-tile-label' }, 'WGHT 220 → 860')),
    h(
      'div',
      { className: 'mm-wave-stage' },
      createWeightWaveNode('PRECISION', 'mm-wave-hero-word'),
      h('span', { style: { fontSize: '12.5px', color: '#8e8e93', letterSpacing: '0.08em' } }, `${theme.enTitle} · ZERO NEON MONOCHROME`)
    ),
    h('p', { className: 'mm-tile-caption' }, '单字 span 实时响应高斯波函数，驱动 font-variation-settings wght 连续呼吸起伏。')
  );

  const instrumentSection = h(
    'section',
    { className: 'mm-instrument-section' },
    h(
      'div',
      { className: 'mm-instrument-inner' },
      h('div', { className: 'prod-chromatic-eyebrow' }, 'UI 4.0 MICRO-MECHANICS'),
      h('h2', { className: 'prod-highlights-h2' }, '瑞士工业级交互实验室'),
      h('div', { className: 'mm-instrument-bento' }, focalTile, stackTile, dialTile, waveTile)
    )
  );

  mount(root, ribbon, scrollTrack, archSection, instrumentSection);
}

// ==================== 6. VIEW 4: Apple Store 全馆在线商店 (#shop/<key>) ====================
function renderShopView() {
  const root = document.getElementById('viewShop');
  if (!root) return;
  const activeCat = state.shopCategory || 'ALL';
  const baseItems = getItemsByCategory(activeCat);
  const subcats = ['ALL', ...new Set(baseItems.map((x) => x.subcat))];
  if (!subcats.includes(state.shopSubcat)) state.shopSubcat = 'ALL';

  const catMeta = activeCat === 'ALL' ? null : getCategoryMeta(activeCat);

  const heroBanner = h(
    'div',
    { className: 'shop-hero-banner' },
    h(
      'div',
      { className: 'shop-hero-inner' },
      h(
        'h1',
        { className: 'shop-title-lockup' },
        catMeta ? catMeta.label : '全馆医疗美学目录',
        h('span', null, `${baseItems.length} 项透明定价`)
      ),
      h(
        'div',
        { className: 'shop-utility-links' },
        h('button', { type: 'button', onClick: openSupportModal }, `需要顾问协助搭配？联系微信 ${WECHAT_ID} ›`),
        catMeta ? h('button', { type: 'button', onClick: () => navigateCategory(catMeta.key) }, `进入 ${catMeta.shortLabel} 大展页 ›`) : null
      )
    ),
    h(
      'div',
      { className: 'shop-anchor-bar' },
      h(
        'div',
        { className: 'shop-cat-links' },
        h(
          'button',
          {
            type: 'button',
            className: `shop-cat-link ${activeCat === 'ALL' ? 'active' : ''}`,
            onClick: () => navigateShop('ALL')
          },
          `全部 (${CATALOG.items.length})`
        ),
        CATALOG.categories.map((c) =>
          h(
            'button',
            {
              type: 'button',
              className: `shop-cat-link ${activeCat === c.key ? 'active' : ''}`,
              onClick: () => (c.key === 'partners' ? navigateCategory('partners') : navigateShop(c.key))
            },
            `${c.shortLabel} (${c.count})`
          )
        )
      )
    )
  );

  // 水平白卡甄选货架 (apple-shelf-card)
  const shelfItems = activeCat === 'ALL'
    ? [
        findItemById('surg-1'),
        findItemById('dent-19'),
        findItemById('visit-1'),
        findItemById('derm-132'),
        findItemById('derm-106'),
        findItemById('bone-7')
      ]
    : baseItems.slice(0, 8);

  const shelfSection = h(
    'section',
    { className: 'shop-shelf-wrap' },
    h(
      'div',
      { className: 'shop-shelf-header' },
      h('h2', { className: 'shop-shelf-heading' }, catMeta ? `${catMeta.shortLabel}热选推荐` : '六大分馆旗舰热选', h('span', null, ' 点击即可直接配置方案'))
    ),
    h(
      'div',
      { className: 'shop-horizontal-shelf' },
      shelfItems.map((item) => {
        const cm = getCategoryMeta(item.category);
        return h(
          'article',
          { className: 'apple-shelf-card', onClick: () => navigateBuy(item.id) },
          h('div', { className: 'shelf-card-eyebrow' }, item.category === 'bone' ? '限时 5 折 · 韩国院长' : `${cm.shortLabel} · ${item.subcat}`),
          h('h3', { className: 'shelf-card-title' }, item.name),
          item.tagline ? h('p', { className: 'shop-card-char' }, item.tagline) : null,
          h(
            'div',
            { className: 'shelf-card-photo' },
            h('img', { src: item.imageUrl, alt: item.name, loading: 'lazy', decoding: 'async' })
          ),
          h(
            'div',
            { className: 'shelf-card-bottom' },
            h(
              'div',
              { className: 'shelf-card-price' },
              formatItemBadgePrice(item),
              item.category === 'bone' && item.origPrice ? h('span', null, formatPrice(item.origPrice)) : null
            ),
            h('button', { type: 'button', className: 'apple-pill-solid sm' }, '选购')
          )
        );
      })
    )
  );

  // 细分筛选条 & 实时检索框 + 网格容器（单一委托微光交互）
  const gridContainer = h('div', {
    className: 'apple-shop-grid',
    id: 'shopGridContainer',
    onPointermove: (ev) => {
      const card = ev.target.closest?.('.apple-shop-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${ev.clientX - r.left}px`);
      card.style.setProperty('--my', `${ev.clientY - r.top}px`);
    }
  });
  const countLabel = h('span', { className: 'shop-count-label' });
  const subcatRow = h('div', { className: 'shop-subcat-row' });

  const searchInput = h('input', {
    type: 'search',
    placeholder: '在当前目录中搜索项目名称或部位…',
    value: state.shopSearch,
    onInput: (ev) => {
      state.shopSearch = ev.target.value;
      renderGridItems();
    }
  });

  function renderSubcatPills() {
    mount(
      subcatRow,
      subcats.map((sub) =>
        h(
          'button',
          {
            type: 'button',
            className: `shop-subcat-pill ${state.shopSubcat === sub ? 'active' : ''}`,
            onClick: () => {
              state.shopSubcat = sub;
              renderSubcatPills();
              renderGridItems();
            }
          },
          sub === 'ALL' ? `全部细分 (${baseItems.length})` : sub
        )
      )
    );
  }

  const shopSection = h('section', { className: 'shop-all-section' }, gridContainer);
  const moreWrap = h('div', { className: 'shop-load-more-wrap' });
  shopSection.appendChild(moreWrap);

  function buildShopCard(item, idx) {
    const cm = getCategoryMeta(item.category);
    return h(
      'article',
      { className: 'apple-shop-card', onClick: () => navigateBuy(item.id) },
      h(
        'div',
        { className: 'shop-card-top' },
        h('span', { className: 'shop-card-eyebrow' }, item.category === 'bone' ? '限时 5 折专享' : item.subcat),
        h('span', { className: 'shop-card-brand' }, cm.shortLabel)
      ),
      h('h3', { className: 'shop-card-title' }, item.name),
      item.tagline ? h('p', { className: 'shop-card-char' }, item.tagline) : null,
      h(
        'div',
        { className: 'shop-card-photo' },
        createManagedImg(item.imageUrl, item.name, idx < 6)
      ),
      h('div', { className: 'shop-card-specs-line' }, `${item.unit}${item.priceNote ? ` · ${item.priceNote}` : ''}`),
      h(
        'div',
        { className: 'shop-card-footer' },
        h(
          'div',
          null,
          h('span', { className: 'shop-card-price-main' }, formatItemBadgePrice(item)),
          item.category === 'bone' && item.origPrice ? h('span', { className: 'shop-card-price-retail' }, formatPrice(item.origPrice)) : null
        ),
        h('button', { type: 'button', className: 'apple-pill-solid sm' }, item.category === 'bone' ? '选院长' : '选购')
      )
    );
  }

  let shopFilteredList = [];
  let shopRenderedCount = 0;

  function updateLoadMoreControls() {
    if (runtime.shopMoreObserver) {
      runtime.shopMoreObserver.disconnect();
      runtime.shopMoreObserver = null;
    }
    const remaining = shopFilteredList.length - shopRenderedCount;
    countLabel.textContent = `已加载 ${shopRenderedCount} / ${shopFilteredList.length} 项（全馆共 ${CATALOG.items.length} 项）`;
    if (remaining <= 0) {
      mount(moreWrap);
      return;
    }
    const nextBatch = Math.min(SHOP_BATCH_SIZE, remaining);
    const loadBtn = h(
      'button',
      {
        type: 'button',
        className: 'shop-load-more-btn',
        onClick: appendNextBatch
      },
      `继续加载下 ${nextBatch} 项（剩余 ${remaining} 项）`
    );
    mount(moreWrap, loadBtn);
    if ('IntersectionObserver' in window) {
      runtime.shopMoreObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) appendNextBatch();
        },
        { rootMargin: '450px 0px' }
      );
      runtime.shopMoreObserver.observe(moreWrap);
    }
  }

  function appendNextBatch() {
    if (shopRenderedCount >= shopFilteredList.length) return;
    const nextSlice = shopFilteredList.slice(shopRenderedCount, shopRenderedCount + SHOP_BATCH_SIZE);
    const frag = document.createDocumentFragment();
    nextSlice.forEach((item, offset) => {
      frag.appendChild(buildShopCard(item, shopRenderedCount + offset));
    });
    gridContainer.appendChild(frag);
    shopRenderedCount += nextSlice.length;
    updateLoadMoreControls();
    observeManagedImages(document.getElementById('appleViewRoot'));
  }

  function renderGridItems() {
    const q = (state.shopSearch || '').trim().toLowerCase();
    shopFilteredList = baseItems.filter((it) => {
      if (state.shopSubcat !== 'ALL' && it.subcat !== state.shopSubcat) return false;
      if (q && !matchesQueryWithSynonyms(`${it.name} ${it.subcat} ${it.brandCn} ${it.tagline} ${it.zone || ''}`, q)) return false;
      return true;
    });
    shopRenderedCount = 0;

    if (!shopFilteredList.length) {
      countLabel.textContent = `当前显示 0 / ${baseItems.length} 项（全馆共 ${CATALOG.items.length} 项）`;
      mount(moreWrap);
      mount(
        gridContainer,
        h(
          'div',
          { style: { gridColumn: '1 / -1', textAlign: 'center', padding: '48px 16px', color: '#6e6e73' } },
          '没有找到符合条件的项目，请清空关键词或切换分馆筛选。'
        )
      );
      return;
    }

    const firstSlice = shopFilteredList.slice(0, SHOP_BATCH_SIZE);
    shopRenderedCount = firstSlice.length;
    mount(gridContainer, firstSlice.map((item, idx) => buildShopCard(item, idx)));
    updateLoadMoreControls();
    observeManagedImages(document.getElementById('appleViewRoot'));
  }

  renderSubcatPills();
  renderGridItems();

  const filterControls = h(
    'div',
    { className: 'shop-filter-controls' },
    subcatRow,
    h(
      'div',
      { className: 'shop-search-row' },
      h(
        'div',
        { className: 'shop-inline-search' },
        svgEl('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: '#86868b', 'stroke-width': 2 }, [
          svgEl('circle', { cx: 11, cy: 11, r: 7 }),
          svgEl('path', { d: 'm20 20-3.5-3.5' })
        ]),
        searchInput
      ),
      countLabel
    )
  );

  mount(root, heroBanner, shelfSection, filterControls, shopSection);
}

// ==================== 7. VIEW 5: Apple.com.cn 对话式配置购买页 (#buy/<id>) ====================
function appleQuestionHeading(topic, question, badgeNode = null) {
  return h(
    'div',
    { className: 'buy-apple-q-head' },
    h(
      'h2',
      { className: 'buy-apple-q' },
      h('strong', null, `${topic}：`),
      h('span', null, question)
    ),
    badgeNode
  );
}

function buildApplePlusIcon(isOpen) {
  return svgEl(
    'svg',
    { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' },
    isOpen
      ? [
          svgEl('circle', { cx: 12, cy: 12, r: 9 }),
          svgEl('line', { x1: 8, y1: 12, x2: 16, y2: 12 })
        ]
      : [
          svgEl('circle', { cx: 12, cy: 12, r: 9 }),
          svgEl('line', { x1: 12, y1: 8, x2: 12, y2: 16 }),
          svgEl('line', { x1: 8, y1: 12, x2: 16, y2: 12 })
        ]
  );
}

function createAppleCallout(titleText, bodyNode, defaultOpen = false) {
  let open = Boolean(defaultOpen);
  const iconWrap = h('span', { className: 'buy-callout-plus', 'aria-hidden': 'true' }, buildApplePlusIcon(open));
  const bodyEl = h('div', { className: 'buy-apple-callout-body', style: { display: open ? 'block' : 'none' } }, bodyNode);
  const btn = h(
    'button',
    {
      type: 'button',
      className: 'buy-apple-callout-trigger',
      'aria-expanded': open ? 'true' : 'false',
      onClick: () => {
        open = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        bodyEl.style.display = open ? 'block' : 'none';
        iconWrap.replaceChildren(buildApplePlusIcon(open));
      }
    },
    h('span', { className: 'buy-callout-title' }, titleText),
    iconWrap
  );
  return h('div', { className: 'buy-apple-callout' }, btn, bodyEl);
}

function renderBuyView(itemId) {
  const root = document.getElementById('viewBuy');
  if (!root) return;
  const item = findItemById(itemId);
  const meta = getCategoryMeta(item.category);
  const cfg = state.buyConfig;
  if (item.category === 'surgery') {
    if (item.anesthesia === 'none') cfg.anesthesia = 'none';
    else if (!cfg.anesthesia || cfg.anesthesia === 'none') cfg.anesthesia = item.anesthesia || 'local';
  } else {
    cfg.anesthesia = 'none';
  }
  if (!cfg.consumables || typeof cfg.consumables !== 'object') cfg.consumables = {};
  const director = findDirectorById(cfg.directorId);
  const initBd = computeExtrasBreakdown(item, cfg);
  const total = initBd.grandTotal;
  const totalOrig = initBd.origPrice ? Number((initBd.origPrice * cfg.quantity).toFixed(2)) : null;
  const allowQty = isQuantitySelectableItem(item);

  const formatStickyLine = (amt) => {
    if (amt <= 0) return '¥0 · 到院体验礼遇';
    if (amt > 2000) return `总计 ${formatPrice(amt)} · 可先付定金 ¥2,000`;
    return `${formatPrice(amt)} · 一口价全含`;
  };

  // 苹果商店同款吸顶头栏：项目名称 + 实时价格 + 服务保障微行
  const stickyPriceEl = h('div', { className: 'buy-sticky-price', id: 'buyStickyPrice' }, formatStickyLine(total));
  const checkIcon = () =>
    svgEl('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [
      svgEl('polyline', { points: '20 6 9 17 4 12' })
    ]);
  const thirdPerkText = item.category === 'bone'
    ? '韩国院长全系 5 折'
    : item.category === 'visiting'
      ? '全国主要城市执业医师上门'
      : item.category === 'surgery' && item.anesthesia !== 'none'
        ? '同台多选麻醉仅收一次'
        : '24h 未施术全额原路退';

  const summaryBoxElId = 'buySummaryBox';
  const stickyBar = h(
    'div',
    { className: 'buy-sticky-bar', id: 'buyStickyBar' },
    h(
      'div',
      { className: 'buy-sticky-top' },
      h(
        'div',
        { className: 'buy-sticky-info' },
        h('div', { className: 'buy-sticky-title-row' }, h('h1', { className: 'buy-sticky-title' }, item.name)),
        stickyPriceEl
      ),
      h(
        'div',
        { className: 'buy-sticky-actions' },
        h('button', { type: 'button', className: 'buy-sticky-back', onClick: () => navigateCategory(item.category) }, `‹ ${meta.shortLabel}`),
        h('button', {
          type: 'button',
          className: 'buy-sticky-jump',
          onClick: () => document.getElementById(summaryBoxElId)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, '去确认 ▾')
      )
    ),
    h(
      'div',
      { className: 'buy-sticky-perks' },
      h('span', { className: 'buy-sticky-perk' }, checkIcon(), h('span', null, '到院零额外收费')),
      h('span', { className: 'buy-sticky-perk' }, checkIcon(), h('span', null, '当面扫码验真')),
      h('span', { className: 'buy-sticky-perk' }, checkIcon(), h('span', null, thirdPerkText))
    )
  );

  // 左侧粘性视觉画框 + 外置圆点 + 苹果灰可折叠详细信息卡片
  const isSlideSpec = cfg.slideIndex === 1;
  const specCallout = createAppleCallout(
    `了解「${shortFlyoutTitle(item.name)}」作用部位、恢复周期与合作院区`,
    h(
      'div',
      { className: 'buy-callout-details' },
      h('div', { className: 'buy-callout-kv' }, h('span', null, '作用靶区'), h('strong', null, item.zone || item.subcat)),
      h('div', { className: 'buy-callout-kv' }, h('span', null, '参考恢复周期'), h('strong', null, item.recovery || '面诊评估后定案')),
      h('div', { className: 'buy-callout-kv' }, h('span', null, '费用说明'), h('strong', null, meta.note)),
      h(
        'button',
        {
          type: 'button',
          className: 'buy-callout-link-btn',
          onClick: () => (item.category === 'visiting' ? openVisitingDoctorsModal() : openCategoryHospitalsModal(item.category))
        },
        item.category === 'visiting' ? '查看全国合作上门医师履历与覆盖城市 ›' : `查看支持「${meta.shortLabel}」的合作院区与专家名单 ›`
      )
    ),
    false
  );

  const galleryFrame = h(
    'div',
    { className: 'buy-gallery-sticky' },
    h(
      'div',
      { className: 'buy-gallery-frame' },
      h('div', { className: 'buy-gallery-spec-pill' }, `${meta.shortLabel} · ${item.subcat}`),
      isSlideSpec
        ? h(
            'div',
            { className: 'buy-gallery-spec-slide' },
            h('div', { className: 'buy-gallery-spec-card' }, h('div', { className: 'buy-gallery-spec-label' }, '作用部位与施术原理'), h('div', { className: 'buy-gallery-spec-val' }, `${item.zone || item.subcat} — ${item.mechanism || item.tagline}`)),
            h('div', { className: 'buy-gallery-spec-card' }, h('div', { className: 'buy-gallery-spec-label' }, '费用公开与到院零额外收费承诺'), h('div', { className: 'buy-gallery-spec-val' }, meta.note)),
            h('div', { className: 'buy-gallery-spec-card' }, h('div', { className: 'buy-gallery-spec-label' }, '专属顾问微信'), h('div', { className: 'buy-gallery-spec-val' }, `${WECHAT_ID} · 支持预约排期与当面验真`))
          )
        : h(
            'div',
            { className: 'buy-gallery-photo-stage' },
            h('img', { src: item.imageUrl, alt: item.name, className: 'buy-gallery-img', id: 'buyGalleryImg' })
          ),
      h(
        'button',
        {
          type: 'button',
          className: 'buy-gallery-arrow prev',
          'aria-label': '上一张',
          onClick: () => {
            cfg.slideIndex = cfg.slideIndex === 0 ? 1 : 0;
            renderBuyView(item.id);
          }
        },
        '‹'
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'buy-gallery-arrow next',
          'aria-label': '下一张',
          onClick: () => {
            cfg.slideIndex = cfg.slideIndex === 0 ? 1 : 0;
            renderBuyView(item.id);
          }
        },
        '›'
      )
    ),
    h(
      'div',
      { className: 'buy-gallery-dots-outer' },
      h('button', { type: 'button', 'aria-label': '方案图谱', className: `buy-gallery-dot ${cfg.slideIndex === 0 ? 'active' : ''}`, onClick: () => { cfg.slideIndex = 0; renderBuyView(item.id); } }),
      h('button', { type: 'button', 'aria-label': '核心参数', className: `buy-gallery-dot ${cfg.slideIndex === 1 ? 'active' : ''}`, onClick: () => { cfg.slideIndex = 1; renderBuyView(item.id); } })
    ),
    specCallout
  );

  // 鼠标 3D 微倾斜画框交互
  const photoImg = galleryFrame.querySelector('#buyGalleryImg');
  const stageEl = galleryFrame.querySelector('.buy-gallery-photo-stage');
  if (photoImg && stageEl) {
    stageEl.addEventListener('pointermove', (ev) => {
      const r = stageEl.getBoundingClientRect();
      const nx = ((ev.clientX - r.left) / r.width - 0.5) * 2;
      const ny = ((ev.clientY - r.top) / r.height - 0.5) * 2;
      photoImg.style.transform = `perspective(860px) rotateY(${(nx * 6).toFixed(2)}deg) rotateX(${(-ny * 5).toFixed(2)}deg)`;
    });
    stageEl.addEventListener('pointerleave', () => {
      photoImg.style.transform = '';
    });
  }

  // 右侧摘要卡数值与翻页板状态
  const getDisplayedAmount = (totalAmt) => totalAmt;
  const getSummaryPayAmount = (totalAmt) => (totalAmt > 2000 && cfg.payMode === 'deposit' ? 2000 : totalAmt);
  let prevFormatted = formatPrice(getDisplayedAmount(total));
  const flapMount = h('div', { id: 'buySplitFlapPrice' }, buildSplitFlapCells(prevFormatted, prevFormatted));
  const origPriceEl = totalOrig ? h('span', { className: 'buy-flap-orig', id: 'buyOrigPriceText' }, `原价 ${formatPrice(totalOrig)}`) : h('span', { className: 'buy-flap-orig', id: 'buyOrigPriceText', style: { display: 'none' } });
  const summaryTotalEl = h('div', { className: 'buy-summary-total' }, formatPrice(getSummaryPayAmount(total)));
  const summaryHeadlineEl = h(
    'div',
    { className: 'buy-summary-headline' },
    total > 2000 && cfg.payMode === 'deposit' ? `本次定金 · 总价 ${formatPrice(total)}` : '本次实付'
  );
  const receiptBreakdownEl = h('div', { className: 'buy-receipt-breakdown', id: 'buyReceiptBreakdown' });

  function renderReceiptBreakdown(bd) {
    const hasExtras = item.category === 'surgery' && (bd.anesFee > 0 || bd.consumableLines.length > 0 || bd.comboItems.length > 1 || bd.extraHairFee > 0 || item.allInclusive);
    if (!hasExtras) {
      receiptBreakdownEl.replaceChildren();
      receiptBreakdownEl.style.display = 'none';
      return;
    }
    receiptBreakdownEl.style.display = 'flex';
    const rows = [];
    if (bd.comboItems.length > 1) {
      bd.comboItems.forEach((ci) => {
        rows.push(
          h(
            'div',
            { className: 'buy-receipt-row' },
            h('span', null, ci.comboShortName || ci.name),
            h('strong', null, formatPrice(ci.price))
          )
        );
      });
      if (bd.eyeComboSaved > 0) {
        rows.push(
          h(
            'div',
            { className: 'buy-receipt-row is-accent' },
            h('span', null, '组合多选 · 比单做立省'),
            h('strong', { style: { color: '#0071e3' } }, `-${formatPrice(bd.eyeComboSaved)}`)
          )
        );
      }
    } else {
      rows.push(
        h(
          'div',
          { className: 'buy-receipt-row' },
          h('span', null, `${item.name}${item.allInclusive ? '（已含体检）' : ''}${cfg.quantity > 1 && allowQty ? ` × ${cfg.quantity}` : ''}`),
          h('strong', null, formatPrice(bd.baseTotal))
        )
      );
    }
    if (bd.extraHairUnits > 0 && bd.extraHairFee > 0) {
      rows.push(
        h(
          'div',
          { className: 'buy-receipt-row' },
          h('span', null, `加选超出单位（${bd.extraHairUnits} 单位 × ¥${item.extraUnitRate}/单位）`),
          h('strong', null, `+${formatPrice(bd.extraHairFee)}`)
        )
      );
    }
    bd.consumableLines.forEach((c) => {
      rows.push(
        h(
          'div',
          { className: 'buy-receipt-row' },
          h('span', null, `${c.name}${c.qty > 1 ? ` × ${c.qty}${c.unit}` : ''}`),
          h('strong', null, `+${formatPrice(c.lineTotal)}`)
        )
      );
    });
    if (bd.anesFee > 0) {
      rows.push(
        h(
          'div',
          { className: 'buy-receipt-row' },
          h('span', null, bd.anesLabel),
          h('strong', null, `+${formatPrice(bd.anesFee)}`)
        )
      );
    }
    rows.push(
      h('div', { className: 'buy-receipt-divider' }),
      h(
        'div',
        { className: 'buy-receipt-row' },
        h('span', null, '总计（到院零额外收费）'),
        h('strong', null, formatPrice(bd.grandTotal))
      )
    );
    mount(receiptBreakdownEl, rows);
  }
  renderReceiptBreakdown(initBd);

  const initPlan = computePaymentPlan(total, [item.category], cfg.payMode);
  const alipayActionBtn = h('button', { type: 'button', className: 'buy-btn-primary', id: 'buyAlipayPayBtn' }, initPlan.actionLabel);
  const payModeNoticeEl = h('div', { style: { fontSize: '12px', color: '#6e6e73', marginTop: '2px' } }, initPlan.balanceNotice);

  const payModeContainer = h('div', { id: 'buyPayModeMount' });

  function renderPayModeToggle(nextTotal) {
    if (nextTotal <= 2000) {
      payModeContainer.replaceChildren();
      payModeContainer.style.display = 'none';
      return;
    }
    payModeContainer.style.display = 'block';
    const depPlan = computePaymentPlan(nextTotal, [item.category], 'deposit');
    const options = [
      { key: 'deposit', title: '定金 ¥2,000', sub: `尾款 ${formatPrice(depPlan.balance)} ${depPlan.tailWhere} · 未施术 24h 全退` },
      { key: 'full', title: `全款 ${formatPrice(nextTotal)}`, sub: '一次付清 · 免尾款核销' }
    ];
    mount(
      payModeContainer,
      appleQuestionHeading('付款方式', '您想先付定金锁价，还是一次全款？'),
      h(
        'div',
        { className: 'buy-paymode-grid' },
        options.map((opt) =>
          h(
            'button',
            {
              type: 'button',
              className: `buy-paymode-card ${cfg.payMode === opt.key ? 'selected' : ''}`,
              onClick: () => {
                if (cfg.payMode === opt.key) return;
                cfg.payMode = opt.key;
                refreshLiveBuyPrice(true);
              }
            },
            h('strong', null, opt.title),
            h('span', null, opt.sub)
          )
        )
      )
    );
  }

  function syncPaymentUi(nextTotal) {
    const p = computePaymentPlan(nextTotal, [item.category], cfg.payMode);
    alipayActionBtn.textContent = p.actionLabel;
    payModeNoticeEl.textContent = p.balanceNotice || '';
    payModeNoticeEl.style.display = p.balanceNotice ? 'block' : 'none';
    renderPayModeToggle(nextTotal);
  }

  renderPayModeToggle(total);
  if (!initPlan.balanceNotice) payModeNoticeEl.style.display = 'none';

  alipayActionBtn.addEventListener('click', () => {
    const bd = computeExtrasBreakdown(item, cfg);
    const nextTotal = bd.grandTotal;
    const p = computePaymentPlan(nextTotal, [item.category], cfg.payMode);
    if (p.mode === 'free') {
      openSupportModal();
      return;
    }
    const qtyForSpec = allowQty ? cfg.quantity : 1;
    openAlipayModal({
      title: bd.comboItems.length > 1 ? `${item.comboShortName || item.name}等 ${bd.comboItems.length} 项` : item.name,
      spec: qtyForSpec > 1 ? `${bd.fullSpecLabel} × ${qtyForSpec}` : bd.fullSpecLabel,
      total: nextTotal,
      categories: [item.category],
      payMode: cfg.payMode,
      note: cfg.note.trim()
    });
  });

  function refreshLiveBuyPrice(withFlip = true) {
    const bd = computeExtrasBreakdown(item, cfg);
    const nextTotal = bd.grandTotal;
    const topFormatted = formatPrice(getDisplayedAmount(nextTotal));
    const payFormatted = formatPrice(getSummaryPayAmount(nextTotal));
    const nextOrig = bd.origPrice ? Number((bd.origPrice * (allowQty ? cfg.quantity : 1)).toFixed(2)) : null;

    stickyPriceEl.textContent = formatStickyLine(nextTotal);
    mount(flapMount, buildSplitFlapCells(topFormatted, withFlip ? prevFormatted : topFormatted));
    prevFormatted = topFormatted;
    if (nextOrig) {
      origPriceEl.textContent = `原价 ${formatPrice(nextOrig)}`;
      origPriceEl.style.display = 'inline';
    } else {
      origPriceEl.style.display = 'none';
    }
    summaryTotalEl.textContent = payFormatted;
    summaryHeadlineEl.textContent = nextTotal > 2000 && cfg.payMode === 'deposit'
      ? `本次定金 · 总价 ${formatPrice(nextTotal)}`
      : '本次实付';
    renderReceiptBreakdown(bd);
    syncPaymentUi(nextTotal);
    const pill = galleryFrame.querySelector('.buy-gallery-spec-pill');
    if (pill) pill.textContent = `${meta.shortLabel} · ${item.subcat}`;
  }

  // 对话式分步引导节点（完全对标苹果 "关键词：您需要……？" 交互）
  const step1Nodes = [];
  if (item.category === 'bone' && item.directorPrices) {
    const bioContainer = h('div', { id: 'buyDirectorBioWrap' });

    function renderDirectorBioCard(dir) {
      mount(
        bioContainer,
        h(
          'div',
          { className: 'buy-director-bio-card' },
          h(
            'div',
            { className: 'buy-director-bio-head' },
            h(
              'div',
              null,
              h('div', { className: 'buy-director-bio-name' }, dir.name, h('span', null, `${dir.kr} · ${dir.en}`)),
              h('div', { className: 'buy-director-bio-role' }, `${dir.title} · ${dir.hospital}`)
            ),
            h('span', { className: 'buy-director-bio-badge' }, dir.badge)
          ),
          h('p', { className: 'buy-director-quote' }, `“${dir.quote}”`),
          h(
            'ul',
            { className: 'buy-director-creds' },
            dir.credentials.map((c) => h('li', null, c))
          ),
          h(
            'div',
            { className: 'buy-director-specs' },
            dir.specialties.map((s) => h('span', { className: 'buy-director-spec-pill' }, s))
          )
        )
      );
    }

    const dirStack = h(
      'div',
      { className: 'buy-option-stack' },
      CATALOG.directors.map((dir) => {
        const dp = item.directorPrices[dir.id] || { origPrice: item.origPrice, price: item.price };
        return h(
          'button',
          {
            type: 'button',
            className: `buy-selector-card ${cfg.directorId === dir.id ? 'selected' : ''}`,
            onClick: () => {
              cfg.directorId = dir.id;
              dirStack.querySelectorAll('.buy-selector-card').forEach((b, bi) => {
                b.classList.toggle('selected', CATALOG.directors[bi].id === dir.id);
              });
              renderDirectorBioCard(dir);
              refreshLiveBuyPrice(true);
            }
          },
          h(
            'div',
            null,
            h('div', { className: 'buy-selector-title' }, `${dir.name} 院长`),
            h('div', { className: 'buy-selector-sub' }, `${dir.almaMater} · ${dir.years}`)
          ),
          h(
            'div',
            { className: 'buy-selector-price' },
            h('strong', null, `${formatPrice(dp.price)} (5折)`),
            h('small', null, `原价 ${formatPrice(dp.origPrice)}`)
          )
        );
      })
    );

    const meilifangCallout = createAppleCallout(
      '也可同步预约上海美立方四级颌面医院（黄敬夏/刘双立等）',
      h(
        'div',
        { className: 'buy-callout-details' },
        h('p', { style: { margin: '0 0 8px', fontSize: '12.5px', lineHeight: '1.55', color: '#515154' } }, '除首尔丽格 5 位韩国院长外，同系列磨骨项目亦可预约上海美立方四级颌面资质院区及备案韩方专家。'),
        h('button', { type: 'button', className: 'buy-callout-link-btn', onClick: () => openCategoryHospitalsModal('bone') }, '查看双院地址与专家完整名单 ›')
      ),
      false
    );

    renderDirectorBioCard(director);
    step1Nodes.push(
      appleQuestionHeading('主刀院长', '您希望由哪位韩国博士主刀？'),
      dirStack,
      bioContainer,
      meilifangCallout
    );
  } else {
    const gsd = parseGsdTier(item);
    if (gsd) {
      const gsdStack = h(
        'div',
        { className: 'buy-option-stack' },
        [
          { key: 'single', title: '单次体验疗程', sub: '随来随做 · 按次计费', price: gsd.single },
          { key: 'annual', title: '全年畅享年卡', sub: '周期维养更从容 · 一年内有效', price: gsd.annual }
        ].map((opt) =>
          h(
            'button',
            {
              type: 'button',
              className: `buy-selector-card ${cfg.tier === opt.key ? 'selected' : ''}`,
              onClick: () => {
                cfg.tier = opt.key;
                gsdStack.querySelectorAll('.buy-selector-card').forEach((b, bi) => {
                  b.classList.toggle('selected', (bi === 1 ? 'annual' : 'single') === cfg.tier);
                });
                refreshLiveBuyPrice(true);
              }
            },
            h('div', null, h('div', { className: 'buy-selector-title' }, opt.title), h('div', { className: 'buy-selector-sub' }, opt.sub)),
            h('div', { className: 'buy-selector-price' }, h('strong', null, formatPrice(opt.price)), h('small', null, opt.key === 'annual' ? '年卡' : '单次'))
          )
        )
      );
      step1Nodes.push(appleQuestionHeading('疗程规格', '您需要单次体验还是全年维养？'), gsdStack);
    } else if (item.category === 'surgery' && item.anesthesia !== 'none') {
      if (item.eyeComboEligible) {
        const comboMount = h('div', { className: 'buy-combo-section', id: 'buyEyeComboSection' });
        const allEyeCandidates = CATALOG.items.filter((x) => {
          if (!x.eyeComboEligible || x.id === item.id) return false;
          if (item.id === 'surg-1' && x.id === 'surg-2') return false;
          if (item.id === 'surg-2' && x.id === 'surg-1') return false;
          return true;
        });

        function renderEyeComboSection() {
          if (!Array.isArray(cfg.comboItemIds)) cfg.comboItemIds = [];
          const selectedSet = new Set(cfg.comboItemIds);
          const currentEyeItems = [item, ...allEyeCandidates.filter((c) => selectedSet.has(c.id))];
          const curComboRes = computeEyeComboPrice(currentEyeItems);

          const cards = allEyeCandidates.map((cand) => {
            const isSel = selectedSet.has(cand.id);
            let deltaVal;
            if (isSel) {
              const withoutItems = [item, ...allEyeCandidates.filter((c) => selectedSet.has(c.id) && c.id !== cand.id)];
              deltaVal = curComboRes.finalTotal - computeEyeComboPrice(withoutItems).finalTotal;
            } else {
              const cleaned = currentEyeItems.filter((c) => !((cand.id === 'surg-1' && c.id === 'surg-2') || (cand.id === 'surg-2' && c.id === 'surg-1')));
              deltaVal = computeEyeComboPrice([...cleaned, cand]).finalTotal - computeEyeComboPrice(cleaned).finalTotal;
            }
            const deltaText = deltaVal >= 0 ? `+${formatPrice(deltaVal)}` : formatPrice(deltaVal);
            return h(
              'button',
              {
                type: 'button',
                className: `buy-combo-card ${isSel ? 'selected' : ''}`,
                dataset: { comboId: cand.id },
                onClick: () => {
                  const nextSet = new Set(cfg.comboItemIds || []);
                  if (nextSet.has(cand.id)) {
                    nextSet.delete(cand.id);
                  } else {
                    if (cand.id === 'surg-1') nextSet.delete('surg-2');
                    if (cand.id === 'surg-2') nextSet.delete('surg-1');
                    nextSet.add(cand.id);
                  }
                  cfg.comboItemIds = [...nextSet];
                  renderEyeComboSection();
                  refreshLiveBuyPrice(true);
                }
              },
              h(
                'div',
                { className: 'buy-cons-name-wrap' },
                h('span', { className: 'buy-cons-check', 'aria-hidden': 'true' }),
                h('span', { className: 'buy-cons-name' }, cand.comboShortName || cand.name)
              ),
              h('span', { className: 'buy-combo-delta' }, deltaText)
            );
          });

          mount(
            comboMount,
            appleQuestionHeading(
              '眼部搭配',
              '还需要同时加选其他眼部项目吗？',
              curComboRes.saved > 0 ? h('span', { className: 'buy-combo-saving-pill', id: 'eyeComboSavedPill' }, `比单做省 ${formatPrice(curComboRes.saved)}`) : null
            ),
            h('p', { className: 'buy-step-helper' }, '选配项 · 同台组合可享多选优惠，若只做当前单项可跳过。'),
            h('div', { className: 'buy-combo-grid' }, cards)
          );
        }

        renderEyeComboSection();
        step1Nodes.push(comboMount);
      }

      const anesGrid = h('div', { className: 'buy-anesthesia-grid' });
      const anesOptions = [
        { key: 'local', title: '局麻 · ¥380', sub: '全程清醒 · 局部无痛 · 术后即可离院（同台仅收一次）' },
        { key: 'general', title: '全麻 · ¥1,980', sub: '舒适睡眠 · 术中无感 · 含术前体检与麻醉监护（同台仅收一次）' }
      ];
      function renderAnesCards() {
        mount(
          anesGrid,
          anesOptions.map((opt) =>
            h(
              'button',
              {
                type: 'button',
                className: `buy-anes-card ${cfg.anesthesia === opt.key ? 'selected' : ''}`,
                dataset: { anesthesiaKey: opt.key },
                onClick: () => {
                  if (cfg.anesthesia === opt.key) return;
                  cfg.anesthesia = opt.key;
                  renderAnesCards();
                  refreshLiveBuyPrice(true);
                }
              },
              h(
                'div',
                { className: 'buy-anes-top' },
                h('strong', null, opt.title),
                item.anesthesia === opt.key ? h('span', { className: 'buy-rec-badge' }, '推荐') : null
              ),
              h('span', { className: 'buy-anes-sub' }, opt.sub)
            )
          )
        );
      }
      renderAnesCards();
      step1Nodes.push(
        appleQuestionHeading('麻醉方式', '您更倾向局麻还是全麻？'),
        anesGrid
      );

      const allGroups = CATALOG.consumables || [];
      const itemGroups = (item.consumableGroups || []).map((k) => allGroups.find((g) => g.key === k)).filter(Boolean);
      const primaryMainGroups = itemGroups.filter((g) => g.key !== 'other' && !g.secondary);
      const secondaryGroups = [
        ...itemGroups.filter((g) => g.key !== 'other' && g.secondary),
        allGroups.find((g) => g.key === 'other')
      ].filter(Boolean);

      if (primaryMainGroups.length || secondaryGroups.length) {
        const consumableMount = h('div', { className: 'buy-consumable-section', id: 'buyConsumableSection' });

        function renderConsumableCard(sku, grp) {
          const isSingle = grp.mode === 'single';
          const curQty = (cfg.consumables && Number(cfg.consumables[sku.id])) || 0;
          const isSelected = curQty > 0;
          return h(
            'div',
            {
              role: 'button',
              tabIndex: 0,
              className: `buy-consumable-card ${isSelected ? 'selected' : ''}`,
              dataset: { cid: sku.id, groupKey: grp.key },
              onClick: () => {
                if (!cfg.consumables) cfg.consumables = {};
                if (isSingle) {
                  (grp.items || []).forEach((s) => {
                    if (s.id !== sku.id) delete cfg.consumables[s.id];
                  });
                  if (isSelected) delete cfg.consumables[sku.id];
                  else cfg.consumables[sku.id] = 1;
                } else {
                  if (isSelected) delete cfg.consumables[sku.id];
                  else cfg.consumables[sku.id] = 1;
                }
                renderConsumablesSection();
                refreshLiveBuyPrice(true);
              }
            },
            h(
              'div',
              { className: 'buy-cons-row' },
              h(
                'div',
                { className: 'buy-cons-name-wrap' },
                h('span', { className: isSingle ? 'buy-cons-radio' : 'buy-cons-check', 'aria-hidden': 'true' }),
                h('span', { className: 'buy-cons-name', title: sku.name }, sku.name)
              ),
              h('span', { className: 'buy-cons-price' }, `${formatPrice(sku.price)}${sku.unit ? `/${sku.unit}` : ''}`)
            ),
            !isSingle && sku.qtySelectable && isSelected
              ? h(
                  'div',
                  { className: 'buy-cons-stepper', onClick: (ev) => ev.stopPropagation() },
                  h(
                    'button',
                    {
                      type: 'button',
                      'aria-label': '减少耗材数量',
                      onClick: (ev) => {
                        ev.stopPropagation();
                        if (curQty <= 1) delete cfg.consumables[sku.id];
                        else cfg.consumables[sku.id] = curQty - 1;
                        renderConsumablesSection();
                        refreshLiveBuyPrice(true);
                      }
                    },
                    '−'
                  ),
                  h('span', { className: 'buy-cons-qty-val' }, `${curQty} ${sku.unit || '根'}`),
                  h(
                    'button',
                    {
                      type: 'button',
                      'aria-label': '增加耗材数量',
                      onClick: (ev) => {
                        ev.stopPropagation();
                        if (curQty < 20) cfg.consumables[sku.id] = curQty + 1;
                        renderConsumablesSection();
                        refreshLiveBuyPrice(true);
                      }
                    },
                    '+'
                  )
                )
              : null
          );
        }

        function renderConsumableGroup(grp) {
          return [
            h(
              'div',
              { className: 'buy-group-head' },
              h('div', { className: 'buy-consumable-group-title' }, grp.label),
              h('span', { className: 'buy-group-mode-tag' }, grp.mode === 'single' ? '单选' : '可多选')
            ),
            h('div', { className: 'buy-consumable-grid' }, (grp.items || []).map((sku) => renderConsumableCard(sku, grp)))
          ];
        }

        function renderConsumablesSection() {
          const nodes = [];
          const primarySelectedCount = primaryMainGroups.reduce(
            (s, grp) => s + (grp.items || []).filter((sku) => Number((cfg.consumables || {})[sku.id]) > 0).length,
            0
          );
          if (primaryMainGroups.length) {
            nodes.push(
              appleQuestionHeading(
                '配套耗材',
                '需要升级假体、线材或术后耗材吗？',
                primarySelectedCount > 0 ? h('span', { className: 'buy-consumable-badge' }, `已选 ${primarySelectedCount} 项`) : null
              ),
              h('p', { className: 'buy-step-helper' }, '选配项 · 不需要可直接跳过，全部原厂支持当面扫码验真。')
            );
            primaryMainGroups.forEach((grp) => nodes.push(...renderConsumableGroup(grp)));
          } else {
            nodes.push(
              appleQuestionHeading('配套耗材', '需要选配术后或专用耗材吗？'),
              h('p', { className: 'buy-step-helper' }, '按需展开选择，不需要可直接跳过。')
            );
          }

          if (secondaryGroups.length) {
            const secSelectedCount = secondaryGroups.reduce(
              (s, grp) => s + (grp.items || []).filter((sku) => Number((cfg.consumables || {})[sku.id]) > 0).length,
              0
            );
            nodes.push(
              h(
                'button',
                {
                  type: 'button',
                  className: 'buy-other-toggle',
                  onClick: () => {
                    cfg.otherConsumablesOpen = !cfg.otherConsumablesOpen;
                    renderConsumablesSection();
                  }
                },
                h('span', null, `更多可选耗材（按需）${secSelectedCount ? ` · 已选 ${secSelectedCount} 项` : ''}`),
                h('span', { className: 'buy-callout-plus' }, buildApplePlusIcon(cfg.otherConsumablesOpen))
              )
            );
            if (cfg.otherConsumablesOpen) {
              nodes.push(
                h(
                  'div',
                  { className: 'buy-other-drawer' },
                  secondaryGroups.flatMap(renderConsumableGroup)
                )
              );
            }
          }
          mount(consumableMount, nodes);
        }

        renderConsumablesSection();
        step1Nodes.push(consumableMount);
      }
    } else if (item.category === 'surgery' && item.subcat === '植发') {
      if (item.extraUnitRate > 0) {
        const unitsBox = h('div', { className: 'buy-hair-units-box', id: 'buyHairUnitsBox' });
        const presets = [0, 500, 1000, 1500];
        function renderHairUnits() {
          const cur = Math.max(0, Math.round(Number(cfg.extraHairUnits) || 0));
          mount(
            unitsBox,
            h(
              'div',
              { className: 'buy-hair-units-head' },
              h('strong', null, `超出 3000 单位部分按 ¥${item.extraUnitRate}/单位计`),
              h('span', null, cur > 0 ? `+${cur} 单位 (+${formatPrice(cur * item.extraUnitRate)})` : '3000 单位内已全含')
            ),
            h(
              'div',
              { className: 'buy-hair-presets' },
              presets.map((pVal) =>
                h(
                  'button',
                  {
                    type: 'button',
                    className: `buy-hair-preset-btn ${cur === pVal ? 'selected' : ''}`,
                    dataset: { extraUnits: String(pVal) },
                    onClick: () => {
                      cfg.extraHairUnits = pVal;
                      renderHairUnits();
                      refreshLiveBuyPrice(true);
                    }
                  },
                  pVal === 0 ? '3000 单位内（不加量）' : `加选 +${pVal} 单位`
                )
              )
            ),
            h(
              'div',
              { className: 'buy-hair-adjust-row' },
              h('span', null, '按 100 单位微调'),
              h(
                'div',
                { className: 'buy-cons-stepper', style: { marginTop: '0', paddingLeft: '0' } },
                h(
                  'button',
                  {
                    type: 'button',
                    'aria-label': '减少100单位',
                    onClick: () => {
                      cfg.extraHairUnits = Math.max(0, cur - 100);
                      renderHairUnits();
                      refreshLiveBuyPrice(true);
                    }
                  },
                  '−'
                ),
                h('span', null, `${cur} 单位`),
                h(
                  'button',
                  {
                    type: 'button',
                    'aria-label': '增加100单位',
                    onClick: () => {
                      cfg.extraHairUnits = Math.min(5000, cur + 100);
                      renderHairUnits();
                      refreshLiveBuyPrice(true);
                    }
                  },
                  '+'
                )
              )
            )
          );
        }
        renderHairUnits();
        step1Nodes.push(
          appleQuestionHeading('植发单位', '您预计需要多少毛囊单位？'),
          unitsBox
        );
      } else {
        step1Nodes.push(
          appleQuestionHeading('所选方案', '已为您匹配透明一口价植发套餐'),
          h(
            'div',
            { className: 'buy-selector-card selected' },
            h('div', null, h('div', { className: 'buy-selector-title' }, item.name), h('div', { className: 'buy-selector-sub' }, '已含术前体检与全部手术费用 · 到院零额外收费')),
            h('div', { className: 'buy-selector-price' }, h('strong', null, formatItemBadgePrice(item)))
          )
        );
      }
      step1Nodes.push(
        createAppleCallout(
          '什么是分层植发？了解包含体检与零加价承诺',
          h(
            'div',
            { className: 'buy-callout-details' },
            item.layerExplain ? h('p', { style: { margin: '0 0 8px', fontSize: '12.5px', lineHeight: '1.55', color: '#515154' } }, item.layerExplain) : null,
            h('p', { style: { margin: '0', fontSize: '12.5px', lineHeight: '1.55', color: '#515154' } }, '所标价格已包含术前体检与全部手术费用，不另加收麻醉或其它任何杂费。')
          ),
          false
        )
      );
    }
  }

  // 非手术类且可自选次数/支数的项目 -> 展示对话式数量选择器；否则固定一口价清晰卡片
  if (allowQty) {
    const qtyCardMount = h('div', { className: 'buy-qty-apple-wrap' });
    function renderQtyChoices() {
      mount(
        qtyCardMount,
        h(
          'div',
          { className: 'buy-qty-pills' },
          [1, 2, 3].map((n) =>
            h(
              'button',
              {
                type: 'button',
                className: `buy-hair-preset-btn ${cfg.quantity === n ? 'selected' : ''}`,
                onClick: () => {
                  cfg.quantity = n;
                  renderQtyChoices();
                  refreshLiveBuyPrice(true);
                }
              },
              `${n} ${item.unit || '次'}`
            )
          ),
          h(
            'div',
            { className: 'qty-stepper', style: { marginLeft: 'auto' } },
            h('button', { type: 'button', 'aria-label': '减少预约数量', onClick: () => { if (cfg.quantity > 1) { cfg.quantity--; renderQtyChoices(); refreshLiveBuyPrice(true); } } }, '−'),
            h('span', null, `${cfg.quantity} ${item.unit || '次'}`),
            h('button', { type: 'button', 'aria-label': '增加预约数量', onClick: () => { if (cfg.quantity < 20) { cfg.quantity++; renderQtyChoices(); refreshLiveBuyPrice(true); } } }, '+')
          )
        )
      );
    }
    renderQtyChoices();
    step1Nodes.push(
      appleQuestionHeading('预约数量', `您计划先预约几${item.unit || '次'}？`),
      qtyCardMount
    );
  } else if (!step1Nodes.length) {
    step1Nodes.push(
      appleQuestionHeading('所选方案', '已为您匹配透明一口价标准方案'),
      h(
        'div',
        { className: 'buy-selector-card selected' },
        h('div', null, h('div', { className: 'buy-selector-title' }, item.name), h('div', { className: 'buy-selector-sub' }, `${item.zone || item.subcat} · 到院零额外收费`)),
        h('div', { className: 'buy-selector-price' }, h('strong', null, formatItemBadgePrice(item)))
      )
    );
  }

  // 紧凑术前/术后/避坑指南收进苹果灰 ⊕ 折叠卡，避免堆砌感
  const guide = item.guide || {};
  const briefGuideCallout = createAppleCallout(
    '术前准备、术后恢复与避坑注意事项',
    h(
      'div',
      { className: 'buy-brief-guide' },
      [
        { label: '术前', text: guide.pre || '避开生理期，素颜按约定时间就诊即可。', cls: '' },
        { label: '术后', text: guide.post || (item.recovery || '遵医嘱冰敷护理，忌烟酒辛辣与暴晒。'), cls: '' },
        { label: '避坑', text: guide.pitfall || '认准当面扫码验真，拒绝盲目加项与过量堆积。', cls: 'is-pitfall' }
      ].map((row) =>
        h(
          'div',
          { className: `buy-brief-row ${row.cls}`.trim() },
          h('span', { className: 'buy-brief-tag' }, row.label),
          h('span', { className: 'buy-brief-text' }, row.text)
        )
      )
    ),
    false
  );

  const noteInput = h('input', {
    type: 'text',
    className: 'buy-note-input',
    placeholder: '选填：例如希望周六下午 / 上海静安院区 / 想面诊的医师…',
    value: cfg.note,
    onInput: (ev) => {
      cfg.note = ev.target.value;
    }
  });

  function addCurrentToBag() {
    const anesVal = item.category === 'surgery' ? cfg.anesthesia : 'none';
    const consCopy = item.category === 'surgery' ? { ...(cfg.consumables || {}) } : {};
    const consKey = serializeConsumablesKey(consCopy);
    const comboCopy = item.eyeComboEligible ? [...(cfg.comboItemIds || [])] : [];
    const comboKey = serializeComboIdsKey(comboCopy);
    const extraUnitsVal = item.extraUnitRate > 0 ? Math.max(0, Math.round(Number(cfg.extraHairUnits) || 0)) : 0;
    const qtyToAdd = allowQty ? cfg.quantity : 1;

    const existing = state.bag.find(
      (x) =>
        x.itemId === item.id &&
        x.directorId === (item.category === 'bone' ? cfg.directorId : '') &&
        x.tier === cfg.tier &&
        (x.anesthesia || 'none') === anesVal &&
        Number(x.extraHairUnits || 0) === extraUnitsVal &&
        serializeConsumablesKey(x.consumables || {}) === consKey &&
        serializeComboIdsKey(x.comboItemIds || []) === comboKey
    );
    if (existing) {
      if (allowQty) existing.quantity += qtyToAdd;
      else existing.note = cfg.note.trim();
    } else {
      state.bag.push({
        itemId: item.id,
        directorId: item.category === 'bone' ? cfg.directorId : '',
        tier: cfg.tier,
        anesthesia: anesVal,
        consumables: consCopy,
        comboItemIds: comboCopy,
        extraHairUnits: extraUnitsVal,
        quantity: qtyToAdd,
        note: cfg.note.trim()
      });
    }
    saveBag();
    const bagBtn = document.getElementById('navBagBtn');
    if (bagBtn) {
      bagBtn.classList.remove('is-pulsing');
      void bagBtn.offsetWidth;
      bagBtn.classList.add('is-pulsing');
    }
    showToast(`已将「${item.name}」加入我的面诊方案单`);
    toggleBagFlyout();
  }

  const noteStepNode = h(
    'div',
    { className: 'buy-note-step' },
    appleQuestionHeading('预约备注', '有期望时间、城市或想提前沟通的问题吗？'),
    noteInput
  );

  const summaryBox = h(
    'div',
    { className: 'buy-summary-box', id: summaryBoxElId },
    summaryHeadlineEl,
    h('div', { className: 'buy-summary-price-row' }, summaryTotalEl, origPriceEl),
    h('div', { className: 'buy-flap-price-wrap buy-flap-compact' }, h('span', { className: 'buy-flap-label' }, '方案总价'), flapMount),
    receiptBreakdownEl,
    payModeNoticeEl,
    h(
      'div',
      { className: 'buy-btn-row' },
      h('button', { type: 'button', className: 'buy-btn-secondary', onClick: addCurrentToBag }, '加入方案单'),
      alipayActionBtn
    ),
    h('div', { className: 'buy-trust-whisper' }, '定金 100% 抵扣 · 面诊未施术 24h 内原路全退 · 扫码后 5 分钟内排期')
  );

  // 同类推荐 4 卡
  const related = getItemsByCategory(item.category).filter((x) => x.id !== item.id).slice(0, 4);
  const relatedSection = related.length
    ? h(
        'section',
        { className: 'buy-related-section' },
        h('h2', { style: { fontSize: '22px', fontWeight: '600', textAlign: 'center' } }, `更多 ${meta.shortLabel} 热门方案`),
        h(
          'div',
          { className: 'buy-related-grid' },
          related.map((r) =>
            h(
              'article',
              { className: 'apple-shop-card', onClick: () => navigateBuy(r.id) },
              h('div', { className: 'shop-card-top' }, h('span', { className: 'shop-card-eyebrow' }, r.subcat)),
              h('h3', { className: 'shop-card-title' }, r.name),
              h('div', { className: 'shop-card-photo' }, h('img', { src: r.imageUrl, alt: r.name, loading: 'lazy' })),
              h('div', { className: 'shop-card-footer' }, h('span', { className: 'shop-card-price-main' }, formatItemBadgePrice(r)), h('button', { type: 'button', className: 'apple-pill-solid sm' }, '选购'))
            )
          )
        )
      )
    : null;

  mount(
    root,
    stickyBar,
    h(
      'div',
      { className: 'buy-page-shell' },
      h(
        'div',
        { className: 'buy-two-col' },
        galleryFrame,
        h('div', { className: 'buy-steps-col' }, ...step1Nodes, payModeContainer, noteStepNode, summaryBox, briefGuideCallout)
      ),
      relatedSection
    )
  );
}

// ==================== 8. 启动入口 ====================
function init() {
  if (/MicroMessenger/i.test(navigator.userAgent || '')) {
    document.body.classList.add('is-wechat');
  }
  ensureHapticSwitch();
  updateBagBadge();
  initSelectionPill();
  syncFromHash();
  updateScrollProgress();
  window.addEventListener('hashchange', syncFromHash);
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  window.addEventListener('resize', syncNavIndicator, { passive: true });
  window.addEventListener('pointerdown', unlockGearAudio, { once: true, passive: true });
  window.addEventListener('touchstart', () => {
    runtime.lastTouchAt = Date.now();
    unlockGearAudio();
  }, { passive: true });
  document.fonts?.ready?.then(syncNavIndicator);
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      closeAllFlyouts();
      closeSupportModal();
      closeAlipayModal();
    }
  });
}

document.addEventListener('DOMContentLoaded', init);

window.StoreApp = {
  onLogoClick,
  onNavItemClick,
  scheduleNavFlyout,
  openNavFlyout,
  toggleMobileMenu,
  onHeaderMouseEnter,
  onHeaderMouseLeave,
  toggleSearchFlyout,
  onGlobalSearchInput,
  submitGlobalSearch,
  toggleBagFlyout,
  closeAllFlyouts,
  openSupportModal,
  closeSupportModal,
  openAlipayModal,
  closeAlipayModal,
  openPartnerModal,
  openCategoryHospitalsModal,
  openVisitingDoctorsModal,
  openNationalDoctorsModal,
  navigateHome,
  navigateCategory,
  navigateProduct,
  navigateShop,
  navigateBuy,
  copyText
};
