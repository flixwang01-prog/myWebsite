import { SITE_CONFIG } from '../../data/site.js';
import { CATEGORIES, WORKS } from '../../data/works.js';
import { createModelViewer } from './modelViewer.js';
import { initDraftingInstrument, attachSpecimenHoverVideo } from './draftingMotion.js';

const state = {
  activeCategory: 'all',
  activeWork: null,
  activeStageTab: 'gallery',
  activeSlideIndex: 0,
  activeViewer: null,
  lastFocusedEl: null
};

const els = {
  brandName: document.getElementById('brand-name'),
  brandSub: document.getElementById('brand-sub'),
  navGithub: document.getElementById('nav-github'),
  heroEyebrow: document.getElementById('hero-eyebrow'),
  heroTitle: document.getElementById('hero-title'),
  heroSubtitle: document.getElementById('hero-subtitle'),
  heroBio: document.getElementById('hero-bio'),
  archiveCount: document.getElementById('archive-count'),
  filterTabs: document.getElementById('filter-tabs'),
  filterDescription: document.getElementById('filter-description'),
  galleryGrid: document.getElementById('gallery-grid'),
  emptyState: document.getElementById('empty-state'),
  aboutTitle: document.getElementById('about-title'),
  aboutTitleEn: document.getElementById('about-title-en'),
  aboutText: document.getElementById('about-text'),
  aboutDisciplines: document.getElementById('about-disciplines'),
  contactLinks: document.getElementById('contact-links'),
  footerColophon: document.getElementById('footer-colophon'),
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
  const extraCategories = [];
  for (const work of WORKS) {
    if (work.category && !knownIds.has(work.category)) {
      knownIds.add(work.category);
      extraCategories.push({
        id: work.category,
        label: work.categoryLabel || work.category,
        labelEn: String(work.category).toUpperCase(),
        description: `已归档的 ${work.categoryLabel || work.category} 作品`
      });
    }
  }
  return [...CATEGORIES, ...extraCategories];
}

function getCategoryCount(categoryId) {
  if (categoryId === 'all') return WORKS.length;
  return WORKS.filter((w) => w.category === categoryId).length;
}

function createFallbackPlate(work) {
  const plate = document.createElement('div');
  plate.className = 'cover-fallback';

  const code = document.createElement('span');
  code.className = 'cover-fallback-code';
  code.textContent = `${work.index || '00'} · ${work.formatBadge || work.categoryLabel || 'ARCHIVE'}`;

  const title = document.createElement('span');
  title.className = 'cover-fallback-name';
  title.textContent = work.title || 'Untitled Work';

  plate.append(code, title);
  return plate;
}

function createCoverMediaElement(work) {
  if (!work.cover) {
    return createFallbackPlate(work);
  }
  const img = document.createElement('img');
  img.src = work.cover;
  img.alt = `${work.title} — ${work.subtitle || work.categoryLabel || '作品封面'}`;
  img.loading = 'lazy';
  img.addEventListener('error', () => {
    const parent = img.parentElement;
    if (parent) {
      img.replaceWith(createFallbackPlate(work));
    }
  });
  return img;
}

function hydrateSiteConfig() {
  if (SITE_CONFIG.pageTitle) document.title = SITE_CONFIG.pageTitle;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && SITE_CONFIG.metaDescription) {
    metaDesc.setAttribute('content', SITE_CONFIG.metaDescription);
  }

  els.brandName.textContent = SITE_CONFIG.brand || 'FLIX WANG';
  els.brandSub.textContent = SITE_CONFIG.brandSub || 'OPTICAL DRAFTING ARCHIVE';
  if (els.heroEyebrow) {
    els.heroEyebrow.textContent = SITE_CONFIG.heroEyebrow || 'INSTRUMENT SHEET · SERIES 2026';
  }
  els.heroTitle.textContent = SITE_CONFIG.heroTitle || '';
  els.heroSubtitle.textContent = SITE_CONFIG.heroSubtitle || '';
  els.heroBio.textContent = SITE_CONFIG.heroBio || '';

  const paddedTotal = String(WORKS.length).padStart(2, '0');
  els.archiveCount.textContent = `${paddedTotal} 件作品`;

  els.aboutTitle.textContent = SITE_CONFIG.aboutTitle || '';
  els.aboutTitleEn.textContent = SITE_CONFIG.aboutTitleEn || 'ABOUT';
  els.aboutText.textContent = SITE_CONFIG.aboutText || '';

  els.aboutDisciplines.innerHTML = '';
  for (const item of SITE_CONFIG.disciplines || []) {
    const li = document.createElement('li');
    li.textContent = item;
    els.aboutDisciplines.appendChild(li);
  }

  els.contactLinks.innerHTML = '';
  const validLinks = (SITE_CONFIG.links || []).filter(
    (link) => link && link.href && link.href !== '#'
  );
  const githubLink = validLinks.find((l) => l.label.toLowerCase() === 'github');
  if (githubLink && els.navGithub) {
    els.navGithub.href = githubLink.href;
  } else if (els.navGithub) {
    els.navGithub.hidden = true;
  }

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

  els.footerColophon.textContent = `© ${SITE_CONFIG.copyrightYear || '2026'} ${
    SITE_CONFIG.brand || 'FLIX WANG'
  } · STUDIO ARCHIVE`;
}

function renderFilterBar() {
  const categories = getAllCategories().filter(
    (cat) => cat.id === 'all' || getCategoryCount(cat.id) > 0
  );
  els.filterTabs.innerHTML = '';

  for (const cat of categories) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-tab${state.activeCategory === cat.id ? ' is-active' : ''}`;
    btn.id = `filter-tab-${cat.id}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(state.activeCategory === cat.id));

    const labelSpan = document.createElement('span');
    labelSpan.textContent = cat.label;

    const countSpan = document.createElement('span');
    countSpan.className = 'filter-tab-count';
    countSpan.textContent = `(${getCategoryCount(cat.id)})`;

    btn.append(labelSpan, countSpan);
    btn.addEventListener('click', () => {
      if (state.activeCategory === cat.id) return;
      state.activeCategory = cat.id;
      renderFilterBar();
      renderGallery();
    });

    els.filterTabs.appendChild(btn);
  }

  const currentCat = categories.find((c) => c.id === state.activeCategory) || categories[0];
  if (state.activeCategory === 'all') {
    els.filterDescription.hidden = true;
    els.filterDescription.textContent = '';
  } else {
    els.filterDescription.hidden = false;
    els.filterDescription.textContent = currentCat ? currentCat.description || '' : '';
  }
}

function buildSingleWorkSpread(work, indexLabel) {
  const article = document.createElement('article');
  article.className = 'spread-card';
  article.dataset.workId = work.id;

  const media = document.createElement('div');
  media.className = 'specimen-media';
  media.tabIndex = 0;
  media.setAttribute('role', 'button');
  media.setAttribute('aria-label', `查看 ${work.title} 作品详情`);
  media.appendChild(createCoverMediaElement(work));
  attachSpecimenHoverVideo(media, work);
  media.addEventListener('click', () => openWorkModal(work.id));
  media.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openWorkModal(work.id);
    }
  });

  const body = document.createElement('div');
  body.className = 'spread-body';

  const topGroup = document.createElement('div');

  const metaRow = document.createElement('div');
  metaRow.className = 'specimen-meta-row';
  const idxSpan = document.createElement('span');
  idxSpan.className = 'specimen-index';
  idxSpan.textContent = `${work.index || indexLabel} / ${work.formatBadge || work.categoryLabel}`;
  const yearSpan = document.createElement('span');
  yearSpan.textContent = work.year || '';
  metaRow.append(idxSpan, yearSpan);

  const title = document.createElement('h3');
  title.className = 'spread-title';
  title.textContent = work.title;
  title.addEventListener('click', () => openWorkModal(work.id));

  const subtitle = document.createElement('p');
  subtitle.className = 'spread-subtitle';
  subtitle.textContent = work.subtitle || work.categoryLabel || '';

  const summary = document.createElement('p');
  summary.className = 'spread-summary';
  summary.textContent = work.summary || '';

  topGroup.append(metaRow, title, subtitle, summary);

  const actionsRow = document.createElement('div');
  actionsRow.className = 'spread-actions';

  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.className = 'btn-primary';
  detailBtn.textContent = '检视档案';
  detailBtn.addEventListener('click', () => openWorkModal(work.id));
  actionsRow.appendChild(detailBtn);

  const primaryAction = (work.actions || []).find((a) => a.primary) || (work.actions || [])[0];
  if (primaryAction) {
    if (primaryAction.stageTab) {
      const tabBtn = document.createElement('button');
      tabBtn.type = 'button';
      tabBtn.className = 'btn-secondary';
      tabBtn.textContent = primaryAction.label;
      tabBtn.addEventListener('click', () =>
        openWorkModal(work.id, { initialStageTab: primaryAction.stageTab })
      );
      actionsRow.appendChild(tabBtn);
    } else {
      const launchLink = document.createElement('a');
      launchLink.className = 'btn-secondary';
      launchLink.href = primaryAction.href;
      const isInternalWork = primaryAction.href.startsWith('#work=');
      launchLink.textContent = `${primaryAction.label} ${isInternalWork ? '→' : '↗'}`;
      if (isInternalWork) {
        launchLink.addEventListener('click', (e) => {
          e.preventDefault();
          openWorkModal(decodeURIComponent(primaryAction.href.slice('#work='.length)));
        });
      } else if (primaryAction.external) {
        launchLink.target = '_blank';
        launchLink.rel = 'noopener noreferrer';
      }
      actionsRow.appendChild(launchLink);
    }
  }

  body.append(topGroup, actionsRow);
  article.append(media, body);
  return article;
}

function buildSpecimenCard(work, indexLabel) {
  const article = document.createElement('article');
  article.className = 'specimen-card';
  article.tabIndex = 0;
  article.dataset.workId = work.id;
  article.setAttribute('role', 'button');
  article.setAttribute('aria-label', `打开 ${work.title} 档案详情`);

  article.addEventListener('click', () => openWorkModal(work.id));
  article.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openWorkModal(work.id);
    }
  });

  const metaRow = document.createElement('div');
  metaRow.className = 'specimen-meta-row';
  const idxSpan = document.createElement('span');
  idxSpan.className = 'specimen-index';
  idxSpan.textContent = `${work.index || indexLabel} / ${work.formatBadge || work.categoryLabel}`;
  const yearSpan = document.createElement('span');
  yearSpan.textContent = work.year || '';
  metaRow.append(idxSpan, yearSpan);

  const media = document.createElement('div');
  media.className = 'specimen-media';
  media.appendChild(createCoverMediaElement(work));
  attachSpecimenHoverVideo(media, work);

  const title = document.createElement('h3');
  title.className = 'specimen-title';
  title.textContent = work.title;

  const subtitle = document.createElement('p');
  subtitle.className = 'specimen-subtitle';
  subtitle.textContent = work.subtitle || '';

  const summary = document.createElement('p');
  summary.className = 'specimen-summary';
  summary.textContent = work.summary || '';

  const cta = document.createElement('span');
  cta.className = 'specimen-cta';
  cta.textContent = '检视档案 →';

  article.append(metaRow, media, title, subtitle, summary, cta);
  return article;
}

function renderEmptyState(categoryId) {
  const categories = getAllCategories();
  const cat = categories.find((c) => c.id === categoryId) || {};

  els.emptyState.innerHTML = '';
  const inner = document.createElement('div');
  inner.className = 'empty-state-inner';

  const indexP = document.createElement('p');
  indexP.className = 'empty-index';
  indexP.textContent = `00 · ${cat.emptySubtitle || cat.labelEn || 'CURATING'}`;

  const titleH3 = document.createElement('h3');
  titleH3.className = 'empty-title';
  titleH3.textContent = cat.emptyTitle || `${cat.label || '当前分类'} 作品筹备中`;

  const noteP = document.createElement('p');
  noteP.className = 'empty-note';
  noteP.textContent = cat.emptyNote || '作品正在整理与归档中，敬请期待后续更新。';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'btn-secondary';
  backBtn.textContent = '浏览全部已收录作品';
  backBtn.addEventListener('click', () => {
    state.activeCategory = 'all';
    renderFilterBar();
    renderGallery();
  });

  inner.append(indexP, titleH3, noteP, backBtn);
  els.emptyState.appendChild(inner);
  els.emptyState.hidden = false;
}

function renderGallery() {
  const filtered =
    state.activeCategory === 'all'
      ? WORKS
      : WORKS.filter((w) => w.category === state.activeCategory);

  els.galleryGrid.innerHTML = '';
  els.galleryGrid.classList.remove(
    'gallery-grid--single',
    'gallery-grid--two',
    'gallery-grid--three'
  );

  if (filtered.length === 0) {
    els.galleryGrid.hidden = true;
    renderEmptyState(state.activeCategory);
    return;
  }

  els.emptyState.hidden = true;
  els.galleryGrid.hidden = false;

  if (filtered.length === 1) {
    els.galleryGrid.classList.add('gallery-grid--single');
    els.galleryGrid.appendChild(buildSingleWorkSpread(filtered[0], '01'));
  } else if (filtered.length === 2) {
    els.galleryGrid.classList.add('gallery-grid--two');
    filtered.forEach((work, i) => {
      const idxLabel = String(i + 1).padStart(2, '0');
      els.galleryGrid.appendChild(buildSpecimenCard(work, idxLabel));
    });
  } else {
    els.galleryGrid.classList.add('gallery-grid--three');
    filtered.forEach((work, i) => {
      const idxLabel = String(i + 1).padStart(2, '0');
      els.galleryGrid.appendChild(buildSpecimenCard(work, idxLabel));
    });
  }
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
  if (iframeEl) {
    iframeEl.src = 'about:blank';
  }

  els.modalMediaHost.innerHTML = '';
  els.viewerToolbar.hidden = true;
  els.modalGalleryControls.hidden = true;
  els.viewerWireframe.setAttribute('aria-pressed', 'false');
  els.viewerAutorotate.setAttribute('aria-pressed', 'false');
}

function getSlidesForWork(work) {
  if (Array.isArray(work.gallery) && work.gallery.length > 0) {
    return work.gallery;
  }
  if (work.cover) {
    return [{ src: work.cover, caption: work.title }];
  }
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

  if (tabs.length === 0) {
    tabs.push({ id: 'gallery', label: '画面预览 · PREVIEW' });
  }
  return tabs;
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
      if (work.video.poster || work.cover) {
        video.poster = work.video.poster || work.cover;
      }
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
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
    if (img.parentElement) {
      img.replaceWith(createFallbackPlate(work));
    }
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
      renderModalStage();
    });
    els.modalStageTabs.appendChild(btn);
  }
}

function openWorkModal(workId, { updateHash = true, initialStageTab = null } = {}) {
  const work = WORKS.find((w) => w.id === workId);
  if (!work) return;

  if (els.modal.hidden) {
    state.lastFocusedEl = document.activeElement;
  }
  state.activeWork = work;
  state.activeSlideIndex = 0;

  const tabs = getAvailableStageTabs(work);
  state.activeStageTab =
    initialStageTab && tabs.some((t) => t.id === initialStageTab) ? initialStageTab : tabs[0].id;

  els.modalMeta.innerHTML = '';
  const idxStrong = document.createElement('strong');
  idxStrong.textContent = work.index || '01';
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

  els.modalActions.innerHTML = '';
  for (const action of work.actions || []) {
    if (action.stageTab) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = action.primary ? 'btn-primary' : 'btn-secondary';
      btn.textContent = action.label;
      btn.addEventListener('click', () => {
        if (state.activeStageTab !== action.stageTab) {
          state.activeStageTab = action.stageTab;
          renderStageTabs(tabs);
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
  document.body.style.overflow = 'hidden';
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
  document.body.style.overflow = '';
  state.activeWork = null;

  if (updateHash && window.location.hash.startsWith('#work=')) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
    state.lastFocusedEl.focus();
    state.lastFocusedEl = null;
  }
}

function bindEvents() {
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

  window.addEventListener('keydown', (e) => {
    if (els.modal.hidden) return;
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
  });

  window.addEventListener('hashchange', () => {
    syncFromHash();
  });
}

function syncFromHash() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#work=')) {
    const id = decodeURIComponent(hash.slice('#work='.length));
    if (WORKS.some((w) => w.id === id)) {
      if (!state.activeWork || state.activeWork.id !== id) {
        openWorkModal(id, { updateHash: false });
      }
    }
  } else if (!els.modal.hidden) {
    closeWorkModal({ updateHash: false });
  }
}

function init() {
  hydrateSiteConfig();
  initDraftingInstrument();
  renderFilterBar();
  renderGallery();
  bindEvents();
  syncFromHash();
}

init();
