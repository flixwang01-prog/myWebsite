import {
  CAMERA_PRESETS,
  DIR_NAMES,
  TOTAL_LAYERS,
  layerToHeightMeters,
} from '../config/layout.js';

/**
 * 画廊级极简 HUD + 可展开专业导演/剖面抽屉
 * 默认呈现干净典雅的 5 键悬浮胶囊栏；按 [I] 或点击「导演台」可展开完整 160 层剖切、遥测与 6 机位面板
 */
export class HudConsole {
  constructor(rootEl, debugLabelsEl, callbacks) {
    this.root = rootEl;
    this.debugLabelsEl = debugLabelsEl;
    this.cb = callbacks;
    this.hudHidden = false;
    this.inspectorOpen = false;
    this.currentPreset = 'angleB';
    this.subtitleTimer = null;

    this._renderDOM();
    this._bindEvents();
  }

  _renderDOM() {
    this.root.innerHTML = `
      <div class="gallery-chrome gallery-title">
        <div class="gallery-title-row">
          <a class="back-home-link" id="gallery-back-nav" href="../../index.html" aria-label="返回作品集首页">← 作品集</a>
          <h1>WINTER HEARTH TAVERN</h1>
        </div>
        <div class="sub">3D Pixel-Stack Diorama · 左键旋转 · 滚轮缩放</div>
      </div>

      <div id="hud-subtitle" class="hud-subtitle">现在，五十二位客人和店员都到齐了。</div>

      <div class="gallery-chrome gallery-pill">
        <button class="pill-btn" id="pill-angle">↻ 旋转90°视角</button>
        <button class="pill-btn" id="pill-print">▶ 3D打印生长</button>
        <button class="pill-btn" id="pill-explode">❖ 五段爆炸拆解</button>
        <button class="pill-btn" id="pill-trapdoor">🚪 地下机关</button>
        <div class="pill-sep"></div>
        <button class="pill-btn" id="pill-inspector">⚙ 导演台 [I]</button>
      </div>

      <div class="inspector-panel hud-telemetry">
        <div class="tele-row"><span class="tele-label">SLICE LAYER</span><span class="tele-val cyan" id="tele-layer">146 / 160</span></div>
        <div class="tele-row"><span class="tele-label">ELEVATION</span><span class="tele-val gold" id="tele-height">+6.55 m</span></div>
        <div class="tele-row"><span class="tele-label">SEGMENT</span><span class="tele-val" id="tele-seg">2F 回廊与娱乐区</span></div>
        <div class="tele-row"><span class="tele-label">CAMERA YAW</span><span class="tele-val" id="tele-yaw">315° · 07 左前</span></div>
        <div class="tele-row"><span class="tele-label">GUESTS / FPS</span><span class="tele-val gold" id="tele-guests">52 / 52 · 60 FPS</span></div>
      </div>

      <div class="inspector-panel hud-drawer">
        <div>
          <div class="drawer-sec-title">Z 轴实时剖切 (0–159)</div>
          <div class="slice-row">
            <input id="slice-slider" class="h-slider" type="range" min="0" max="${TOTAL_LAYERS - 1}" value="145" />
          </div>
          <div class="chip-grid" style="margin-top:6px;">
            <button class="px-btn seg-btn" data-seg-layer="159" data-roof="1">屋顶</button>
            <button class="px-btn seg-btn" data-seg-layer="145" data-roof="0">2F</button>
            <button class="px-btn seg-btn" data-seg-layer="91" data-roof="0">1.5F</button>
            <button class="px-btn seg-btn" data-seg-layer="75" data-roof="0">1F</button>
            <button class="px-btn seg-btn" data-seg-layer="27" data-roof="0">B1酒窖</button>
            <button class="px-btn" id="btn-roof">屋顶开关</button>
          </div>
        </div>

        <div>
          <div class="drawer-sec-title">镜头机位预设 [1–6]</div>
          <div class="chip-grid two-col" id="camera-preset-row">
            ${Object.values(CAMERA_PRESETS)
              .map((p, idx) => `<button class="px-btn cam-btn ${p.id === 'angleB' ? 'active' : ''}" data-preset="${p.id}">[${idx + 1}] ${p.label}</button>`)
              .join('')}
          </div>
        </div>

        <div>
          <div class="drawer-sec-title">机关与演出控制</div>
          <div class="chip-grid two-col">
            <button class="px-btn active" id="btn-tree">🎄 圣诞树自转</button>
            <button class="px-btn active" id="btn-train">🚂 檐廊快线</button>
            <button class="px-btn" id="btn-entrance">👥 52人入场</button>
            <button class="px-btn" id="btn-orbit">🔄 自动巡航</button>
            <button class="px-btn" id="btn-debug8">🧭 8向调试</button>
            <button class="px-btn" id="btn-hide-hud">👁 纯净全屏[H]</button>
          </div>
        </div>
      </div>
    `;

    this.elLayer = this.root.querySelector('#tele-layer');
    this.elHeight = this.root.querySelector('#tele-height');
    this.elSeg = this.root.querySelector('#tele-seg');
    this.elYaw = this.root.querySelector('#tele-yaw');
    this.elGuests = this.root.querySelector('#tele-guests');
    this.elSlider = this.root.querySelector('#slice-slider');
    this.elSubtitle = this.root.querySelector('#hud-subtitle');

    this.pillAngle = this.root.querySelector('#pill-angle');
    this.pillPrint = this.root.querySelector('#pill-print');
    this.pillExplode = this.root.querySelector('#pill-explode');
    this.pillTrapdoor = this.root.querySelector('#pill-trapdoor');
    this.pillInspector = this.root.querySelector('#pill-inspector');

    this.btnRoof = this.root.querySelector('#btn-roof');
    this.btnTree = this.root.querySelector('#btn-tree');
    this.btnTrain = this.root.querySelector('#btn-train');
    this.btnEntrance = this.root.querySelector('#btn-entrance');
    this.btnOrbit = this.root.querySelector('#btn-orbit');
    this.btnDebug8 = this.root.querySelector('#btn-debug8');
    this.btnHideHud = this.root.querySelector('#btn-hide-hud');
    this.camBtns = Array.from(this.root.querySelectorAll('.cam-btn'));
  }

  _bindEvents() {
    this.elSlider.addEventListener('input', (e) => {
      this.cb.onSliceChange(Number(e.target.value));
    });

    this.root.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onQuickSegment(Number(btn.dataset.segLayer), btn.dataset.roof === '1');
        btn.blur();
      });
    });

    this.pillAngle.addEventListener('click', () => {
      this.currentPreset = this.currentPreset === 'angleB' ? 'angleA' : 'angleB';
      this.setActiveCameraBtn(this.currentPreset);
      this.cb.onSelectPreset(this.currentPreset);
      this.pillAngle.blur();
    });
    this.pillPrint.addEventListener('click', () => { this.cb.onStart3DPrint(); this.pillPrint.blur(); });
    this.pillExplode.addEventListener('click', () => { this.cb.onToggleExplode(); this.pillExplode.blur(); });
    this.pillTrapdoor.addEventListener('click', () => { this.cb.onToggleTrapdoor(); this.pillTrapdoor.blur(); });
    this.pillInspector.addEventListener('click', () => { this.toggleInspector(); this.pillInspector.blur(); });

    this.btnRoof.addEventListener('click', () => { this.cb.onToggleRoof(); this.btnRoof.blur(); });
    this.btnTree.addEventListener('click', () => { this.cb.onToggleTree(); this.btnTree.blur(); });
    this.btnTrain.addEventListener('click', () => { this.cb.onToggleTrain(); this.btnTrain.blur(); });
    this.btnEntrance.addEventListener('click', () => { this.cb.onReplayEntrance(); this.btnEntrance.blur(); });
    this.btnOrbit.addEventListener('click', () => { this.cb.onToggleOrbit(); this.btnOrbit.blur(); });
    this.btnDebug8.addEventListener('click', () => { this.cb.onToggleDebug8(); this.btnDebug8.blur(); });
    this.btnHideHud.addEventListener('click', () => { this.toggleHudVisibility(); this.btnHideHud.blur(); });

    this.camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.currentPreset = btn.dataset.preset;
        this.setActiveCameraBtn(btn.dataset.preset);
        this.cb.onSelectPreset(btn.dataset.preset);
        btn.blur();
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'h') this.toggleHudVisibility();
      else if (k === 'i') this.toggleInspector();
      else if (k === ' ') { e.preventDefault(); this.cb.onToggleOrbit(); }
      else if (k === 'e') this.cb.onToggleExplode();
      else if (k === 'p') this.cb.onStart3DPrint();
      else if (k === 't') this.cb.onToggleTrapdoor();
      else if (k === 'r') this.cb.onToggleRoof();
      else if (k >= '1' && k <= '6') {
        const keys = Object.keys(CAMERA_PRESETS);
        const presetId = keys[Number(k) - 1];
        if (presetId) {
          this.currentPreset = presetId;
          this.setActiveCameraBtn(presetId);
          this.cb.onSelectPreset(presetId);
        }
      }
    });
  }

  toggleInspector() {
    this.inspectorOpen = !this.inspectorOpen;
    this.root.classList.toggle('inspector-open', this.inspectorOpen);
  }

  toggleHudVisibility() {
    this.hudHidden = !this.hudHidden;
    this.root.classList.toggle('hud-hidden', this.hudHidden);
  }

  setActiveCameraBtn(presetId) {
    for (const b of this.camBtns) {
      b.classList.toggle('active', b.dataset.preset === presetId);
    }
  }

  showSubtitle(text, durationMs = 4500) {
    this.elSubtitle.textContent = text;
    this.elSubtitle.classList.add('visible');
    clearTimeout(this.subtitleTimer);
    this.subtitleTimer = setTimeout(() => {
      this.elSubtitle.classList.remove('visible');
    }, durationMs);
  }

  updateTelemetry({ showcaseState, cameraYawDeg, arrivedGuests, totalGuests, fps, autoOrbit, segTags, charTags }) {
    const eff = showcaseState.effectiveClipLayer;
    const h = layerToHeightMeters(eff);
    const dirIdx = Math.round(cameraYawDeg / 45) % 8;

    this.elLayer.textContent = `${String(eff + 1).padStart(3, '0')} / ${TOTAL_LAYERS}`;
    this.elHeight.textContent = `${h >= 0 ? '+' : ''}${h.toFixed(2)} m`;
    this.elSeg.textContent = showcaseState.currentSegment.label;
    this.elYaw.textContent = `${String(Math.round(cameraYawDeg)).padStart(3, '0')}° · ${DIR_NAMES[dirIdx]}`;
    this.elGuests.textContent = `${arrivedGuests} / ${totalGuests} · ${Math.round(fps)} FPS`;

    if (Number(this.elSlider.value) !== eff) {
      this.elSlider.value = String(eff);
    }

    this.pillPrint.classList.toggle('cyan-active', showcaseState.isPrinting);
    this.pillExplode.classList.toggle('cyan-active', showcaseState.explodeTarget > 0.5);
    this.pillTrapdoor.classList.toggle('active', showcaseState.trapdoorTarget > 0.5);
    this.pillInspector.classList.toggle('active', this.inspectorOpen);

    this.btnRoof.classList.toggle('active', showcaseState.roofVisible);
    this.btnTree.classList.toggle('active', showcaseState.treeSpinEnabled);
    this.btnTrain.classList.toggle('active', showcaseState.trainEnabled);
    this.btnOrbit.classList.toggle('cyan-active', autoOrbit);
    this.btnDebug8.classList.toggle('cyan-active', showcaseState.debug8Dir);

    if (this.hudHidden) {
      this.debugLabelsEl.innerHTML = '';
      return;
    }

    let html = '';
    for (const st of segTags) {
      html += `<div class="float-tag seg-tag" style="left:${st.x.toFixed(1)}px;top:${st.y.toFixed(1)}px;">${st.text}</div>`;
    }
    for (const ct of charTags) {
      html += `<div class="float-tag" style="left:${ct.x.toFixed(1)}px;top:${ct.y.toFixed(1)}px;">${ct.text}</div>`;
    }
    this.debugLabelsEl.innerHTML = html;
  }
}
