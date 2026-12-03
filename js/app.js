import { CATALOG } from '../data/catalog.js';

const STORAGE_KEY = 'lumiere_apple_bag_v1';

const state = {
  route: parseHashRoute(),
  activeDirectorId: CATALOG.directors[0].id,
  activeSubcat: '全部',
  subpageQuery: '',
  matrixExpanded: false,
  plan: loadPlan(),
};

const FLYOUT_CONFIG = {
  bone: {
    cols: [
      {
        title: '探索韩国院长磨骨',
        links: [
          { label: '磨骨全系 5 折专场', href: '#/bone', primary: true },
          { label: '韩国五大博士院长资质', href: '#/doctors', primary: true },
          { label: '全院长 5 折对比矩阵', href: '#/bone', primary: false },
        ],
      },
      {
        title: '五大首尔丽格韩国院长',
        links: CATALOG.directors.map((d) => ({
          label: `${d.name} · ${d.almaMater}`,
          href: `#/doctors?doc=${d.id}`,
        })),
      },
      {
        title: '核心术式礼遇',
        links: [
          { label: '颧骨 / 下颌角 / 下巴单项 ¥13,000 起', href: '#/bone' },
          { label: 'V-line 双拼 5 折 ¥26,000 起', href: '#/bone' },
          { label: '轮廓三件套 5 折 ¥34,000 起', href: '#/bone' },
        ],
      },
    ],
  },
  visiting: {
    cols: [
      {
        title: '探索上门医师 · 灰灰自营',
        links: [
          { label: '进入上门医师专馆 (69 项)', href: '#/visiting', primary: true },
          { label: '微针植发 3000 单位 ¥3,000', href: '#/visiting', primary: true },
        ],
      },
      {
        title: '独立分馆说明',
        links: [
          { label: '认证医师私密上门 · 原表直标', href: '#/visiting' },
          { label: '与合作焕颜皮肤科严格分馆', href: '#/dermatology' },
        ],
      },
    ],
  },
  dermatology: {
    cols: [
      {
        title: '探索焕颜皮肤科',
        links: [
          { label: '进入焕颜皮肤科全集 (150 项)', href: '#/dermatology', primary: true },
          { label: '光电抗衰-仪器 (22 项)', href: '#/dermatology', primary: true },
          { label: '肌肤养护-仪器 (23 项)', href: '#/dermatology', primary: true },
        ],
      },
      {
        title: '六大皮肤科子类',
        links: [
          { label: '针剂 (52 项)', href: '#/dermatology' },
          { label: '水光 (24 项) & 复配水光 (25 项)', href: '#/dermatology' },
          { label: '特色项目 (4 项)', href: '#/dermatology' },
        ],
      },
    ],
  },
  surgery: {
    cols: [
      {
        title: '探索外科精雕手术',
        links: [
          { label: '全部 128 项外科精雕', href: '#/surgery', primary: true },
          { label: '眼部 2–6 项阶梯组合礼遇', href: '#/surgery', primary: true },
        ],
      },
      {
        title: '十一大外科亚专业',
        links: [
          { label: '眼部 / 鼻部 / 胸部整形', href: '#/surgery' },
          { label: '吸脂与脂肪填充', href: '#/surgery' },
          { label: '拉皮除皱 / 磨骨取钉 / 私密', href: '#/surgery' },
        ],
      },
    ],
  },
  dental: {
    cols: [
      {
        title: '探索口腔美学矫正',
        links: [
          { label: '全部 26 项全含耗材专享价', href: '#/dental', primary: true },
        ],
      },
      {
        title: '五大口腔品类',
        links: [
          { label: '全瓷贴面（¥3,848.9 起）', href: '#/dental' },
          { label: '种植牙 & 隐适美隐形矫正', href: '#/dental' },
        ],
      },
    ],
  },
  doctors: {
    cols: [
      {
        title: '韩国五大颌面博士院长',
        links: CATALOG.directors.map((d) => ({
          label: `${d.name} (${d.kr}) · ${d.years}`,
          href: `#/doctors?doc=${d.id}`,
          primary: true,
        })),
      },
    ],
  },
  concierge: {
    cols: [
      {
        title: '专属美学顾问',
        links: [
          { label: '复制顾问微信 xjm666777999', action: 'copy-wechat', primary: true },
          { label: '打开我的心愿方案袋', action: 'open-bag', primary: true },
        ],
      },
    ],
  },
};

function parseHashRoute() {
  const raw = window.location.hash || '#/';
  const [pathPart, queryPart] = raw.replace(/^#/, '').split('?');
  const path = pathPart === '' || pathPart === '/' ? 'home' : pathPart.replace(/^\//, '');
  const params = new URLSearchParams(queryPart || '');
  return { path, doc: params.get('doc') || null };
}

function loadPlan() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePlan() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.plan));
  } catch {
    // ignore storage errors
  }
}

function escapeHtml(val) {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatPrice(num) {
  if (num === null || num === undefined || Number.isNaN(num)) return '';
  return '¥' + Number(num).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function getCategoryMeta(key) {
  return CATALOG.categories.find((c) => c.key === key) || CATALOG.categories[0];
}

function getDirector(id) {
  return CATALOG.directors.find((d) => d.id === id) || CATALOG.directors[0];
}

function getPlanKey(itemId, directorId = null) {
  return directorId ? `${itemId}::${directorId}` : itemId;
}

function isInPlan(itemId, directorId = null) {
  const key = getPlanKey(itemId, directorId);
  return state.plan.some((e) => e.planKey === key);
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('acToast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2500);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

function togglePlanItem(itemId, directorId = null) {
  const item = CATALOG.items.find((it) => it.id === itemId);
  if (!item) return;

  const dir = item.category === 'bone' ? getDirector(directorId || state.activeDirectorId) : null;
  const planKey = getPlanKey(item.id, dir ? dir.id : null);
  const idx = state.plan.findIndex((e) => e.planKey === planKey);

  if (idx >= 0) {
    state.plan.splice(idx, 1);
    showToast(`已从方案袋移出：${item.name}`);
  } else {
    let price = item.price;
    let origPrice = item.origPrice;
    if (dir && item.directorPrices?.[dir.id]) {
      price = item.directorPrices[dir.id].price;
      origPrice = item.directorPrices[dir.id].origPrice;
    }
    state.plan.push({
      planKey,
      id: item.id,
      category: item.category,
      categoryLabel: getCategoryMeta(item.category).label,
      subcat: item.subcat,
      name: item.name,
      unit: item.unit,
      directorId: dir ? dir.id : null,
      directorName: dir ? `${dir.name}院长` : null,
      origPrice,
      price,
      priceDisplay: item.priceDisplay || null,
    });
    showToast(`已加入方案袋：${dir ? dir.name + ' · ' : ''}${item.name}`);
  }

  savePlan();
  updateBagUI();
  renderCurrentRoute(false);
  const modal = document.getElementById('acDirectorModal');
  if (modal && !modal.hasAttribute('hidden')) {
    renderDirectorModalBody(state.activeDirectorId);
  }
}

/* ==========================================================================
   APPLE HOMEPAGE (#/) — 1:1 APPLE.COM.CN PRODUCT BILLBOARDS + 2x2 PROMO GRID
   ========================================================================== */
function renderHomeView() {
  return `
    <div class="ac-ribbon">
      首尔丽格韩国五大博士院长颌面磨骨限时 <strong>5 折</strong>，其余四大诊疗馆严格按原标直出。
      <a href="#/bone" class="ac-link">进一步了解 ›</a>
    </div>

    <div class="ac-home-stack">
      <!-- Billboard 1: 韩国院长磨骨 (Pure Black) -->
      <section class="ac-hero-unit ac-hero-dark" data-unit-route="#/bone">
        <div class="ac-hero-copy">
          <h1 class="ac-unit-headline">韩国院长磨骨</h1>
          <p class="ac-unit-subhead">五大韩国博士院长亲诊，全系限时 5 折。</p>
          <p class="ac-unit-meta">单项 5 折 ¥13,000 起 · 2026.12.01 起执行</p>
          <div class="ac-cta-links">
            <a href="#/bone" class="ac-btn ac-btn-primary">进一步了解</a>
            <a href="#/bone" class="ac-btn ac-btn-outline-light">查看 5 折价目</a>
          </div>
        </div>
        <div class="ac-hero-media">
          <img src="./assets/hero_bone.png" alt="韩国院长磨骨三维轮廓钛金雕塑" loading="eager" />
        </div>
      </section>

      <!-- Billboard 2: 焕颜皮肤科 (Apple Light Grey #f5f5f7) -->
      <section class="ac-hero-unit ac-hero-light" data-unit-route="#/dermatology">
        <div class="ac-hero-copy">
          <h2 class="ac-unit-headline">焕颜皮肤科</h2>
          <p class="ac-unit-subhead">正规院线 150 项直标，全系针剂、水光与光电抗衰。</p>
          <p class="ac-unit-meta">黑金 DPL 超光子 ¥66 起 · 美拉美超声刀 / 热玛吉 / 乔雅登全收录</p>
          <div class="ac-cta-links">
            <a href="#/dermatology" class="ac-btn ac-btn-primary">进一步了解</a>
            <a href="#/dermatology" class="ac-btn ac-btn-outline-dark">浏览 150 项价目</a>
          </div>
        </div>
        <div class="ac-hero-media">
          <img src="./assets/hero_huanyan.png" alt="焕颜皮肤科高定光学玻璃与精萃安瓶" loading="eager" />
        </div>
      </section>

      <!-- Billboard 3: 上门医师 · 灰灰自营 (Pure Black) -->
      <section class="ac-hero-unit ac-hero-dark" data-unit-route="#/visiting">
        <div class="ac-hero-copy">
          <h2 class="ac-unit-headline">上门医师 · 灰灰自营</h2>
          <p class="ac-unit-subhead">认证执业医师一对一私密上门，69 项独立直标。</p>
          <p class="ac-unit-meta">与院线皮肤科严格分馆 · 含微针植发 3000 单位 ¥3,000 专项</p>
          <div class="ac-cta-links">
            <a href="#/visiting" class="ac-btn ac-btn-primary">进一步了解</a>
            <a href="#/visiting" class="ac-btn ac-btn-outline-light">浏览 69 项上门价目</a>
          </div>
        </div>
        <div class="ac-hero-media">
          <img src="./assets/hero_visiting.png" alt="上门医师灰灰自营私密出诊箱" loading="eager" />
        </div>
      </section>

      <!-- Exact Apple 2x2 Promo Grid -->
      <div class="ac-promo-grid">
        <!-- Tile 1: 外科精雕手术 -->
        <section class="ac-promo-tile ac-tile-light" data-unit-route="#/surgery">
          <div class="ac-hero-copy">
            <h2 class="ac-tile-headline">外科精雕手术</h2>
            <p class="ac-tile-subhead">眼鼻胸吸脂拉皮 11 大类，128 项透明直标。</p>
            <div class="ac-cta-links">
              <a href="#/surgery" class="ac-btn ac-btn-primary ac-btn-sm">进一步了解</a>
              <a href="#/surgery" class="ac-btn ac-btn-outline-dark ac-btn-sm">查看 128 项</a>
            </div>
          </div>
          <div class="ac-tile-media">
            <img src="./assets/tile_surgery.png" alt="外科精雕流线雕塑" loading="lazy" />
          </div>
        </section>

        <!-- Tile 2: 口腔美学矫正 -->
        <section class="ac-promo-tile ac-tile-light" data-unit-route="#/dental">
          <div class="ac-hero-copy">
            <h2 class="ac-tile-headline">口腔美学矫正</h2>
            <p class="ac-tile-subhead">全瓷贴面、种植与隐适美，全含耗材 26 项一口价。</p>
            <div class="ac-cta-links">
              <a href="#/dental" class="ac-btn ac-btn-primary ac-btn-sm">进一步了解</a>
              <a href="#/dental" class="ac-btn ac-btn-outline-dark ac-btn-sm">查看 26 项</a>
            </div>
          </div>
          <div class="ac-tile-media">
            <img src="./assets/tile_dental.png" alt="口腔美学透明矫正与全瓷贴面" loading="lazy" />
          </div>
        </section>

        <!-- Tile 3: 韩国五大博士院长 -->
        <section class="ac-promo-tile ac-tile-dark" data-unit-route="#/doctors">
          <div class="ac-hero-copy">
            <h2 class="ac-tile-headline">韩国五大博士院长</h2>
            <p class="ac-tile-subhead">景熙翔 · 吉玟锡 · 朴兴植 · 崔荣达 · 金一秀 真实院校与履历档案。</p>
            <div class="ac-cta-links">
              <a href="#/doctors" class="ac-btn ac-btn-primary ac-btn-sm">探索院长资质</a>
            </div>
          </div>
          <div class="ac-tile-media">
            <img src="./assets/tile_doctors.png" alt="韩国五大博士院长三维轮廓影像" loading="lazy" />
          </div>
        </section>

        <!-- Tile 4: 一对一私密顾问 -->
        <section class="ac-promo-tile ac-tile-light">
          <div class="ac-hero-copy">
            <h2 class="ac-tile-headline">一对一私密顾问</h2>
            <p class="ac-tile-subhead">添加微信发送心愿方案清单，直连排期核对。</p>
            <div class="ac-cta-links">
              <button type="button" class="ac-btn ac-btn-primary ac-btn-sm" data-copy-wechat>一键复制微信号</button>
              <button type="button" class="ac-btn ac-btn-outline-dark ac-btn-sm" data-open-bag>打开方案袋</button>
            </div>
          </div>
          <div class="ac-concierge-centerpiece">
            <div class="ac-wechat-display tabular">xjm666777999</div>
            <div class="ac-wechat-caption">WeChat Private Concierge · 全年响应</div>
          </div>
        </section>
      </div>
    </div>
  `;
}

/* ==========================================================================
   APPLE CATEGORY PRODUCT SUB-PAGES
   ========================================================================== */
function renderLocalNav(title, isDark) {
  const count = state.plan.length;
  return `
    <div class="ac-localnav">
      <div class="ac-localnav-inner">
        <div class="ac-localnav-left">
          <a href="#/" class="ac-back-link">‹ 返回首页</a>
          <h1 class="ac-localnav-title">${escapeHtml(title)}</h1>
        </div>
        <div class="ac-localnav-right">
          <div class="ac-localnav-links">
            <a href="#/bone">磨骨 5折</a>
            <a href="#/visiting">上门自营</a>
            <a href="#/dermatology">焕颜皮肤科</a>
            <a href="#/surgery">外科精雕</a>
            <a href="#/dental">口腔美学</a>
          </div>
          <button type="button" class="ac-btn ac-btn-primary ac-btn-sm" data-open-bag>方案袋 (${count})</button>
        </div>
      </div>
    </div>
  `;
}

function renderDirectorsCardsHTML() {
  const boneItems = CATALOG.items.filter((it) => it.category === 'bone');
  return CATALOG.directors
    .map((dir) => {
      const minP = Math.min(...boneItems.filter((it) => it.subcat === '轮廓单项').map((it) => it.directorPrices[dir.id].price));
      return `
        <button type="button" class="ac-doc-card" data-open-director="${escapeHtml(dir.id)}">
          <div>
            <span class="ac-doc-badge">${escapeHtml(dir.badge)}</span>
            <h3 class="ac-doc-name">${escapeHtml(dir.name)} <small style="font-size:13px;opacity:0.65">${escapeHtml(dir.kr)}</small></h3>
            <p class="ac-doc-alma">${escapeHtml(dir.almaMater)} · ${escapeHtml(dir.years)}</p>
            <p class="ac-doc-quote">“${escapeHtml(dir.quote)}”</p>
          </div>
          <div class="ac-doc-link tabular">单项 5 折 ${formatPrice(minP)} 起 · 查看博士履历与报价 ›</div>
        </button>
      `;
    })
    .join('');
}

function renderBoneSubpage() {
  const cat = getCategoryMeta('bone');
  const activeDir = getDirector(state.activeDirectorId);
  const boneItems = CATALOG.items.filter((it) => it.category === 'bone');

  return `
    <div class="ac-subpage ac-subpage-dark">
      ${renderLocalNav(cat.label, true)}
      <header class="ac-subpage-hero">
        <p class="ac-subpage-eyebrow">全系限时 5 折 · 2026.12.01 起执行</p>
        <h2>${escapeHtml(cat.label)}</h2>
        <p>${escapeHtml(cat.subtitle)}</p>
      </header>

      <div class="ac-container" style="padding-bottom: 64px">
        <div class="ac-callout-banner">${escapeHtml(cat.note)}</div>

        <h3 style="margin: 0 0 16px; font-size: 22px;">首尔丽格韩国五大博士院长（点击卡片查看详细履历与资质）</h3>
        <div class="ac-doc-grid">${renderDirectorsCardsHTML()}</div>

        <div class="ac-subpage-toolbar" style="margin-top: 40px">
          <div class="ac-pill-strip" style="margin-bottom: 0">
            ${CATALOG.directors
              .map(
                (d) => `
              <button type="button" class="ac-filter-pill ${d.id === activeDir.id ? 'is-active' : ''}" data-select-director="${escapeHtml(d.id)}">
                ${escapeHtml(d.name)} (${escapeHtml(d.kr)})
              </button>
            `
              )
              .join('')}
          </div>
          <button type="button" class="ac-btn ac-btn-outline-light ac-btn-sm" id="toggleBoneMatrixBtn">
            ${state.matrixExpanded ? '收起全院长 5 折矩阵' : '展开全院长 5 折对比矩阵'}
          </button>
        </div>

        <div class="ac-group-block" style="margin-top: 22px">
          <div class="ac-group-heading">
            <h3>${escapeHtml(activeDir.name)}院长 · 10 项磨骨 5 折报价明细</h3>
            <span class="ac-group-count">${escapeHtml(activeDir.almaMater)}</span>
          </div>
          ${boneItems
            .map((item) => {
              const p = item.directorPrices[activeDir.id];
              const sel = isInPlan(item.id, activeDir.id);
              return `
                <div class="ac-spec-row">
                  <div>
                    <div class="ac-spec-name">${escapeHtml(item.name)}</div>
                    <div class="ac-spec-meta">${escapeHtml(item.subcat)} · ${escapeHtml(item.unit)}</div>
                  </div>
                  <div class="ac-spec-prices">
                    <span class="ac-spec-orig tabular">原价 ${formatPrice(p.origPrice)}</span>
                    <span class="ac-spec-now tabular">${formatPrice(p.price)}</span>
                  </div>
                  <button type="button" class="ac-add-btn ${sel ? 'is-selected' : ''}" data-toggle-plan="${escapeHtml(item.id)}" data-director-id="${escapeHtml(activeDir.id)}">
                    ${sel ? '已加入' : '+ 加入方案'}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>

        ${
          state.matrixExpanded
            ? `
          <div class="ac-matrix-wrap">
            <table class="ac-matrix-table">
              <thead>
                <tr>
                  <th>磨骨术式（以下均为 5 折后价格）</th>
                  ${CATALOG.directors.map((d) => `<th>${escapeHtml(d.name)}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${boneItems
                  .map(
                    (it) => `
                  <tr>
                    <td>${escapeHtml(it.name)}</td>
                    ${CATALOG.directors
                      .map((d) => {
                        const dp = it.directorPrices[d.id];
                        const sel = isInPlan(it.id, d.id);
                        return `
                        <td>
                          <button type="button" class="ac-matrix-btn ${sel ? 'is-selected' : ''}" data-toggle-plan="${escapeHtml(it.id)}" data-director-id="${escapeHtml(d.id)}">
                            <span style="display:block;font-size:11px;text-decoration:line-through;opacity:0.6" class="tabular">${formatPrice(dp.origPrice)}</span>
                            <strong class="tabular">${formatPrice(dp.price)}</strong>
                          </button>
                        </td>
                      `;
                      })
                      .join('')}
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
            : ''
        }
      </div>
    </div>
  `;
}

function renderDoctorsSubpage() {
  return `
    <div class="ac-subpage ac-subpage-dark">
      ${renderLocalNav('韩国五大博士院长', true)}
      <header class="ac-subpage-hero">
        <p class="ac-subpage-eyebrow">VERIFIED CREDENTIALS · 上海首尔丽格韩国院长团</p>
        <h2>五大颌面博士院长履历</h2>
        <p>均持有韩国顶尖医科大学博士或口腔颌面专科背景，点击任一院长查看完整学术简历与 5 折报价单。</p>
      </header>
      <div class="ac-container" style="padding-bottom: 64px">
        <div class="ac-doc-grid">${renderDirectorsCardsHTML()}</div>
      </div>
    </div>
  `;
}

function renderCategoryListSubpage(categoryKey) {
  const cat = getCategoryMeta(categoryKey);
  const allCatItems = CATALOG.items.filter((it) => it.category === categoryKey);
  const counts = new Map();
  for (const it of allCatItems) counts.set(it.subcat, (counts.get(it.subcat) || 0) + 1);
  const subcats = [['全部', allCatItems.length], ...counts.entries()];
  if (!counts.has(state.activeSubcat) && state.activeSubcat !== '全部') state.activeSubcat = '全部';

  const q = state.subpageQuery.trim().toLowerCase();
  const visible = allCatItems.filter((it) => {
    const matchSub = state.activeSubcat === '全部' || it.subcat === state.activeSubcat;
    const matchQ = !q || `${it.name} ${it.subcat} ${it.desc || ''}`.toLowerCase().includes(q);
    return matchSub && matchQ;
  });

  const groups = new Map();
  for (const it of visible) {
    if (!groups.has(it.subcat)) groups.set(it.subcat, []);
    groups.get(it.subcat).push(it);
  }

  return `
    <div class="ac-subpage ac-subpage-light">
      ${renderLocalNav(cat.label, false)}
      <header class="ac-subpage-hero">
        <p class="ac-subpage-eyebrow">${escapeHtml(cat.badge)} · 共 ${cat.count} 项透明直标</p>
        <h2>${escapeHtml(cat.label)}</h2>
        <p>${escapeHtml(cat.subtitle)}</p>
      </header>

      <div class="ac-container" style="padding-bottom: 64px">
        <div class="ac-callout-banner">${escapeHtml(cat.note)}</div>

        <div class="ac-subpage-toolbar">
          <div class="ac-subpage-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.8-3.8" />
            </svg>
            <input type="search" id="subpageSearchInput" value="${escapeHtml(state.subpageQuery)}" placeholder="在本馆 ${cat.count} 项中筛选关键词..." aria-label="在本馆中筛选项目" />
          </div>
          <span class="ac-group-count tabular">当前显示 ${visible.length} / ${cat.count} 项</span>
        </div>

        <div class="ac-pill-strip">
          ${subcats
            .map(
              ([name, cnt]) => `
            <button type="button" class="ac-filter-pill ${state.activeSubcat === name ? 'is-active' : ''}" data-subcat="${escapeHtml(name)}">
              ${escapeHtml(name)} (${cnt})
            </button>
          `
            )
            .join('')}
        </div>

        ${
          visible.length === 0
            ? `<div style="padding:48px 0;text-align:center;color:var(--ac-text-muted)">未找到匹配“${escapeHtml(state.subpageQuery)}”的项目。</div>`
            : Array.from(groups.entries())
                .map(
                  ([subName, items]) => `
              <div class="ac-group-block">
                <div class="ac-group-heading">
                  <h3>${escapeHtml(subName)}</h3>
                  <span class="ac-group-count tabular">${items.length} 项</span>
                </div>
                ${items
                  .map((item) => {
                    const sel = isInPlan(item.id, null);
                    const nowDisplay = item.priceDisplay || formatPrice(item.price);
                    const origDisplay = item.origPrice ? formatPrice(item.origPrice) : '';
                    const meta = [item.unit, item.desc].filter(Boolean).join(' · ');
                    return `
                      <div class="ac-spec-row">
                        <div>
                          <div class="ac-spec-name">${escapeHtml(item.name)}</div>
                          <div class="ac-spec-meta">${escapeHtml(meta)}</div>
                        </div>
                        <div class="ac-spec-prices">
                          ${origDisplay ? `<span class="ac-spec-orig tabular">${escapeHtml(origDisplay)}</span>` : ''}
                          <span class="ac-spec-now tabular">${escapeHtml(nowDisplay)}</span>
                        </div>
                        <button type="button" class="ac-add-btn ${sel ? 'is-selected' : ''}" data-toggle-plan="${escapeHtml(item.id)}">
                          ${sel ? '已加入' : '+ 加入方案'}
                        </button>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
                )
                .join('')
        }
      </div>
    </div>
  `;
}

function renderCurrentRoute(scrollToTop = true) {
  const root = document.getElementById('appRoot');
  const nav = document.getElementById('acGlobalNav');
  if (!root) return;

  const { path, doc } = state.route;
  const isDarkRoute = path === 'bone' || path === 'doctors';
  if (nav) nav.classList.toggle('is-dark-route', isDarkRoute);

  nav?.querySelectorAll('.ac-gn-link').forEach((a) => {
    const href = a.getAttribute('href') || '';
    const active = (path === 'home' && href === '#/') || (path !== 'home' && href === `#/${path}`);
    a.classList.toggle('is-current', active);
  });

  if (path === 'bone') root.innerHTML = renderBoneSubpage();
  else if (path === 'doctors') root.innerHTML = renderDoctorsSubpage();
  else if (['visiting', 'dermatology', 'surgery', 'dental'].includes(path)) root.innerHTML = renderCategoryListSubpage(path);
  else root.innerHTML = renderHomeView();

  if (scrollToTop) window.scrollTo({ top: 0, behavior: 'instant' });
  if (path === 'doctors' && doc) {
    setTimeout(() => openDirectorModal(doc), 80);
  }
}

/* ==========================================================================
   DIRECTOR MODAL, GLOBAL SEARCH CURTAIN & BAG DRAWER
   ========================================================================== */
function setShellModalDepth(open) {
  document.getElementById('acPageShell')?.classList.toggle('is-modal-depth', open);
  const bd = document.getElementById('acModalBackdrop');
  if (bd) bd.hidden = !open;
}

function closeModals() {
  document.getElementById('acDirectorModal')?.setAttribute('hidden', '');
  document.getElementById('acBagDrawer')?.setAttribute('hidden', '');
  setShellModalDepth(false);
}

function openDirectorModal(directorId) {
  state.activeDirectorId = directorId;
  document.getElementById('acBagDrawer')?.setAttribute('hidden', '');
  renderDirectorModalBody(directorId);
  document.getElementById('acDirectorModal')?.removeAttribute('hidden');
  setShellModalDepth(true);
}

function renderDirectorModalBody(directorId) {
  const dir = getDirector(directorId);
  const pillsEl = document.getElementById('modalDirectorPills');
  const bodyEl = document.getElementById('acDirectorModalBody');
  if (!pillsEl || !bodyEl) return;

  pillsEl.innerHTML = CATALOG.directors
    .map(
      (d) =>
        `<button type="button" class="ac-modal-pill ${d.id === dir.id ? 'is-active' : ''}" data-switch-modal-doc="${escapeHtml(d.id)}">${escapeHtml(d.name)}</button>`
    )
    .join('');

  const boneItems = CATALOG.items.filter((it) => it.category === 'bone');

  bodyEl.innerHTML = `
    <div style="margin-bottom: 18px; border-bottom: 1px solid rgba(0,0,0,0.08); padding-bottom: 16px;">
      <span class="ac-doc-badge">${escapeHtml(dir.badge)}</span>
      <h2 id="modalDirectorName" style="margin: 4px 0; font-size: 28px;">${escapeHtml(dir.name)}院长 <small style="font-size:15px;color:var(--ac-text-muted)">${escapeHtml(dir.kr)} · ${escapeHtml(dir.en)}</small></h2>
      <div style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">${escapeHtml(dir.hospital)} · ${escapeHtml(dir.almaMater)}</div>
      <div style="font-size: 14px; color: var(--ac-text-muted); font-style: italic;">“${escapeHtml(dir.quote)}”</div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-bottom:22px;">
      <div style="padding:14px 16px;border-radius:14px;background:var(--ac-grey-bg);">
        <h4 style="margin:0 0 8px;font-size:13px;color:var(--ac-blue);">毕业院校与执业资质</h4>
        <ul style="margin:0;padding-left:18px;font-size:13px;display:flex;flex-direction:column;gap:6px;">
          ${dir.credentials.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
        </ul>
      </div>
      <div style="padding:14px 16px;border-radius:14px;background:var(--ac-grey-bg);">
        <h4 style="margin:0 0 8px;font-size:13px;color:var(--ac-blue);">核心颌面技术特色</h4>
        <ul style="margin:0;padding-left:18px;font-size:13px;display:flex;flex-direction:column;gap:6px;">
          ${dir.specialties.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
        </ul>
      </div>
    </div>

    <h3 style="margin:0 0 8px;font-size:18px;">${escapeHtml(dir.name)}院长 · 限时 5 折专属报价单</h3>
    ${boneItems
      .map((item) => {
        const p = item.directorPrices[dir.id];
        const sel = isInPlan(item.id, dir.id);
        return `
          <div class="ac-spec-row">
            <div>
              <div class="ac-spec-name">${escapeHtml(item.name)}</div>
              <div class="ac-spec-meta">${escapeHtml(item.subcat)}</div>
            </div>
            <div class="ac-spec-prices">
              <span class="ac-spec-orig tabular">${formatPrice(p.origPrice)}</span>
              <span class="ac-spec-now tabular">${formatPrice(p.price)}</span>
            </div>
            <button type="button" class="ac-add-btn ${sel ? 'is-selected' : ''}" data-toggle-plan="${escapeHtml(item.id)}" data-director-id="${escapeHtml(dir.id)}">
              ${sel ? '已加入' : '+ 加入方案'}
            </button>
          </div>
        `;
      })
      .join('')}
  `;
}

function updateBagUI() {
  const count = state.plan.length;
  const badge = document.getElementById('acBagBadge');
  if (badge) {
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }
  renderBagDrawerBody();
}

function renderBagDrawerBody() {
  const bodyEl = document.getElementById('acBagBody');
  const totalEl = document.getElementById('acBagTotal');
  if (!bodyEl || !totalEl) return;

  const total = state.plan.reduce((s, e) => s + (Number(e.price) || 0), 0);
  totalEl.textContent = formatPrice(Math.round(total * 100) / 100);

  if (state.plan.length === 0) {
    bodyEl.innerHTML = `<div style="padding:48px 12px;text-align:center;color:var(--ac-text-muted);font-size:14px;">心愿方案袋为空。<br />进入任意诊疗馆即可添加项目并一键复制清单。</div>`;
    return;
  }

  bodyEl.innerHTML = state.plan
    .map((entry) => {
      const priceText = entry.priceDisplay || formatPrice(entry.price);
      const sub = [entry.categoryLabel, entry.directorName, entry.subcat, entry.unit].filter(Boolean).join(' · ');
      return `
        <div class="ac-spec-row" style="grid-template-columns:minmax(0,1fr) auto auto;">
          <div>
            <div class="ac-spec-name" style="font-size:15px;">${escapeHtml(entry.name)}</div>
            <div class="ac-spec-meta">${escapeHtml(sub)}</div>
          </div>
          <strong class="tabular">${escapeHtml(priceText)}</strong>
          <button type="button" class="ac-modal-close" data-remove-plan="${escapeHtml(entry.planKey)}" aria-label="移出">×</button>
        </div>
      `;
    })
    .join('');
}

function openBagDrawer() {
  document.getElementById('acDirectorModal')?.setAttribute('hidden', '');
  renderBagDrawerBody();
  document.getElementById('acBagDrawer')?.removeAttribute('hidden');
  setShellModalDepth(true);
}

/* ==========================================================================
   APPLE HOVER FLYOUT & GLOBAL SEARCH CURTAIN
   ========================================================================== */
function openFlyout(key) {
  const cfg = FLYOUT_CONFIG[key];
  const flyout = document.getElementById('acFlyout');
  const inner = document.getElementById('acFlyoutInner');
  const backdrop = document.getElementById('acCurtainBackdrop');
  const shell = document.getElementById('acPageShell');
  if (!cfg || !flyout || !inner) return;

  document.getElementById('acSearchCurtain')?.setAttribute('hidden', '');
  inner.innerHTML = `
    <div class="ac-flyout-grid">
      ${cfg.cols
        .map(
          (col) => `
        <div class="ac-flyout-col">
          <h4>${escapeHtml(col.title)}</h4>
          <ul>
            ${col.links
              .map((l) => {
                if (l.action === 'copy-wechat') return `<li><button type="button" class="ac-gf-link-btn ac-flyout-primary" data-copy-wechat>${escapeHtml(l.label)}</button></li>`;
                if (l.action === 'open-bag') return `<li><button type="button" class="ac-gf-link-btn ac-flyout-primary" data-open-bag>${escapeHtml(l.label)}</button></li>`;
                return `<li><a href="${escapeHtml(l.href)}" class="${l.primary ? 'ac-flyout-primary' : 'ac-flyout-secondary'}" data-flyout-link>${escapeHtml(l.label)}</a></li>`;
              })
              .join('')}
          </ul>
        </div>
      `
        )
        .join('')}
    </div>
  `;
  flyout.hidden = false;
  if (backdrop) backdrop.hidden = false;
  if (shell) shell.classList.add('is-curtain-blur');
}

function closeCurtains() {
  document.getElementById('acFlyout')?.setAttribute('hidden', '');
  document.getElementById('acSearchCurtain')?.setAttribute('hidden', '');
  document.getElementById('acCurtainBackdrop')?.setAttribute('hidden', '');
  document.getElementById('acPageShell')?.classList.remove('is-curtain-blur');
}

function renderGlobalSearchResults(query) {
  const box = document.getElementById('acGlobalSearchResults');
  if (!box) return;
  const q = query.trim().toLowerCase();
  if (!q) {
    box.innerHTML = `
      <div style="font-size:12px;color:var(--ac-text-muted);margin-bottom:8px;">快速直达分馆</div>
      <div class="ac-pill-strip">
        ${CATALOG.categories.map((c) => `<a href="#/${c.key}" class="ac-filter-pill" data-flyout-link>${escapeHtml(c.label)} (${c.count})</a>`).join('')}
      </div>
    `;
    return;
  }

  const hits = CATALOG.items.filter((it) => `${it.name} ${it.subcat} ${it.desc || ''} ${getCategoryMeta(it.category).label}`.toLowerCase().includes(q)).slice(0, 28);
  if (hits.length === 0) {
    box.innerHTML = `<div style="padding:24px 0;color:var(--ac-text-muted)">未找到“${escapeHtml(query)}”相关项目。</div>`;
    return;
  }

  box.innerHTML = hits
    .map((it) => {
      const cat = getCategoryMeta(it.category);
      const priceText = it.priceDisplay || formatPrice(it.price);
      return `
        <div class="ac-search-row">
          <div>
            <div class="ac-search-row-title">${escapeHtml(it.name)}</div>
            <div class="ac-search-row-sub">${escapeHtml(cat.label)} · ${escapeHtml(it.subcat)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <strong class="tabular">${escapeHtml(priceText)}</strong>
            <a href="#/${escapeHtml(it.category)}" class="ac-link" data-flyout-link style="font-size:13px;">前往 ›</a>
          </div>
        </div>
      `;
    })
    .join('');
}

/* ==========================================================================
   EVENTS & INIT
   ========================================================================== */
function bindEvents() {
  window.addEventListener('hashchange', () => {
    closeCurtains();
    closeModals();
    document.getElementById('acMobileMenu')?.setAttribute('hidden', '');
    state.route = parseHashRoute();
    state.activeSubcat = '全部';
    state.subpageQuery = '';
    renderCurrentRoute(true);
  });

  const nav = document.getElementById('acGlobalNav');
  nav?.querySelectorAll('[data-flyout]').forEach((item) => {
    item.addEventListener('mouseenter', () => {
      if (window.innerWidth > 833) openFlyout(item.getAttribute('data-flyout'));
    });
  });
  nav?.addEventListener('mouseleave', () => {
    if (document.getElementById('acSearchCurtain')?.hasAttribute('hidden')) {
      closeCurtains();
    }
  });

  document.getElementById('acSearchOpenBtn')?.addEventListener('click', () => {
    document.getElementById('acFlyout')?.setAttribute('hidden', '');
    const curtain = document.getElementById('acSearchCurtain');
    if (curtain) curtain.hidden = false;
    document.getElementById('acCurtainBackdrop')?.removeAttribute('hidden');
    document.getElementById('acPageShell')?.classList.add('is-curtain-blur');
    const inp = document.getElementById('acGlobalSearchInput');
    renderGlobalSearchResults(inp?.value || '');
    inp?.focus();
  });

  document.getElementById('acGlobalSearchInput')?.addEventListener('input', (e) => {
    renderGlobalSearchResults(e.target.value);
  });

  document.getElementById('acSearchCloseBtn')?.addEventListener('click', closeCurtains);
  document.getElementById('acCurtainBackdrop')?.addEventListener('click', closeCurtains);
  document.getElementById('acModalBackdrop')?.addEventListener('click', closeModals);
  document.getElementById('acBagOpenBtn')?.addEventListener('click', openBagDrawer);
  document.getElementById('footerOpenBagBtn')?.addEventListener('click', openBagDrawer);

  document.getElementById('acMobileMenuBtn')?.addEventListener('click', () => {
    document.getElementById('acMobileMenu')?.removeAttribute('hidden');
  });
  document.getElementById('acMobileMenuCloseBtn')?.addEventListener('click', () => {
    document.getElementById('acMobileMenu')?.setAttribute('hidden', '');
  });

  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-flyout-link]')) {
      closeCurtains();
      return;
    }

    if (e.target.closest('[data-close-modals]')) {
      closeModals();
      return;
    }

    if (e.target.closest('[data-open-bag]')) {
      openBagDrawer();
      return;
    }

    if (e.target.closest('[data-copy-wechat]') || e.target.closest('#footerCopyWechatBtn')) {
      await copyText(CATALOG.brand.wechat);
      showToast(`已复制专属顾问微信：${CATALOG.brand.wechat}`);
      return;
    }

    const openDir = e.target.closest('[data-open-director]');
    if (openDir) {
      openDirectorModal(openDir.getAttribute('data-open-director'));
      return;
    }

    const switchModalDoc = e.target.closest('[data-switch-modal-doc]');
    if (switchModalDoc) {
      const id = switchModalDoc.getAttribute('data-switch-modal-doc');
      state.activeDirectorId = id;
      renderDirectorModalBody(id);
      return;
    }

    const selectDir = e.target.closest('[data-select-director]');
    if (selectDir) {
      state.activeDirectorId = selectDir.getAttribute('data-select-director');
      renderCurrentRoute(false);
      return;
    }

    if (e.target.closest('#toggleBoneMatrixBtn')) {
      state.matrixExpanded = !state.matrixExpanded;
      renderCurrentRoute(false);
      return;
    }

    const subPill = e.target.closest('[data-subcat]');
    if (subPill) {
      state.activeSubcat = subPill.getAttribute('data-subcat');
      renderCurrentRoute(false);
      return;
    }

    const togglePlan = e.target.closest('[data-toggle-plan]');
    if (togglePlan) {
      e.stopPropagation();
      togglePlanItem(togglePlan.getAttribute('data-toggle-plan'), togglePlan.getAttribute('data-director-id'));
      return;
    }

    const removePlan = e.target.closest('[data-remove-plan]');
    if (removePlan) {
      const key = removePlan.getAttribute('data-remove-plan');
      state.plan = state.plan.filter((it) => it.planKey !== key);
      savePlan();
      updateBagUI();
      renderCurrentRoute(false);
      return;
    }

    // Clicking anywhere on a homepage billboard navigates smoothly unless clicking an interactive button/link inside it
    const unitRoute = e.target.closest('[data-unit-route]');
    if (unitRoute && !e.target.closest('a, button')) {
      window.location.hash = unitRoute.getAttribute('data-unit-route');
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'subpageSearchInput') {
      state.subpageQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderCurrentRoute(false);
      const next = document.getElementById('subpageSearchInput');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    }
  });

  document.getElementById('acClearBagBtn')?.addEventListener('click', () => {
    state.plan = [];
    savePlan();
    updateBagUI();
    renderCurrentRoute(false);
    showToast('已清空方案袋');
  });

  document.getElementById('acCopyPlanBtn')?.addEventListener('click', async () => {
    if (state.plan.length === 0) {
      await copyText(CATALOG.brand.wechat);
      showToast(`已复制专属顾问微信：${CATALOG.brand.wechat}`);
      return;
    }
    const total = state.plan.reduce((s, e) => s + (Number(e.price) || 0), 0);
    const lines = [
      `【${CATALOG.brand.cnName} · 心愿方案清单】`,
      ...state.plan.map((e, i) => `${i + 1}. [${e.categoryLabel}] ${e.name}${e.directorName ? ' (' + e.directorName + ')' : ''} — ${e.priceDisplay || formatPrice(e.price)}`),
      `预估参考总计：${formatPrice(Math.round(total * 100) / 100)}`,
      `专属顾问微信号：${CATALOG.brand.wechat}`,
    ];
    await copyText(lines.join('\n'));
    showToast(`已复制 ${state.plan.length} 项清单及顾问微信 ${CATALOG.brand.wechat}`);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCurtains();
      closeModals();
      document.getElementById('acMobileMenu')?.setAttribute('hidden', '');
    }
  });
}

function init() {
  renderCurrentRoute(false);
  updateBagUI();
  bindEvents();
}

init();
