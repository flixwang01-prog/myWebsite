/**
 * 精密光影制图台交互脚本
 * - 生成底部无数值纯节奏刻度线（诚实的视觉结构线，绝非虚假物理标尺或平铺网格）
 * - 为主视觉光学静物提供克制的指针微幅视差（收敛后自动停止 RAF，零空转开销）
 * - 随滚动高亮顶部当前所在章节导航
 * - 为具有本地视频的作品按需挂载静音悬停预览
 */

function buildCadenceRule(svgEl) {
  if (!svgEl) return;
  const ns = 'http://www.w3.org/2000/svg';
  const width = 1280;
  const height = 14;
  svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svgEl.setAttribute('preserveAspectRatio', 'none');
  svgEl.innerHTML = '';

  const baseline = document.createElementNS(ns, 'line');
  baseline.setAttribute('x1', '0');
  baseline.setAttribute('y1', '0.5');
  baseline.setAttribute('x2', String(width));
  baseline.setAttribute('y2', '0.5');
  baseline.setAttribute('vector-effect', 'non-scaling-stroke');
  baseline.setAttribute('class', 'ruler-line');
  svgEl.appendChild(baseline);

  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * width;
    const isMajor = i % 12 === 0;
    const isMid = i % 6 === 0 && !isMajor;
    const tickH = isMajor ? 11 : isMid ? 7 : 4;

    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', x.toFixed(2));
    line.setAttribute('y1', '0.5');
    line.setAttribute('x2', x.toFixed(2));
    line.setAttribute('y2', String(0.5 + tickH));
    line.setAttribute('vector-effect', 'non-scaling-stroke');
    line.setAttribute('class', isMajor ? 'ruler-tick ruler-tick--major' : 'ruler-tick');
    svgEl.appendChild(line);
  }
}

function initScrollSpy() {
  const navMap = new Map([
    ['top', document.getElementById('nav-top')],
    ['works', document.getElementById('nav-works')],
    ['about', document.getElementById('nav-about')]
  ]);

  const sections = [...navMap.keys()]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if (!sections.length) return;

  function setActive(id) {
    navMap.forEach((link, key) => {
      if (!link) return;
      link.classList.toggle('is-active', key === id);
    });
  }

  function updateFromScroll() {
    const y = window.scrollY;
    const docH = document.documentElement.scrollHeight;
    const winH = window.innerHeight;
    if (y + winH >= docH - 60) {
      setActive('about');
      return;
    }
    const worksEl = document.getElementById('works');
    if (worksEl && y >= worksEl.offsetTop - 160) {
      setActive('works');
      return;
    }
    setActive('top');
  }

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          updateFromScroll();
          ticking = false;
        });
      }
    },
    { passive: true }
  );

  updateFromScroll();
}

export function initDraftingInstrument() {
  buildCadenceRule(document.getElementById('drafting-ruler-svg'));
  initScrollSpy();

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hoverCapable = window.matchMedia('(hover: hover)').matches;
  if (reducedMotion || !hoverCapable) {
    return;
  }

  const vestibule = document.getElementById('top');
  const stage = document.getElementById('optical-stage');
  const plateImg = document.getElementById('optical-plate-img');
  if (!vestibule || !stage || !plateImg) return;

  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let rafId = 0;

  function applyTransform() {
    const tx = currentX * -6;
    const ty = currentY * -5;
    plateImg.style.transform = `scale(1.04) translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px)`;
  }

  function step() {
    currentX += (targetX - currentX) * 0.08;
    currentY += (targetY - currentY) * 0.08;
    applyTransform();

    if (Math.abs(targetX - currentX) < 0.002 && Math.abs(targetY - currentY) < 0.002) {
      currentX = targetX;
      currentY = targetY;
      applyTransform();
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(step);
  }

  function schedule() {
    if (!rafId) {
      rafId = requestAnimationFrame(step);
    }
  }

  vestibule.addEventListener('pointermove', (e) => {
    const rect = stage.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    targetX = Math.max(-1, Math.min(1, (e.clientX - cx) / Math.max(rect.width * 0.9, 260)));
    targetY = Math.max(-1, Math.min(1, (e.clientY - cy) / Math.max(rect.height * 0.9, 260)));
    schedule();
  });

  vestibule.addEventListener('pointerleave', () => {
    targetX = 0;
    targetY = 0;
    schedule();
  });
}

/**
 * 为具有本地视频资产的作品卡片按需挂载悬停静音预览视频。
 * 仅在桌面悬停设备上首次进入时懒加载，零首屏额外流量消耗。
 */
export function attachSpecimenHoverVideo(mediaEl, work) {
  if (!mediaEl || !work || !work.video || work.video.type !== 'local' || !work.video.src) {
    return;
  }
  if (!window.matchMedia('(hover: hover)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let videoEl = null;
  let badgeEl = null;
  let hovered = false;

  mediaEl.addEventListener('mouseenter', () => {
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
      mediaEl.appendChild(videoEl);

      badgeEl = document.createElement('span');
      badgeEl.className = 'specimen-preview-indicator';
      badgeEl.setAttribute('aria-hidden', 'true');
      badgeEl.textContent = 'PREVIEW';
      mediaEl.appendChild(badgeEl);
    } else {
      if (videoEl.readyState >= 2) {
        videoEl.classList.add('is-visible');
        if (badgeEl) badgeEl.classList.add('is-visible');
      }
      videoEl.play().catch(() => {});
    }
  });

  mediaEl.addEventListener('mouseleave', () => {
    hovered = false;
    if (videoEl) {
      videoEl.classList.remove('is-visible');
      videoEl.pause();
    }
    if (badgeEl) {
      badgeEl.classList.remove('is-visible');
    }
  });
}
