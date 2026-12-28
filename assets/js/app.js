import { SITE_CONFIG } from '../../data/site.js';
import { CATEGORIES, WORKS } from '../../data/works.js';
import { createModelViewer } from './modelViewer.js';
import { createHeroSculpture } from './heroSculpture.js';
import { createBgmEngine } from './bgmEngine.js';

const BGM_STORAGE_KEY = 'fw01-bgm-enabled';

const state = {
  activeCategory: 'all',
  activeChannel: '00', // '00' = standby 3D optical lens gimbal; otherwise work.id
  activeWork: null,
  activeStageTab: 'gallery',
  activeSlideIndex: 0,
  activeViewer: null,
  sculpture: null,
  bgm: null,
  lastFocusedEl: null,
  orbitNorm: 0.34,
  splitNorm: 0.28,
  userOverrideOrbit: false,
  userOverrideSplit: false,
  overrideTimer: null,
  hoverVideoEl: null,
  gaugeAnimId: 0
};

const els = {
  brandName: document.getElementById('brand-name'),
  brandSub: document.getElementById('brand-sub'),
  brandLink: document.getElementById('brand-link'),
  navGithub: document.getElementById('nav-github'),
  btnBgm: document.getElementById('btn-bgm'),
  btnAbout: document.getElementById('btn-about'),
  filterTabs: document.getElementById('filter-tabs'),
  channelStack: document.getElementById('channel-stack'),
  gaugeBay: document.getElementById('gauge-bay'),
  gaugeBayLabel: document.getElementById('gauge-bay-label'),
  gaugeOrbit: document.getElementById('gauge-orbit'),
  gaugeSplit: document.getElementById('gauge-split'),
  ticksOrbit: document.getElementById('ticks-orbit'),
  ticksSplit: document.getElementById('ticks-split'),
  needleOrbit: document.getElementById('needle-orbit'),
  needleSplit: document.getElementById('needle-split'),
  valOrbit: document.getElementById('val-orbit'),
  valSplit: document.getElementById('val-split'),
  oledBay: document.getElementById('oled-bay'),
  sculptureHost: document.getElementById('sculpture-host'),
  heroBio: document.getElementById('hero-bio'),
  heroHint: document.getElementById('hero-hint'),
  oledScreenMedia: document.getElementById('oled-screen-media'),
  owTag: document.getElementById('ow-tag'),
  owTitle: document.getElementById('ow-title'),
  owDesc: document.getElementById('ow-desc'),
  owOpenBtn: document.getElementById('ow-open-btn'),
  footerChannel: document.getElementById('footer-channel'),
  footerColophon: document.getElementById('footer-colophon'),
  aboutModal: document.getElementById('about-modal'),
  aboutBackdrop: document.getElementById('about-backdrop'),
  aboutClose: document.getElementById('about-close'),
  aboutTitle: document.getElementById('about-title'),
  aboutTitleEn: document.getElementById('about-title-en'),
  aboutText: document.getElementById('about-text'),
  aboutDisciplines: document.getElementById('about-disciplines'),
  contactLinks: document.getElementById('contact-links'),
  modal: document.getElementById('work-modal'),
  modalBackdrop: document.getElementById('modal-backdrop'),
  modalClose: document.getElementById('modal-close'),
  modalScrollBody: document.getElementById('modal-scroll-body'),
  modalMeta: document.getElementById('modal-meta'),
  modalStageBar: document.getElementById('modal-stage-bar'),
  modalStageTabs: document.getElementById('modal-stage-tabs'),
  modalMediaHost: document.getElementById('modal-media-host'),
  viewerToolbar: document.getElementById('viewer-toolbar'),
  viewerReset: document.getElementById('viewer-reset'),
  viewerWireframe: document.getElementById('viewer-wireframe'),
  viewerAutorotate: document.getElementById('viewer-autorotate'),
  modalGalleryControls: document.getElementById('modal-gallery-controls'),
  galleryPrev: document.getElementById('gallery-prev'),
  galleryNext: document.getElementById('gallery-next'),
  galleryCaption: document.getElementById('gallery-caption'),
  galleryCounter: document.getElementById('gallery-counter'),
  modalTitle: document.getElementById('modal-title'),
  modalSubtitle: document.getElementById('modal-subtitle'),
  modalActions: document.getElementById('modal-actions'),
  modalOverview: document.getElementById('modal-overview'),
  modalSpecs: document.getElementById('modal-specs'),
  modalTags: document.getElementById('modal-tags')
};

function getAllCategories() {
  const knownIds = new Set(CATEGORIES.map((c) => c.id));
  const extra = [];
  for (const work of WORKS) {
    if (work.category && !knownIds.has(work.category)) {
      knownIds.add(work.category);
      extra.push({
        id: work.category,
        label: work.categoryLabel || work.category,
        labelEn: String(work.category).toUpperCase()
      });
    }
  }
  return [...CATEGORIES, ...extra];
}

function getCategoryCount(categoryId) {
  if (categoryId === 'all') return WORKS.length;
  return WORKS.filter((w) => w.category === categoryId).length;
}

function getVisibleWorks() {
  return state.activeCategory === 'all'
    ? WORKS
    : WORKS.filter((w) => w.category === state.activeCategory);
}

function shortRockerLabel(cat) {
  if (cat.id === 'all') return 'ALL';
  if (cat.id === 'web3d') return 'WEB 3D';
  if (cat.id === 'shader') return 'SHADER';
  if (cat.id === 'solidworks') return 'CAD';
  if (cat.id === 'video') return 'VIDEO';
  if (cat.id === 'design') return 'DESIGN';
  return String(cat.labelEn || cat.label).toUpperCase();
}

/**
 * 构建哑光博朗风格表盘刻度（24 格精密径向刻度 + 0° 归位止点，移除拥挤小数字与红区）
 */
function buildGaugeTicks(groupEl) {
  if (!groupEl) return;
  const ns = 'http://www.w3.org/2000/svg';
  groupEl.innerHTML = '';
  const total = 24;

  for (let i = 0; i <= total; i++) {
    const deg = -135 + (i / total) * 270;
    const rad = ((deg - 90) * Math.PI) / 180;
    const isMajor = i % 6 === 0;
    const isMid = i % 3 === 0 && !isMajor;
    const rOuter = 44.5;
    const rInner = isMajor ? 36.5 : isMid ? 39 : 41.2;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', (60 + Math.cos(rad) * rInner).toFixed(2));
    line.setAttribute('y1', (60 + Math.sin(rad) * rInner).toFixed(2));
    line.setAttribute('x2', (60 + Math.cos(rad) * rOuter).toFixed(2));
    line.setAttribute('y2', (60 + Math.sin(rad) * rOuter).toFixed(2));
    line.setAttribute('stroke', isMajor ? 'rgba(236,232,222,0.88)' : 'rgba(236,232,222,0.28)');
    line.setAttribute('stroke-width', isMajor ? '1.6' : '1');
    line.setAttribute('stroke-linecap', 'round');
    groupEl.appendChild(line);
  }

  // Crisp home-stop pin dot at -135° (0 value)
  const homeRad = ((-135 - 90) * Math.PI) / 180;
  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('cx', (60 + Math.cos(homeRad) * 31.5).toFixed(2));
  dot.setAttribute('cy', (60 + Math.sin(homeRad) * 31.5).toFixed(2));
  dot.setAttribute('r', '1.6');
  dot.setAttribute('fill', 'rgba(236,232,222,0.5)');
  groupEl.appendChild(dot);
}

function applyGaugeDisplay(needleEl, valEl, norm01, text, sliderEl, ariaVal) {
  const deg = -135 + Math.max(0, Math.min(1, norm01)) * 270;
  if (needleEl) {
    needleEl.setAttribute('transform', `rotate(${deg.toFixed(1)} 60 60)`);
  }
  if (valEl) valEl.textContent = text;
  if (sliderEl) sliderEl.setAttribute('aria-valuenow', String(Math.round(ariaVal)));
}

function setOrbitNeedle(deg360) {
  const wrapped = ((deg360 % 360) + 360) % 360;
  const norm = wrapped / 360;
  state.orbitNorm = norm;
  applyGaugeDisplay(
    els.needleOrbit,
    els.valOrbit,
    norm,
    `${String(Math.round(wrapped)).padStart(3, '0')}°`,
    els.gaugeOrbit,
    wrapped
  );
}

function setSplitNeedle(norm01) {
  const clamped = Math.max(0, Math.min(1, norm01));
  state.splitNorm = clamped;
  const pct = Math.round(clamped * 100);
  applyGaugeDisplay(
    els.needleSplit,
    els.valSplit,
    clamped,
    `${String(pct).padStart(3, '0')}%`,
    els.gaugeSplit,
    pct
  );
}

function parkGaugesHonest() {
  if (state.gaugeAnimId) cancelAnimationFrame(state.gaugeAnimId);
  els.gaugeBay.classList.add('is-parked');
  els.gaugeBayLabel.textContent = 'ANALOG GAUGES · CH 00';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    applyGaugeDisplay(els.needleOrbit, els.valOrbit, 0, '---°', els.gaugeOrbit, 0);
    applyGaugeDisplay(els.needleSplit, els.valSplit, 0, '---%', els.gaugeSplit, 0);
    state.orbitNorm = 0;
    state.splitNorm = 0;
    state.gaugeAnimId = 0;
    return;
  }
  const startO = state.orbitNorm;
  const startS = state.splitNorm;
  const t0 = performance.now();
  const dur = 150;
  function step(now) {
    const t = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - t, 3);
    const o = startO * (1 - e);
    const s = startS * (1 - e);
    applyGaugeDisplay(els.needleOrbit, els.valOrbit, o, '---°', els.gaugeOrbit, 0);
    applyGaugeDisplay(els.needleSplit, els.valSplit, s, '---%', els.gaugeSplit, 0);
    if (t < 1) {
      state.gaugeAnimId = requestAnimationFrame(step);
    } else {
      state.orbitNorm = 0;
      state.splitNorm = 0;
      state.gaugeAnimId = 0;
    }
  }
  state.gaugeAnimId = requestAnimationFrame(step);
}

function unparkGauges() {
  if (state.gaugeAnimId) {
    cancelAnimationFrame(state.gaugeAnimId);
    state.gaugeAnimId = 0;
  }
  els.gaugeBay.classList.remove('is-parked');
  els.gaugeBayLabel.textContent = 'ANALOG GAUGES · DRAG';
}

function bindInteractiveGauge(gaugeEl, getNorm, onUserChange, presetSteps) {
  if (!gaugeEl) return;
  let dragging = false;
  let startY = 0;
  let startNorm = 0;
  let moved = false;

  gaugeEl.addEventListener('pointerdown', (e) => {
    if (state.activeChannel !== '00') return;
    dragging = true;
    moved = false;
    startY = e.clientY;
    startNorm = getNorm();
    gaugeEl.setPointerCapture(e.pointerId);
  });

  gaugeEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dy = startY - e.clientY;
    if (Math.abs(dy) > 3) moved = true;
    const next = Math.max(0, Math.min(1, startNorm + dy / 140));
    onUserChange(next);
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    try {
      gaugeEl.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (!moved && Array.isArray(presetSteps) && presetSteps.length) {
      const cur = getNorm();
      const nextPreset = presetSteps.find((p) => p > cur + 0.04) ?? presetSteps[0];
      onUserChange(nextPreset);
    }
  }

  gaugeEl.addEventListener('pointerup', endDrag);
  gaugeEl.addEventListener('pointercancel', endDrag);

  gaugeEl.addEventListener('keydown', (e) => {
    if (state.activeChannel !== '00') return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onUserChange(Math.min(1, getNorm() + 0.08));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onUserChange(Math.max(0, getNorm() - 0.08));
    }
  });
}

function hydrateSiteConfig() {
  if (SITE_CONFIG.pageTitle) document.title = SITE_CONFIG.pageTitle;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && SITE_CONFIG.metaDescription) {
    metaDesc.setAttribute('content', SITE_CONFIG.metaDescription);
  }

  if (els.brandName) els.brandName.textContent = SITE_CONFIG.brand || 'FLIX WANG';
  if (els.brandSub) els.brandSub.textContent = SITE_CONFIG.brandSub || 'UNIT FW-01';
  if (els.heroBio) {
    els.heroBio.innerHTML = '用代码和机械结构，<br />搭几个能摸得到的小世界。';
  }
  if (els.heroHint) {
    els.heroHint.textContent = window.matchMedia('(max-width: 920px)').matches
      ? '拖拽旋转 3D 机构'
      : SITE_CONFIG.heroHint || '';
  }
  if (els.footerColophon) els.footerColophon.textContent = SITE_CONFIG.copyrightYear || '2026';

  if (els.aboutTitle) els.aboutTitle.textContent = SITE_CONFIG.aboutTitle || '';
  if (els.aboutTitleEn) els.aboutTitleEn.textContent = SITE_CONFIG.aboutTitleEn || 'ABOUT · FW-01';
  if (els.aboutText) els.aboutText.textContent = SITE_CONFIG.aboutText || '';

  if (els.aboutDisciplines) {
    els.aboutDisciplines.innerHTML = '';
    for (const item of SITE_CONFIG.disciplines || []) {
      const li = document.createElement('li');
      li.textContent = item;
      els.aboutDisciplines.appendChild(li);
    }
  }

  const validLinks = (SITE_CONFIG.links || []).filter((l) => l && l.href && l.href !== '#');
  const githubLink = validLinks.find((l) => l.label.toLowerCase() === 'github');
  if (githubLink && els.navGithub) {
    els.navGithub.href = githubLink.href;
  } else if (els.navGithub) {
    els.navGithub.hidden = true;
  }

  if (els.contactLinks) {
    els.contactLinks.innerHTML = '';
    for (const link of validLinks) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'contact-link';
      a.href = link.href;
      if (link.external) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      const labelSpan = document.createElement('span');
      labelSpan.className = 'contact-link-label';
      labelSpan.textContent = link.label;
      const handleSpan = document.createElement('span');
      handleSpan.className = 'contact-link-handle';
      handleSpan.textContent = `${link.handle || link.href} ${link.external ? '↗' : ''}`.trim();
      a.append(labelSpan, handleSpan);
      li.appendChild(a);
      els.contactLinks.appendChild(li);
    }
  }
}

function renderFilterBar() {
  const categories = getAllCategories().filter(
    (cat) => cat.id === 'all' || getCategoryCount(cat.id) > 0
  );
  els.filterTabs.innerHTML = '';

  for (const cat of categories) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `rocker${state.activeCategory === cat.id ? ' is-active' : ''}`;
    btn.id = `filter-tab-${cat.id}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(state.activeCategory === cat.id));
    btn.textContent = shortRockerLabel(cat);

    btn.addEventListener('click', () => {
      if (state.activeCategory === cat.id) return;
      state.activeCategory = cat.id;
      const visible = getVisibleWorks();
      if (state.activeChannel !== '00' && !visible.some((w) => w.id === state.activeChannel)) {
        selectChannel('00');
      }
      renderFilterBar();
      renderChannels();
    });

    els.filterTabs.appendChild(btn);
  }
}

function createChannelKey({ id, code, name, sub, isActive, onClick }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `ch-key${isActive ? ' is-active' : ''}`;
  btn.dataset.channel = id;
  btn.setAttribute('role', 'tab');
  btn.setAttribute('aria-selected', String(isActive));

  const copy = document.createElement('div');
  const codeSpan = document.createElement('span');
  codeSpan.className = 'ch-code';
  codeSpan.textContent = code;
  const nameSpan = document.createElement('span');
  nameSpan.className = 'ch-name';
  nameSpan.textContent = name;
  const subSpan = document.createElement('span');
  subSpan.className = 'ch-sub';
  subSpan.textContent = sub;
  copy.append(codeSpan, nameSpan, subSpan);

  const led = document.createElement('span');
  led.className = 'ch-led';
  led.setAttribute('aria-hidden', 'true');

  btn.append(copy, led);
  btn.addEventListener('click', onClick);
  return btn;
}

function renderChannels() {
  els.channelStack.innerHTML = '';

  els.channelStack.appendChild(
    createChannelKey({
      id: '00',
      code: 'CH 00',
      name: '待机 3D',
      sub: 'OPTICAL GIMBAL',
      isActive: state.activeChannel === '00',
      onClick: () => selectChannel('00')
    })
  );

  const visibleWorks = getVisibleWorks();
  visibleWorks.forEach((work) => {
    // Consistent uppercase hardware metadata matching readout bar
    const subLabel =
      work.category === 'solidworks'
        ? 'SOLIDWORKS · 3D · VIDEO'
        : work.category === 'design'
        ? work.formatBadge || 'BRAND · DESIGN'
        : work.category === 'shader'
        ? work.formatBadge || 'WEBGL 2D · SHADER'
        : work.category === 'video'
        ? 'MOTION · VIDEO'
        : work.formatBadge && !work.formatBadge.includes('THREE.JS')
        ? work.formatBadge
        : work.video
        ? 'WEB 3D · VIDEO'
        : 'WEB 3D';
    els.channelStack.appendChild(
      createChannelKey({
        id: work.id,
        code: `CH ${work.index || '01'}`,
        name: work.title,
        sub: subLabel,
        isActive: state.activeChannel === work.id,
        onClick: () => selectChannel(work.id)
      })
    );
  });

  const activeKey = els.channelStack.querySelector('.ch-key.is-active');
  if (activeKey && typeof activeKey.scrollIntoView === 'function') {
    activeKey.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function attachHoverPreview(hostEl, work) {
  if (!work || !work.video || work.video.type !== 'local' || !work.video.src) return;
  if (!window.matchMedia('(hover: hover)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let videoEl = null;
  let badgeEl = null;
  let hovered = false;

  hostEl.onmouseenter = () => {
    hovered = true;
    if (!videoEl) {
      videoEl = document.createElement('video');
      videoEl.className = 'specimen-hover-video';
      videoEl.muted = true;
      videoEl.loop = true;
      videoEl.playsInline = true;
      videoEl.preload = 'none';
      videoEl.setAttribute('aria-hidden', 'true');
      videoEl.src = work.video.src;
      videoEl.addEventListener('canplay', () => {
        if (hovered && videoEl) {
          videoEl.classList.add('is-visible');
          if (badgeEl) badgeEl.classList.add('is-visible');
          videoEl.play().catch(() => {});
        }
      });
      hostEl.appendChild(videoEl);
      state.hoverVideoEl = videoEl;

      badgeEl = document.createElement('span');
      badgeEl.className = 'specimen-preview-indicator';
      badgeEl.setAttribute('aria-hidden', 'true');
      badgeEl.textContent = 'PREVIEW';
      hostEl.appendChild(badgeEl);
    } else {
      if (videoEl.readyState >= 2) {
        videoEl.classList.add('is-visible');
        if (badgeEl) badgeEl.classList.add('is-visible');
      }
      videoEl.play().catch(() => {});
    }
  };

  hostEl.onmouseleave = () => {
    hovered = false;
    if (videoEl) {
      videoEl.classList.remove('is-visible');
      videoEl.pause();
    }
    if (badgeEl) badgeEl.classList.remove('is-visible');
  };
}

function cleanupHoverPreview() {
  if (state.hoverVideoEl) {
    state.hoverVideoEl.pause();
    state.hoverVideoEl.removeAttribute('src');
    state.hoverVideoEl.load();
    state.hoverVideoEl = null;
  }
  els.oledScreenMedia.onmouseenter = null;
  els.oledScreenMedia.onmouseleave = null;
}

function selectChannel(chId) {
  state.activeChannel = chId;
  cleanupHoverPreview();

  if (chId === '00') {
    els.oledBay.classList.remove('has-work');
    els.footerChannel.textContent = 'CH 00 / OPTICAL GIMBAL';
    state.userOverrideOrbit = false;
    state.userOverrideSplit = false;
    unparkGauges();
    if (state.sculpture && els.modal.hidden && els.aboutModal.hidden) {
      state.sculpture.resume();
    }
    renderChannels();
    return;
  }

  const work = WORKS.find((w) => w.id === chId);
  if (!work) {
    selectChannel('00');
    return;
  }

  if (state.sculpture) state.sculpture.pause();
  parkGaugesHonest();

  els.oledScreenMedia.innerHTML = '';
  const frame = document.createElement('div');
  frame.className = 'oled-media-frame';
  const img = document.createElement('img');
  img.src = work.cover;
  img.alt = `${work.title} — ${work.subtitle || work.categoryLabel || ''}`;
  frame.appendChild(img);
  els.oledScreenMedia.appendChild(frame);
  attachHoverPreview(frame, work);

  els.owTag.textContent = `CH ${work.index || '01'} · ${work.formatBadge || work.categoryLabel}`;
  els.owTitle.textContent = work.title;
  els.owDesc.textContent = work.summary || '';
  els.footerChannel.textContent = `CH ${work.index || '01'} / ${work.title}`;
  els.oledBay.classList.add('has-work');

  renderChannels();
}

function openAboutModal() {
  if (!els.aboutModal.hidden) return;
  state.lastFocusedEl = document.activeElement;
  if (state.sculpture) state.sculpture.pause();
  els.aboutModal.hidden = false;
  els.aboutClose.focus();
}

function closeAboutModal() {
  if (els.aboutModal.hidden) return;
  els.aboutModal.hidden = true;
  if (state.sculpture && state.activeChannel === '00' && els.modal.hidden) {
    state.sculpture.resume();
  }
  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
    state.lastFocusedEl.focus();
    state.lastFocusedEl = null;
  }
}

/* ==========================================================================
   Unified Work Detail Modal (preserved IDs & dynamic non-redundant CTAs)
   ========================================================================== */
function createFallbackPlate(work) {
  const plate = document.createElement('div');
  plate.style.cssText =
    'width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:8px;color:#ece8de;font-family:var(--font-mono);font-size:0.8rem;';
  plate.textContent = `${work.index || '00'} · ${work.title || 'Untitled Work'}`;
  return plate;
}

function cleanupActiveMedia() {
  if (state.activeViewer) {
    state.activeViewer.dispose();
    state.activeViewer = null;
  }
  const videoEl = els.modalMediaHost.querySelector('video');
  if (videoEl) {
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
  }
  const iframeEl = els.modalMediaHost.querySelector('iframe');
  if (iframeEl) iframeEl.src = 'about:blank';

  if (state.bgm) state.bgm.setDucked(false);
  els.modalMediaHost.innerHTML = '';
  els.viewerToolbar.hidden = true;
  els.modalGalleryControls.hidden = true;
  els.viewerWireframe.setAttribute('aria-pressed', 'false');
  els.viewerAutorotate.setAttribute('aria-pressed', 'false');
}

function getSlidesForWork(work) {
  if (Array.isArray(work.gallery) && work.gallery.length > 0) return work.gallery;
  if (work.cover) return [{ src: work.cover, caption: work.title }];
  return [];
}

function getAvailableStageTabs(work) {
  const tabs = [];
  const hasSlides = getSlidesForWork(work).length > 0;
  const galleryTab = {
    id: 'gallery',
    label: work.category === 'solidworks' ? '渲染图集 · RENDERS' : '画面预览 · PREVIEW'
  };
  const videoTab =
    work.video && work.video.src
      ? { id: 'video', label: work.video.tabLabel || '演示视频 · VIDEO' }
      : null;
  const modelTab =
    work.model3d && work.model3d.src
      ? { id: 'model3d', label: '3D 模型预览 · 3D VIEW' }
      : null;

  if (work.category === 'video') {
    if (videoTab) tabs.push(videoTab);
    if (hasSlides) tabs.push(galleryTab);
    if (modelTab) tabs.push(modelTab);
  } else {
    if (hasSlides) tabs.push(galleryTab);
    if (videoTab) tabs.push(videoTab);
    if (modelTab) tabs.push(modelTab);
  }
  if (tabs.length === 0) tabs.push({ id: 'gallery', label: '画面预览 · PREVIEW' });
  return tabs;
}

function renderModalActions(work, tabs) {
  els.modalActions.innerHTML = '';
  for (const action of work.actions || []) {
    // Hide stage-switching CTA when user is already viewing that exact tab (zero redundancy)
    if (action.stageTab && action.stageTab === state.activeStageTab) continue;

    if (action.stageTab) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = action.primary ? 'btn-primary' : 'btn-secondary';
      btn.textContent = action.label;
      btn.addEventListener('click', () => {
        if (state.activeStageTab !== action.stageTab) {
          state.activeStageTab = action.stageTab;
          renderStageTabs(tabs);
          renderModalActions(work, tabs);
          renderModalStage();
        }
        els.modalScrollBody.scrollTo({ top: 0, behavior: 'smooth' });
      });
      els.modalActions.appendChild(btn);
      continue;
    }

    const a = document.createElement('a');
    a.className = action.primary ? 'btn-primary' : 'btn-secondary';
    a.href = action.href;
    const isInternalWork = action.href.startsWith('#work=');
    if (isInternalWork) {
      a.textContent = `${action.label} →`;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        openWorkModal(decodeURIComponent(action.href.slice('#work='.length)));
      });
    } else {
      if (action.external) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.textContent = `${action.label} ↗`;
    }
    els.modalActions.appendChild(a);
  }
}

function renderModalStage() {
  const work = state.activeWork;
  if (!work) return;
  cleanupActiveMedia();

  const tabId = state.activeStageTab;

  if (tabId === 'video' && work.video && work.video.src) {
    if (work.video.type === 'embed') {
      const iframe = document.createElement('iframe');
      iframe.src = work.video.src;
      iframe.title = `${work.title} 视频播放`;
      iframe.allowFullscreen = true;
      iframe.setAttribute(
        'allow',
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'
      );
      els.modalMediaHost.appendChild(iframe);
    } else {
      const video = document.createElement('video');
      video.src = work.video.src;
      if (work.video.poster || work.cover) video.poster = work.video.poster || work.cover;
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      const syncVideoDuck = () => {
        if (!state.bgm) return;
        const audible = !video.paused && !video.ended && !video.muted && video.volume > 0;
        state.bgm.setDucked(audible);
      };
      video.addEventListener('play', syncVideoDuck);
      video.addEventListener('pause', syncVideoDuck);
      video.addEventListener('ended', syncVideoDuck);
      video.addEventListener('volumechange', syncVideoDuck);
      els.modalMediaHost.appendChild(video);
    }
    return;
  }

  if (tabId === 'model3d' && work.model3d && work.model3d.src) {
    state.activeViewer = createModelViewer(els.modalMediaHost, work.model3d);
    els.viewerToolbar.hidden = false;
    return;
  }

  const slides = getSlidesForWork(work);
  if (slides.length === 0) {
    els.modalMediaHost.appendChild(createFallbackPlate(work));
    return;
  }

  const safeIdx = ((state.activeSlideIndex % slides.length) + slides.length) % slides.length;
  state.activeSlideIndex = safeIdx;
  const slide = slides[safeIdx];

  const img = document.createElement('img');
  img.src = slide.src;
  img.alt = slide.caption || work.title;
  img.addEventListener('error', () => {
    if (img.parentElement) img.replaceWith(createFallbackPlate(work));
  });
  els.modalMediaHost.appendChild(img);

  if (slides.length > 1 || slide.caption) {
    els.modalGalleryControls.hidden = false;
    els.galleryCaption.textContent = slide.caption || '';
    els.galleryCounter.textContent = `${safeIdx + 1} / ${slides.length}`;
    els.galleryPrev.hidden = slides.length <= 1;
    els.galleryNext.hidden = slides.length <= 1;
  }
}

function renderStageTabs(tabs) {
  els.modalStageTabs.innerHTML = '';
  if (tabs.length <= 1) {
    els.modalStageBar.hidden = true;
    return;
  }
  els.modalStageBar.hidden = false;
  for (const tab of tabs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `stage-tab-btn${state.activeStageTab === tab.id ? ' is-active' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(state.activeStageTab === tab.id));
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      if (state.activeStageTab === tab.id) return;
      state.activeStageTab = tab.id;
      renderStageTabs(tabs);
      if (state.activeWork) renderModalActions(state.activeWork, tabs);
      renderModalStage();
    });
    els.modalStageTabs.appendChild(btn);
  }
}

function openWorkModal(workId, { updateHash = true, initialStageTab = null } = {}) {
  const work = WORKS.find((w) => w.id === workId);
  if (!work) return;

  if (els.modal.hidden) state.lastFocusedEl = document.activeElement;
  if (state.sculpture) state.sculpture.pause();
  state.activeWork = work;
  state.activeSlideIndex = 0;

  const tabs = getAvailableStageTabs(work);
  state.activeStageTab =
    initialStageTab && tabs.some((t) => t.id === initialStageTab) ? initialStageTab : tabs[0].id;

  els.modalMeta.innerHTML = '';
  const idxStrong = document.createElement('strong');
  idxStrong.textContent = `CH ${work.index || '01'}`;
  const sep1 = document.createElement('span');
  sep1.textContent = '/';
  const badgeSpan = document.createElement('span');
  badgeSpan.textContent = work.formatBadge || work.categoryLabel || '';
  const sep2 = document.createElement('span');
  sep2.textContent = '·';
  const yearSpan = document.createElement('span');
  yearSpan.textContent = work.year || '';
  els.modalMeta.append(idxStrong, sep1, badgeSpan, sep2, yearSpan);

  els.modalTitle.textContent = work.title || '';
  els.modalSubtitle.textContent = work.subtitle || '';

  renderModalActions(work, tabs);

  els.modalOverview.innerHTML = '';
  const paragraphs =
    Array.isArray(work.overview) && work.overview.length > 0
      ? work.overview
      : work.summary
      ? [work.summary]
      : [];
  for (const text of paragraphs) {
    const p = document.createElement('p');
    p.textContent = text;
    els.modalOverview.appendChild(p);
  }

  els.modalSpecs.innerHTML = '';
  for (const spec of work.specs || []) {
    const row = document.createElement('div');
    row.className = 'spec-row';
    const dt = document.createElement('dt');
    dt.textContent = spec.label;
    const dd = document.createElement('dd');
    dd.textContent = spec.value;
    row.append(dt, dd);
    els.modalSpecs.appendChild(row);
  }

  els.modalTags.innerHTML = '';
  for (const tag of work.tags || []) {
    const li = document.createElement('li');
    li.className = 'work-tag-chip';
    li.textContent = tag;
    els.modalTags.appendChild(li);
  }

  els.modal.hidden = false;
  els.modalScrollBody.scrollTop = 0;

  renderStageTabs(tabs);
  renderModalStage();

  if (updateHash) {
    history.replaceState(null, '', `#work=${encodeURIComponent(work.id)}`);
  }

  els.modalClose.focus();
}

function closeWorkModal({ updateHash = true } = {}) {
  if (els.modal.hidden) return;
  cleanupActiveMedia();
  els.modal.hidden = true;
  state.activeWork = null;

  if (updateHash && window.location.hash.startsWith('#work=')) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  if (state.sculpture && state.activeChannel === '00' && els.aboutModal.hidden) {
    state.sculpture.resume();
  }

  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
    state.lastFocusedEl.focus();
    state.lastFocusedEl = null;
  }
}

function syncFromHash() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#work=')) {
    const id = decodeURIComponent(hash.slice('#work='.length));
    if (WORKS.some((w) => w.id === id)) {
      if (state.activeChannel !== id) selectChannel(id);
      if (!state.activeWork || state.activeWork.id !== id) {
        openWorkModal(id, { updateHash: false });
      }
      return;
    }
  }
  closeWorkModal({ updateHash: false });
}

function syncBgmButton(playing) {
  if (!els.btnBgm) return;
  const isOn = Boolean(playing);
  els.btnBgm.setAttribute('aria-pressed', String(isOn));
  els.btnBgm.setAttribute('aria-label', isOn ? '关闭背景音乐 (快捷键 M)' : '开启背景音乐 (快捷键 M)');
  const trackName = SITE_CONFIG.bgm?.title || 'FW-01 AMBIENT';
  els.btnBgm.title = isOn ? `正在播放：${trackName} · 点击关闭 (M)` : `背景音乐开关 (快捷键 M)`;
}

function saveBgmPreference(enabled) {
  try {
    localStorage.setItem(BGM_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // ignore storage errors in private mode
  }
}

function readBgmPreference() {
  try {
    return localStorage.getItem(BGM_STORAGE_KEY);
  } catch {
    return null;
  }
}

async function handleToggleBgm() {
  if (!state.bgm) return;
  const playing = await state.bgm.toggle();
  syncBgmButton(playing);
  saveBgmPreference(playing);
}

function initBgm() {
  state.bgm = createBgmEngine(SITE_CONFIG.bgm || {});
  syncBgmButton(false);

  // If the visitor previously left BGM on, resume smoothly on their first gesture
  if (readBgmPreference() === 'on') {
    const resumeOnGesture = async (e) => {
      window.removeEventListener('pointerdown', resumeOnGesture, true);
      window.removeEventListener('keydown', resumeOnGesture, true);
      if (e.target && els.btnBgm && els.btnBgm.contains(e.target)) return;
      if (e.type === 'keydown' && (e.key === 'm' || e.key === 'M')) return;
      if (state.bgm && !state.bgm.isPlaying()) {
        const playing = await state.bgm.play();
        syncBgmButton(playing);
      }
    };
    window.addEventListener('pointerdown', resumeOnGesture, true);
    window.addEventListener('keydown', resumeOnGesture, true);
  }
}

function bindEvents() {
  els.brandLink.addEventListener('click', (e) => {
    e.preventDefault();
    selectChannel('00');
  });

  els.owOpenBtn.addEventListener('click', () => {
    if (state.activeChannel !== '00') openWorkModal(state.activeChannel);
  });

  els.oledScreenMedia.addEventListener('click', () => {
    if (state.activeChannel !== '00') openWorkModal(state.activeChannel);
  });

  els.oledScreenMedia.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && state.activeChannel !== '00') {
      e.preventDefault();
      openWorkModal(state.activeChannel);
    }
  });

  if (els.btnBgm) {
    els.btnBgm.addEventListener('click', handleToggleBgm);
  }

  els.btnAbout.addEventListener('click', openAboutModal);
  els.aboutClose.addEventListener('click', closeAboutModal);
  els.aboutBackdrop.addEventListener('click', closeAboutModal);

  els.modalClose.addEventListener('click', () => closeWorkModal());
  els.modalBackdrop.addEventListener('click', () => closeWorkModal());

  els.galleryPrev.addEventListener('click', () => {
    if (!state.activeWork) return;
    state.activeSlideIndex -= 1;
    renderModalStage();
  });

  els.galleryNext.addEventListener('click', () => {
    if (!state.activeWork) return;
    state.activeSlideIndex += 1;
    renderModalStage();
  });

  els.viewerReset.addEventListener('click', () => {
    if (state.activeViewer) state.activeViewer.resetView();
  });

  els.viewerWireframe.addEventListener('click', () => {
    if (!state.activeViewer) return;
    const active = state.activeViewer.toggleWireframe();
    els.viewerWireframe.setAttribute('aria-pressed', String(active));
  });

  els.viewerAutorotate.addEventListener('click', () => {
    if (!state.activeViewer) return;
    const active = state.activeViewer.toggleAutoRotate();
    els.viewerAutorotate.setAttribute('aria-pressed', String(active));
  });

  window.addEventListener('resize', () => {
    if (els.heroHint) {
      els.heroHint.textContent = window.matchMedia('(max-width: 920px)').matches
        ? '拖拽旋转 3D 机构'
        : SITE_CONFIG.heroHint || '';
    }
  });

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable;
    if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'm' || e.key === 'M')) {
      e.preventDefault();
      handleToggleBgm();
      return;
    }

    if (!els.modal.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWorkModal();
      } else if (e.key === 'ArrowLeft' && state.activeStageTab === 'gallery') {
        const slides = state.activeWork ? getSlidesForWork(state.activeWork) : [];
        if (slides.length > 1) {
          state.activeSlideIndex -= 1;
          renderModalStage();
        }
      } else if (e.key === 'ArrowRight' && state.activeStageTab === 'gallery') {
        const slides = state.activeWork ? getSlidesForWork(state.activeWork) : [];
        if (slides.length > 1) {
          state.activeSlideIndex += 1;
          renderModalStage();
        }
      }
      return;
    }

    if (!els.aboutModal.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAboutModal();
      }
      return;
    }

    if (e.key === '0') {
      selectChannel('00');
    } else if (/^[1-9]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      const list = getVisibleWorks();
      if (list[idx]) selectChannel(list[idx].id);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const ids = ['00', ...getVisibleWorks().map((w) => w.id)];
      const cur = ids.indexOf(state.activeChannel);
      const nextIdx =
        e.key === 'ArrowDown' ? (cur + 1) % ids.length : (cur - 1 + ids.length) % ids.length;
      if (document.activeElement?.getAttribute('role') !== 'slider') {
        e.preventDefault();
        selectChannel(ids[nextIdx]);
      }
    }
  });

  window.addEventListener('hashchange', syncFromHash);
}

function init() {
  buildGaugeTicks(els.ticksOrbit);
  buildGaugeTicks(els.ticksSplit);
  hydrateSiteConfig();
  initBgm();
  renderFilterBar();
  renderChannels();
  bindEvents();

  try {
    state.sculpture = createHeroSculpture(els.sculptureHost, {
      onTelemetry({ azimuthDeg, splitNorm }) {
        if (state.activeChannel !== '00') return;
        if (!state.userOverrideOrbit) setOrbitNeedle(azimuthDeg);
        if (!state.userOverrideSplit) setSplitNeedle(splitNorm);
      }
    });
  } catch (err) {
    console.error('[heroSculpture]', err);
  }

  bindInteractiveGauge(
    els.gaugeOrbit,
    () => state.orbitNorm,
    (norm) => {
      state.userOverrideOrbit = true;
      setOrbitNeedle(norm * 360);
      if (state.sculpture) state.sculpture.setOrbitDrive(norm);
      if (state.overrideTimer) clearTimeout(state.overrideTimer);
      state.overrideTimer = setTimeout(() => {
        state.userOverrideOrbit = false;
      }, 2200);
    },
    [0.15, 0.42, 0.68, 0.92]
  );

  bindInteractiveGauge(
    els.gaugeSplit,
    () => state.splitNorm,
    (norm) => {
      state.userOverrideSplit = true;
      setSplitNeedle(norm);
      if (state.sculpture) state.sculpture.setSplitTarget(norm);
      if (state.overrideTimer) clearTimeout(state.overrideTimer);
      state.overrideTimer = setTimeout(() => {
        state.userOverrideSplit = false;
      }, 2600);
    },
    [0.08, 0.36, 0.68, 0.94]
  );

  setOrbitNeedle(128);
  setSplitNeedle(0.38);

  syncFromHash();
}

init();
