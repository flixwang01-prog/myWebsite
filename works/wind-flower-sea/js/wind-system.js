/**
 * 风吹花海设计（宏大风谷精细版） - 全局统一风场、生态特效与行人行为系统
 * 核心能力：
 * 1. 统一全局风力 strength (0.00 ~ 1.00) + 一键狂风脉冲（triggerGustPulse）
 * 2. 天空动效：流动积云、复古条纹热气球、顺风滑翔飞鸟群
 * 3. 场景机械与织物：巨型荷兰磨坊、3座远山风车、屋旁四色小风车、河岸水车+水花、屋旁迎风狂舞的晾衣绳与彩旗
 * 4. 5 位风力交互行人：
 *    - 草帽旅人（中风捂帽，大风草帽吹飞 + 惊慌气泡）
 *    - 红阳伞少女（中风斜伞顶风，大风阳伞吹翻开花 + 踉跄汗滴）
 *    - 红披风旅人（大风披风剧烈翻飞 + 弓身护脸举步维艰）
 *    - 提花篮农妇（大风护头巾/花篮，狂风蹲身避风）
 *    - 河岸放风筝小孩与小白狗（风越大风筝飞越高绷越紧，小孩后蹬拽绳）
 * 5. 震撼风场视觉：斜向半透明白色气流风痕（Wind Ribbons）+ 180+ 樱花/红枫/银杏/花瓣/蒲公英风暴
 */
(function (global) {
  'use strict';

  class GlobalWindSystem {
    constructor(width, height, anchors) {
      this.width = width;
      this.height = height;
      this.anchors = anchors;

      this.time = 0;
      this.gustPhase = 0;
      this.cloudPhase = 0;
      this.baseStrength = 0.76;
      this.strength = 0.76;

      // 四时空模式：0=晴日午后, 1=黄金日落, 2=星月萤火, 3=暴雨狂风
      this.atmosphere = 0;
      this.lightningFlash = 0;
      this.lightningTimer = 2.4;
      this.lightningBolt = null;

      // 鼠标“手绘一阵风”状态
      this.cursorUv = { x: 0.5, y: 0.5 };
      this.cursorVel = { x: 0, y: 0 };
      this.cursorActive = 0;
      this.cursorParticles = [];

      // 一键“狂风骤起”脉冲包络
      this.pulseTimer = 0;
      this.pulseDuration = 4.2;

      // 河面漂流小木船与岸边芦苇
      this.boat = { x: 112, bobPhase: 0.2 };
      this.reeds = [34, 82, 148, 236, 274, 378, 434, 496, 608];

      // 星空繁星（星月萤火模式）
      this.stars = [];
      for (let i = 0; i < 68; i++) {
        this.stars.push({
          x: Math.floor(Math.random() * this.width),
          y: Math.floor(2 + Math.random() * 64),
          phase: Math.random() * Math.PI * 2,
          bright: Math.random() < 0.35,
        });
      }

      // 65 只发光萤火虫（星夜模式）
      this.fireflies = [];
      for (let i = 0; i < 65; i++) {
        this.fireflies.push({
          x: Math.random() * this.width,
          y: 120 + Math.random() * (this.height - 135),
          phase: Math.random() * Math.PI * 2,
          speed: 0.65 + Math.random() * 0.9,
          hue: Math.random() < 0.65 ? '#eaff78' : '#ffd25a',
        });
      }

      // 14 只彩色花海蝴蝶（微风/晴日/日落翩翩飞舞，大风躲藏）
      this.butterflies = [];
      const bCols = ['#fff48c', '#ff9ec7', '#8ce6ff', '#ffb866', '#ffffff'];
      for (let i = 0; i < 14; i++) {
        this.butterflies.push({
          x: 24 + Math.random() * (this.width - 48),
          y: 185 + Math.random() * (this.height - 205),
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 8,
          phase: Math.random() * Math.PI * 2,
          color: bCols[i % bCols.length],
        });
      }

      // 140 根暴雨斜雨丝
      this.raindrops = [];
      for (let i = 0; i < 140; i++) {
        this.raindrops.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          len: 6 + Math.random() * 7,
          speed: 195 + Math.random() * 90,
        });
      }

      // 旋转机构相位
      this.bigWheelAngle = 0.3;
      this.smallPinwheelAngle = 0.7;
      this.waterwheelAngle = 0;
      this.distantAngles = [0.2, 1.4, 2.5];

      // 烟囱炊烟
      this.smokeParticles = [];
      this.smokeSpawnAcc = 0;

      // 水车水花
      this.splashParticles = [];

      // 天空云朵、热气球与飞鸟
      this.clouds = [
        { x: 52, y: 16, scale: 1.25, speed: 0.9 },
        { x: 196, y: 12, scale: 1.45, speed: 1.05 },
        { x: 358, y: 19, scale: 1.15, speed: 0.85 },
        { x: 512, y: 13, scale: 1.35, speed: 1.0 },
        { x: 610, y: 24, scale: 0.95, speed: 0.75 },
      ];
      this.balloon = { x: 492, y: 31, bobPhase: 0.5 };
      this.birds = [
        { x: 140, y: 34, speed: 14, phase: 0.0 },
        { x: 152, y: 39, speed: 14.5, phase: 1.2 },
        { x: 162, y: 31, speed: 13.8, phase: 2.4 },
        { x: 392, y: 26, speed: 15.2, phase: 0.7 },
        { x: 405, y: 31, speed: 14.9, phase: 1.9 },
      ];

      // 气流风痕丝带
      this.windRibbons = [];
      this._initWindRibbons(16);

      // 多树种花瓣/枫叶/樱吹雪/银杏/蒲公英粒子
      this.particles = [];
      this._initBotanicalParticles(185);

      // 5 位风力交互行人 + 小白狗 + 风筝
      this._initPedestrians();
    }

    _initWindRibbons(count) {
      for (let i = 0; i < count; i++) {
        this.windRibbons.push({
          x: Math.random() * this.width,
          y: 68 + Math.random() * (this.height - 95),
          len: 36 + Math.random() * 54,
          speedScale: 0.8 + Math.random() * 0.65,
          amp: 2.2 + Math.random() * 3.2,
          freq: 0.08 + Math.random() * 0.05,
          phase: Math.random() * Math.PI * 2,
          threshold: i / count,
          hasCurl: Math.random() < 0.45,
        });
      }
    }

    _initBotanicalParticles(count) {
      const kinds = [
        { type: 'pollen', color: '#fff7bd', size: 1 },
        { type: 'pollen', color: '#ffe57a', size: 1 },
        { type: 'sakura', color: '#ffc2dc', size: 2 },
        { type: 'sakura', color: '#ff9ec7', size: 2 },
        { type: 'maple', color: '#eb4b28', size: 2 },
        { type: 'maple', color: '#ff7b29', size: 2 },
        { type: 'ginkgo', color: '#ffd83b', size: 2 },
        { type: 'petal', color: '#ff5247', size: 2 },
        { type: 'petal', color: '#b58cff', size: 2 },
        { type: 'dandelion', color: '#ffffff', size: 2 },
      ];

      for (let i = 0; i < count; i++) {
        const spec = kinds[i % kinds.length];
        this.particles.push({
          x: Math.random() * this.width,
          y: 55 + Math.random() * (this.height - 65),
          speedScale: 0.68 + Math.random() * 0.92,
          bobAmp: 0.25 + Math.random() * 0.65,
          bobFreq: 2.0 + Math.random() * 3.2,
          phase: Math.random() * Math.PI * 2,
          size: spec.size,
          color: spec.color,
          kind: spec.type,
          threshold: i / count,
        });
      }
    }

    _initPedestrians() {
      // ① 主花路草帽旅人（中段花路 y: 248..318，与上下行人零重叠）
      this.hatTraveler = {
        y: 274,
        dir: 1, // 1 向下走, -1 向上走
        walkCycle: 0,
        hatOff: false,
        hatX: 318,
        hatY: 262,
        hatVx: 0,
        hatVy: 0,
        hatRot: 0,
        hatCooldown: 0,
      };

      // ② 下段花路红阳伞少女（下段花路 y: 342..416）
      this.umbrellaGirl = {
        y: 368,
        dir: -1,
        walkCycle: 1.5,
        inverted: false,
        stumbleX: 0,
      };

      // ③ 桥头与上段花路红披风旅人（上段花路 y: 172..224）
      this.capeTraveler = {
        y: 192,
        dir: 1,
        walkCycle: 2.7,
        stumbleX: 0,
      };

      // ④ 村口石径提花篮农妇（木屋门前至晾衣绳左侧 x: 186..218）
      this.basketWoman = {
        x: 202,
        y: 144,
        dir: 1,
        walkCycle: 0.8,
        crouching: false,
      };

      // ⑤ 桥东开阔草坪放风筝小孩 & 小白狗（樱花树下独立宽敞空间）
      this.kiteKid = {
        x: 356,
        y: 141,
        kiteX: 432,
        kiteY: 48,
        dogX: 382,
        dogY: 143,
        dogDir: 1,
        dogHop: 0,
      };
    }

    setStrength(val) {
      this.baseStrength = Math.max(0, Math.min(1, Number(val) || 0));
      if (this.pulseTimer <= 0) {
        this.strength = this.baseStrength;
      }
    }

    setAtmosphere(mode) {
      this.atmosphere = Math.max(0, Math.min(3, Number(mode) || 0));
      if (this.atmosphere === 3 && this.baseStrength < 0.78) {
        this.setStrength(0.88);
      }
      if (this.atmosphere === 3) {
        this.lightningTimer = 0.6; // 切到暴雨后很快来一道震撼闪电！
      } else {
        this.lightningFlash = 0;
        this.lightningBolt = null;
      }
    }

    /**
     * 鼠标在舞台上滑过/拖动，实时在花海产生手绘旋风 + 卷起花瓣 + 吹动附近行人
     */
    applyCursorGust(normX, normY, velX, velY, isPressed) {
      this.cursorUv.x = Math.max(0, Math.min(1, normX));
      this.cursorUv.y = Math.max(0, Math.min(1, normY));
      this.cursorVel.x = velX;
      this.cursorVel.y = velY;
      this.cursorActive = Math.min(1.0, isPressed ? 1.0 : 0.72);

      const pxX = this.cursorUv.x * this.width;
      const pxY = this.cursorUv.y * this.height;
      const speed = Math.hypot(velX, velY);

      // 在指针处卷起彩色花瓣/萤火粒子
      if (speed > 0.35 || isPressed) {
        const spawnN = isPressed ? 3 : 2;
        const cols = this.atmosphere === 2
          ? ['#f0ff85', '#ffd859', '#9be2ff']
          : ['#ff6b6b', '#ffd845', '#ff9ec7', '#b58cff', '#ffffff'];
        for (let i = 0; i < spawnN; i++) {
          this.cursorParticles.push({
            x: pxX + (Math.random() - 0.5) * 14,
            y: pxY + (Math.random() - 0.5) * 10,
            vx: velX * 14 + 28 + (Math.random() - 0.5) * 26,
            vy: velY * 10 - 18 + (Math.random() - 0.5) * 22,
            age: 0,
            life: 0.75 + Math.random() * 0.55,
            color: cols[Math.floor(Math.random() * cols.length)],
            size: Math.random() < 0.65 ? 2 : 1,
          });
        }
        if (this.cursorParticles.length > 90) {
          this.cursorParticles.splice(0, this.cursorParticles.length - 90);
        }
      }

      // 鼠标快速扫过草帽旅人或红伞少女时，立即触发趣味反应！
      if (speed > 2.2) {
        const ht = this.hatTraveler;
        const htCx = this.anchors.getPathBounds(ht.y).cx;
        if (!ht.hatOff && Math.hypot(pxX - htCx, pxY - ht.y) < 34) {
          ht.hatOff = true;
          ht.hatX = htCx;
          ht.hatY = ht.y - 12;
          ht.hatVx = Math.max(55, velX * 22 + 55);
          ht.hatVy = -30;
          ht.hatRot = 0;
        }
      }
    }

    triggerGustPulse() {
      this.pulseTimer = this.pulseDuration;
    }

    isPulseActive() {
      return this.pulseTimer > 0;
    }

    getWindStatusLabel() {
      const s = this.strength;
      if (s < 0.15) return { text: '静谧微风 · 行人悠闲赏花', level: 'calm' };
      if (s < 0.45) return { text: '和风轻拂 · 花海轻摇', level: 'breeze' };
      if (s < 0.72) return { text: '清风花浪 · 行人捂帽倾伞', level: 'strong' };
      if (s < 0.88) return { text: '劲风呼啸 · 草帽吹飞 / 阳伞翻面！', level: 'gale' };
      return { text: '狂风骤起 · 花浪翻涌 · 行人举步维艰！', level: 'storm' };
    }

    getCurrentGust() {
      return 0.5 + 0.5 * Math.sin(this.gustPhase * 1.35);
    }

    update(dt) {
      const clampedDt = Math.min(dt, 0.05);
      this.time += clampedDt;

      // 阵风脉冲平滑包络（瞬间飙升至 1.00 再优雅回落）
      if (this.pulseTimer > 0) {
        this.pulseTimer = Math.max(0, this.pulseTimer - clampedDt);
        const progress = 1.0 - this.pulseTimer / this.pulseDuration;
        const env = progress < 0.2
          ? progress / 0.2
          : progress < 0.65
            ? 1.0
            : (1.0 - progress) / 0.35;
        this.strength = Math.min(1.0, this.baseStrength + (1.0 - this.baseStrength) * env);
      } else {
        this.strength = this.baseStrength;
      }

      const s = this.strength;
      const gustSpeed = 1.05 + s * 1.65;
      this.gustPhase += clampedDt * gustSpeed;
      this.cloudPhase += clampedDt * (0.24 + s * 0.95);
      const gust = this.getCurrentGust();

      // 1. 旋转机械（巨型磨坊、屋旁彩风车、远山风车、水车）
      this.bigWheelAngle += clampedDt * (0.25 + s * 2.9 + gust * s * 1.1);
      this.smallPinwheelAngle += clampedDt * (0.55 + s * 6.8 + gust * s * 2.2);
      this.waterwheelAngle += clampedDt * (1.2 + s * 1.8);
      for (let i = 0; i < this.distantAngles.length; i++) {
        this.distantAngles[i] += clampedDt * (0.35 + s * (3.1 + i * 0.35));
      }

      // 水车水花
      if (Math.random() < 0.35 + s * 0.4) {
        this.splashParticles.push({
          x: this.anchors.waterwheel.x + (Math.random() - 0.5) * 8,
          y: this.anchors.waterwheel.y + 5,
          vx: 8 + s * 18 + Math.random() * 8,
          vy: -14 - Math.random() * 10,
          age: 0,
          life: 0.45 + Math.random() * 0.25,
        });
      }
      for (let i = this.splashParticles.length - 1; i >= 0; i--) {
        const sp = this.splashParticles[i];
        sp.age += clampedDt;
        if (sp.age >= sp.life) {
          this.splashParticles.splice(i, 1);
          continue;
        }
        sp.vy += 46 * clampedDt;
        sp.x += sp.vx * clampedDt;
        sp.y += sp.vy * clampedDt;
      }

      // 2. 云朵、热气球、飞鸟
      const cloudVx = 3.5 + s * 18.0;
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += cloudVx * c.speed * clampedDt;
        if (c.x > this.width + 42) c.x = -46;
      }
      this.balloon.x += (2.0 + s * 12.0) * clampedDt;
      if (this.balloon.x > this.width + 24) this.balloon.x = -24;
      this.balloon.bobPhase += clampedDt * (1.4 + s * 1.2);

      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        b.x += (b.speed + s * 28.0) * clampedDt;
        b.phase += clampedDt * (6.0 + s * 5.0);
        if (b.x > this.width + 16) {
          b.x = -16 - Math.random() * 30;
          b.y = 20 + Math.random() * 26;
        }
      }

      // 3. 烟囱炊烟
      const spawnInterval = 0.16 - s * 0.06;
      this.smokeSpawnAcc += clampedDt;
      while (this.smokeSpawnAcc >= spawnInterval) {
        this.smokeSpawnAcc -= spawnInterval;
        this.smokeParticles.push({
          x: this.anchors.chimney.x + (Math.random() - 0.5) * 2,
          y: this.anchors.chimney.y - 1,
          age: 0,
          life: 2.3 - s * 0.65 + Math.random() * 0.4,
          seed: Math.random() * Math.PI * 2,
        });
      }
      for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
        const p = this.smokeParticles[i];
        p.age += clampedDt;
        if (p.age >= p.life) {
          this.smokeParticles.splice(i, 1);
          continue;
        }
        const lr = p.age / p.life;
        const vx = (3.0 + s * 46.0 + gust * s * 16.0) * (0.35 + lr * 0.9);
        const vy = -(13.0 - s * 6.2) * (1.0 - lr * 0.4) + Math.sin(this.time * 3.5 + p.seed) * 2.2;
        p.x += vx * clampedDt;
        p.y += vy * clampedDt;
      }

      // 4. 气流风痕丝带
      const ribbonVx = 45 + s * 185 + gust * s * 65;
      for (let i = 0; i < this.windRibbons.length; i++) {
        const r = this.windRibbons[i];
        r.x += ribbonVx * r.speedScale * clampedDt;
        r.y += (6 + s * 18) * clampedDt; // 略带向右下斜掠的山谷风感
        if (r.x > this.width + r.len + 12 || r.y > this.height + 10) {
          r.x = -r.len - Math.random() * 40;
          r.y = 62 + Math.random() * (this.height - 90);
        }
      }

      // 5. 多树种落叶/樱吹雪/花瓣/蒲公英风暴
      const baseVx = 8.0 + s * 98.0 + gust * s * 42.0;
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const localGust = 0.5 + 0.5 * Math.sin(this.gustPhase * 1.35 - (p.x / this.width) * 5.2);
        const vx = (baseVx + localGust * s * 32.0) * p.speedScale;
        const vy = Math.sin(this.time * p.bobFreq + p.phase) * (10.0 + s * 22.0) * p.bobAmp
          + (p.kind === 'dandelion' ? -2.5 : 5.5 + s * 4.0);
        p.x += vx * clampedDt;
        p.y += vy * clampedDt;

        if (p.x > this.width + 6) {
          p.x = -4;
          p.y = p.kind === 'maple' || p.kind === 'sakura' || p.kind === 'ginkgo'
            ? 85 + Math.random() * 140
            : 75 + Math.random() * (this.height - 85);
        }
        if (p.y < 36) p.y = this.height - 10;
        if (p.y > this.height + 4) p.y = 78 + Math.random() * 140;
      }

      // 6. 更新 5 位风力交互行人
      this._updatePedestrians(clampedDt, s, gust);

      // 7. 鼠标手绘风场衰减与手绘卷起花瓣粒子
      this.cursorActive = Math.max(0, this.cursorActive - clampedDt * 2.4);
      this.cursorVel.x *= Math.pow(0.08, clampedDt);
      this.cursorVel.y *= Math.pow(0.08, clampedDt);
      for (let i = this.cursorParticles.length - 1; i >= 0; i--) {
        const cp = this.cursorParticles[i];
        cp.age += clampedDt;
        if (cp.age >= cp.life) {
          this.cursorParticles.splice(i, 1);
          continue;
        }
        cp.vx += (s * 42) * clampedDt;
        cp.vy += 12 * clampedDt;
        cp.x += cp.vx * clampedDt;
        cp.y += cp.vy * clampedDt;
      }

      // 8. 河面小木船随风漂流（绕开中间木桥）
      this.boat.bobPhase += clampedDt * (3.2 + s * 3.8);
      this.boat.x += (6.0 + s * 22.0) * clampedDt;
      if (this.boat.x > this.width + 20) this.boat.x = -22;

      // 9. 微风花海蝴蝶（晴日/日落且风力柔和时翩翩起舞，大风被吹向右方）
      for (let i = 0; i < this.butterflies.length; i++) {
        const bf = this.butterflies[i];
        bf.phase += clampedDt * 14;
        const windPush = Math.max(0, s - 0.42) * 95;
        bf.x += (bf.vx + windPush) * clampedDt;
        bf.y += (bf.vy + Math.sin(bf.phase * 0.4) * 14) * clampedDt;
        if (Math.random() < 0.03) {
          bf.vx = (Math.random() - 0.5) * 18;
          bf.vy = (Math.random() - 0.5) * 12;
        }
        if (bf.x > this.width + 10) bf.x = -8;
        if (bf.x < -10) bf.x = this.width + 8;
        if (bf.y < 176) bf.vy = Math.abs(bf.vy);
        if (bf.y > this.height - 10) bf.vy = -Math.abs(bf.vy);
      }

      // 10. 星夜萤火虫随风起舞
      if (this.atmosphere === 2) {
        for (let i = 0; i < this.fireflies.length; i++) {
          const ff = this.fireflies[i];
          ff.phase += clampedDt * (2.6 + ff.speed * 1.5);
          const vx = (Math.cos(ff.phase * 0.7) * 8 + s * 54) * ff.speed;
          const vy = Math.sin(ff.phase) * 11 - 2.2;
          ff.x += vx * clampedDt;
          ff.y += vy * clampedDt;
          if (ff.x > this.width + 8) ff.x = -6;
          if (ff.x < -8) ff.x = this.width + 6;
          if (ff.y < 88) ff.y = this.height - 14;
          if (ff.y > this.height - 8) ff.y = 140;
        }
      }

      // 11. 暴雨斜雨与闪电计时器
      if (this.atmosphere === 3) {
        const rainWindVx = 38 + s * 170;
        for (let i = 0; i < this.raindrops.length; i++) {
          const rd = this.raindrops[i];
          rd.x += rainWindVx * clampedDt;
          rd.y += rd.speed * clampedDt;
          if (rd.y > this.height + 10 || rd.x > this.width + 16) {
            rd.x = Math.random() * (this.width + 140) - 120;
            rd.y = -12 - Math.random() * 24;
          }
        }
        this.lightningFlash = Math.max(0, this.lightningFlash - clampedDt * 3.8);
        this.lightningTimer -= clampedDt;
        if (this.lightningTimer <= 0) {
          this.lightningFlash = 1.0;
          this.lightningTimer = 3.2 + Math.random() * 4.0;
          // 生成一道锯齿像素闪电
          const startX = 110 + Math.random() * (this.width - 220);
          const pts = [{ x: startX, y: 0 }];
          let cx = startX;
          let cy = 0;
          while (cy < 92) {
            cx += (Math.random() - 0.45) * 18;
            cy += 11 + Math.random() * 10;
            pts.push({ x: cx, y: cy });
          }
          this.lightningBolt = pts;
        }
      }
    }

    _updatePedestrians(dt, s, gust) {
      const getPathBounds = this.anchors.getPathBounds;

      // ① 草帽旅人：风越大越慢；s >= 0.72 触发草帽吹飞！
      const ht = this.hatTraveler;
      const htSpeed = Math.max(2.2, 16.0 * (1.0 - s * 0.78));
      ht.walkCycle += dt * (2.6 + (1.0 - s * 0.5) * 4.0);
      ht.y += ht.dir * htSpeed * dt;
      if (ht.y > 318) { ht.y = 318; ht.dir = -1; }
      if (ht.y < 248) { ht.y = 248; ht.dir = 1; }
      const htPath = getPathBounds(ht.y);
      const htX = htPath.cx - 4 + (s > 0.65 ? Math.sin(this.time * 12) * 1.1 : 0);

      if (!ht.hatOff && s >= 0.74 && gust > 0.58 && ht.hatCooldown <= 0) {
        ht.hatOff = true;
        ht.hatX = htX;
        ht.hatY = ht.y - 12;
        ht.hatVx = 58 + s * 45;
        ht.hatVy = -26 - Math.random() * 12;
        ht.hatRot = 0;
      }
      if (ht.hatCooldown > 0) ht.hatCooldown -= dt;

      if (ht.hatOff) {
        ht.hatX += (ht.hatVx + s * 42) * dt;
        ht.hatVy += 26 * dt;
        ht.hatY += ht.hatVy * dt + Math.sin(this.time * 14) * 14 * dt;
        ht.hatRot += dt * 11;
        // 飞出画面右侧或风力减弱时重新戴回草帽（留一点冷却方便再次欣赏吹飞瞬间）
        if (ht.hatX > this.width + 18 || s < 0.58) {
          ht.hatOff = false;
          ht.hatCooldown = s >= 0.74 ? 2.8 : 0.6;
        }
      }

      // ② 红阳伞少女：风越大步履越艰难，s >= 0.74 阳伞吹翻开花并被风推得踉跄
      const ug = this.umbrellaGirl;
      ug.inverted = s >= 0.74;
      const ugSpeed = ug.inverted ? 2.4 : Math.max(3.5, 14.5 * (1.0 - s * 0.72));
      ug.walkCycle += dt * (ug.inverted ? 6.5 : 4.2);
      ug.y += ug.dir * ugSpeed * dt;
      if (ug.y > 416) { ug.y = 416; ug.dir = -1; }
      if (ug.y < 342) { ug.y = 342; ug.dir = 1; }
      // 大风阵风袭来时向右轻微踉跄滑步
      const targetStumble = ug.inverted ? (2.5 + gust * 4.0) : s * 1.4;
      ug.stumbleX += (targetStumble - ug.stumbleX) * Math.min(1, dt * 6);

      // ③ 红披风旅人：桥头与上段花路，强风时弓身顶风慢行
      const ct = this.capeTraveler;
      const ctSpeed = Math.max(2.6, 17.5 * (1.0 - s * 0.80));
      ct.walkCycle += dt * (3.0 + (1.0 - s * 0.4) * 4.5);
      ct.y += ct.dir * ctSpeed * dt;
      if (ct.y > 224) { ct.y = 224; ct.dir = -1; }
      if (ct.y < 170) { ct.y = 170; ct.dir = 1; }
      ct.stumbleX = s > 0.65 ? (1.5 + gust * 2.5) : 0;

      // ④ 提花篮农妇：村口石径（木屋门前独立区段），狂风 >= 0.82 蹲身避风
      const bw = this.basketWoman;
      bw.crouching = s >= 0.82;
      if (!bw.crouching) {
        // 逆风（向左走）比顺风（向右走）慢很多，极具真实物理感！
        const moveFactor = bw.dir < 0 ? Math.max(0.18, 1.0 - s * 0.92) : (1.0 + s * 0.35);
        bw.x += bw.dir * 12.0 * moveFactor * dt;
        bw.walkCycle += dt * (3.5 + moveFactor * 2.5);
        if (bw.x > 218) { bw.x = 218; bw.dir = -1; }
        if (bw.x < 186) { bw.x = 186; bw.dir = 1; }
      }

      // ⑤ 放风筝小孩 & 小白狗（桥东开阔草坪）
      const kk = this.kiteKid;
      const targetKiteX = kk.x + 26 + s * 118 + Math.sin(this.time * 2.4) * (6 + s * 10);
      const targetKiteY = 88 - s * 56 + Math.cos(this.time * (2.2 + s * 3.0)) * (5 + s * 7);
      kk.kiteX += (targetKiteX - kk.kiteX) * Math.min(1, dt * 4.5);
      kk.kiteY += (targetKiteY - kk.kiteY) * Math.min(1, dt * 4.5);

      if (s < 0.78) {
        kk.dogX += kk.dogDir * (14 + s * 6) * dt;
        kk.dogHop += dt * 11;
        if (kk.dogX > 416) kk.dogDir = -1;
        if (kk.dogX < 368) kk.dogDir = 1;
      }
    }

    /**
     * 在 640x440 原生像素叠加层上绘制全场景动态元素
     */
    renderPixelFX(ctx, options) {
      ctx.clearRect(0, 0, this.width, this.height);
      if (options.hideAllFX) return;

      const s = this.strength;
      const gust = this.getCurrentGust();

      if (options.showVillageFX) {
        // 0. 星空繁星与弯月（星月萤火模式） / 丁达尔斜光束（晴日与日落）
        if (this.atmosphere === 2) {
          this._drawStarsAndMoon(ctx);
        } else if (this.atmosphere === 0 || this.atmosphere === 1) {
          this._drawGodRays(ctx);
        }

        // 1. 流动天空像素白云（随四时空自动染霞/夜色/乌云）
        this._drawClouds(ctx);
        // 2. 远空复古热气球与滑翔飞鸟
        this._drawHotAirBalloon(ctx);
        if (this.atmosphere !== 2) this._drawBirds(ctx);
        // 3. 远方山脊 3 座小风车叶片
        this.anchors.distantWindmills.forEach((m, idx) => {
          this._drawSimpleBlades(ctx, m.x, m.y, m.r, this.distantAngles[idx], this.atmosphere === 2 ? '#b8d0eb' : '#ffffff');
        });
        // 4. 巨型荷兰磨坊大叶片
        this._drawGiantWindmill(ctx, this.anchors.bigWindmill.x, this.anchors.bigWindmill.y, this.bigWheelAngle, s);
        // 5. 红顶小屋烟囱长炊烟
        this._drawSmoke(ctx);
        // 6. 屋旁庆典三角彩旗 & 迎风狂舞的晾衣绳
        this._drawBuntingAndClothesline(ctx, s, gust);
        // 7. 屋旁四色小风车（红黄蓝绿）
        this._drawFourColorPinwheel(ctx, this.anchors.smallPinwheel.x, this.anchors.smallPinwheel.y, this.smallPinwheelAngle);
        // 8. 河面漂流小木船、岸边随风摇曳芦苇与河岸水车
        this._drawRiverBoatAndReeds(ctx, s);
        this._drawWaterwheel(ctx, this.anchors.waterwheel.x, this.anchors.waterwheel.y, this.waterwheelAngle);
        // 9. 5 位风力交互行人 + 放风筝小孩 + 小白狗
        if (options.showPedestrians !== false) {
          this._drawKiteAndDog(ctx, s);
          this._drawBasketWoman(ctx, s);
          this._drawCapeTraveler(ctx, s, gust);
          this._drawHatTraveler(ctx, s);
          this._drawUmbrellaGirl(ctx, s);
        }

        // 10. 日落/星夜暖光窗口与路灯灯晕
        if (this.atmosphere === 1 || this.atmosphere === 2) {
          this._drawWarmLampHalos(ctx);
        }
      }

      // 11. 微风花海蝴蝶（仅晴日与日落、且风力非极端狂风时飞舞）
      if (options.showPollen && (this.atmosphere === 0 || this.atmosphere === 1) && s < 0.72) {
        this._drawButterflies(ctx);
      }

      // 12. 可视化气流风痕丝带
      if (options.showWindRibbons && s > 0.25) {
        this._drawWindRibbons(ctx, s);
      }

      // 13. 漫天樱花/红枫/银杏/花瓣/蒲公英风暴 + 鼠标手绘卷起的花瓣
      if (options.showPollen) {
        this._drawBotanicalParticles(ctx, s);
      }
      this._drawCursorParticles(ctx);

      // 14. 星夜发光萤火虫（大风拉出金色光轨！）
      if (this.atmosphere === 2) {
        this._drawFireflies(ctx, s);
      }

      // 15. 暴雨斜雨与闪电光柱
      if (this.atmosphere === 3) {
        this._drawRainAndLightning(ctx, s);
      }
    }

    _drawStarsAndMoon(ctx) {
      // 柔和圆形月晕 + 圆润像素弯月（右上夜空）
      const mx = 532;
      const my = 24;
      const moonGrad = ctx.createRadialGradient(mx, my, 3, mx, my, 22);
      moonGrad.addColorStop(0, 'rgba(255, 248, 210, 0.34)');
      moonGrad.addColorStop(0.55, 'rgba(180, 214, 255, 0.12)');
      moonGrad.addColorStop(1, 'rgba(180, 214, 255, 0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(mx - 22, my - 22, 44, 44);

      for (let oy = -7; oy <= 7; oy++) {
        for (let ox = -7; ox <= 7; ox++) {
          const inOuter = ox * ox + oy * oy <= 46;
          const inCut = (ox - 3.2) * (ox - 3.2) + (oy + 1.2) * (oy + 1.2) <= 34;
          if (inOuter && !inCut) {
            ctx.fillStyle = ox < -1 ? '#fffbe0' : '#f2df9b';
            ctx.fillRect(mx + ox, my + oy, 1, 1);
          }
        }
      }

      // 闪烁繁星
      for (let i = 0; i < this.stars.length; i++) {
        const st = this.stars[i];
        const tw = 0.45 + 0.55 * Math.sin(this.time * 3.2 + st.phase);
        ctx.fillStyle = `rgba(240, 248, 255, ${tw.toFixed(2)})`;
        ctx.fillRect(st.x, st.y, 1, 1);
        if (st.bright && tw > 0.78) {
          ctx.fillStyle = 'rgba(200, 230, 255, 0.55)';
          ctx.fillRect(st.x - 1, st.y, 3, 1);
          ctx.fillRect(st.x, st.y - 1, 1, 3);
        }
      }
    }

    _drawGodRays(ctx) {
      ctx.save();
      const col = this.atmosphere === 1
        ? 'rgba(255, 206, 118, 0.09)'
        : 'rgba(255, 252, 224, 0.055)';
      ctx.fillStyle = col;
      [0, 1, 2].forEach((idx) => {
        const baseX = 28 + idx * 62 + Math.sin(this.time * 0.4 + idx) * 8;
        ctx.beginPath();
        ctx.moveTo(baseX, 0);
        ctx.lineTo(baseX + 26, 0);
        ctx.lineTo(baseX + 160, 210);
        ctx.lineTo(baseX + 110, 210);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }

    _drawWarmLampHalos(ctx) {
      if (!this.anchors.warmLights) return;
      const intensity = this.atmosphere === 2 ? 0.36 : 0.20;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.anchors.warmLights.forEach((lt) => {
        const flicker = 0.92 + 0.08 * Math.sin(this.time * 7.5 + lt.x);
        const r = lt.r * (this.atmosphere === 2 ? 1.15 : 0.85);
        const grad = ctx.createRadialGradient(lt.x, lt.y, 1, lt.x, lt.y, r);
        grad.addColorStop(0, `rgba(255, 222, 128, ${(intensity * flicker).toFixed(2)})`);
        grad.addColorStop(0.5, `rgba(255, 165, 64, ${(intensity * 0.45 * flicker).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(Math.round(lt.x - r), Math.round(lt.y - r), Math.round(r * 2), Math.round(r * 2));
      });
      ctx.restore();
    }

    _drawRiverBoatAndReeds(ctx, s) {
      // 岸边随风弯折的像素芦苇丛
      this.reeds.forEach((rx, idx) => {
        const bend = Math.round(s * 4.5 + Math.sin(this.time * (3.5 + s * 5) + idx) * (0.8 + s * 1.4));
        const ry = 152;
        ctx.fillStyle = '#3a7a34';
        ctx.fillRect(rx, ry, 1, 3);
        ctx.fillRect(rx + Math.round(bend * 0.5), ry - 3, 1, 3);
        ctx.fillStyle = '#7c5334'; // 芦苇棕穗
        ctx.fillRect(rx + bend, ry - 5, 2, 2);
      });

      // 河面漂流小木船（在桥下穿过时隐藏避免穿模）
      const bx = Math.round(this.boat.x);
      if (bx > 290 && bx < 346) return;
      const by = Math.round(156 + Math.sin(this.boat.bobPhase) * 1.3);
      ctx.fillStyle = 'rgba(220, 245, 255, 0.55)';
      ctx.fillRect(bx - 8, by + 3, 16, 1); // 水波纹
      ctx.fillStyle = '#7a4927';
      ctx.fillRect(bx - 6, by, 12, 3);
      ctx.fillRect(bx - 7, by - 1, 14, 1);
      ctx.fillStyle = '#b07142';
      ctx.fillRect(bx - 5, by, 10, 1);
      // 船头随风鼓起的迷你白帆与小红旗
      const sailBillow = Math.round(1 + s * 3);
      ctx.fillStyle = '#5c361d';
      ctx.fillRect(bx, by - 9, 1, 9);
      ctx.fillStyle = '#fff8e6';
      ctx.fillRect(bx + 1, by - 8, 3 + sailBillow, 5);
      ctx.fillStyle = '#e8453a';
      ctx.fillRect(bx + 1, by - 9, 2 + Math.round(s * 2), 1);
    }

    _drawButterflies(ctx) {
      for (let i = 0; i < this.butterflies.length; i++) {
        const bf = this.butterflies[i];
        const x = Math.round(bf.x);
        const y = Math.round(bf.y);
        const open = Math.sin(bf.phase) > 0;
        ctx.fillStyle = bf.color;
        if (open) {
          ctx.fillRect(x - 2, y - 1, 2, 2);
          ctx.fillRect(x + 1, y - 1, 2, 2);
        } else {
          ctx.fillRect(x, y - 2, 1, 3);
        }
      }
    }

    _drawFireflies(ctx, s) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.fireflies.length; i++) {
        const ff = this.fireflies[i];
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(ff.phase));
        const x = Math.round(ff.x);
        const y = Math.round(ff.y);
        // 外圈柔和荧光晕
        ctx.fillStyle = `rgba(218, 255, 110, ${(glow * 0.28).toFixed(2)})`;
        ctx.fillRect(x - 2, y - 2, 5, 5);
        // 强风拖出金色像素光轨
        if (s > 0.35) {
          const trail = Math.round(2 + s * 5);
          ctx.fillStyle = `rgba(255, 224, 102, ${(glow * 0.45).toFixed(2)})`;
          ctx.fillRect(x - trail, y, trail, 1);
        }
        ctx.fillStyle = ff.hue;
        ctx.fillRect(x, y, 1, 1);
      }
      ctx.restore();
    }

    _drawRainAndLightning(ctx, s) {
      // 斜飞像素雨丝（倾角随风力剧增！）
      const slant = 2 + Math.round(s * 7);
      ctx.fillStyle = 'rgba(205, 232, 255, 0.52)';
      for (let i = 0; i < this.raindrops.length; i++) {
        const rd = this.raindrops[i];
        const rx = Math.round(rd.x);
        const ry = Math.round(rd.y);
        const segs = 3;
        for (let k = 0; k < segs; k++) {
          ctx.fillRect(rx + Math.round((k / segs) * slant), ry + Math.round((k / segs) * rd.len), 1, 2);
        }
      }
      // 闪电折线
      if (this.lightningFlash > 0.35 && this.lightningBolt) {
        ctx.save();
        ctx.strokeStyle = `rgba(235, 248, 255, ${this.lightningFlash.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        this.lightningBolt.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawCursorParticles(ctx) {
      for (let i = 0; i < this.cursorParticles.length; i++) {
        const cp = this.cursorParticles[i];
        const alpha = Math.max(0, 1.0 - cp.age / cp.life);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = cp.color;
        ctx.fillRect(Math.round(cp.x), Math.round(cp.y), cp.size, cp.size);
      }
      ctx.globalAlpha = 1.0;
    }

    _drawClouds(ctx) {
      const topCol = this.atmosphere === 1 ? '#ffd8a8'
                   : this.atmosphere === 2 ? '#233659'
                   : this.atmosphere === 3 ? '#465466'
                   : '#ffffff';
      const botCol = this.atmosphere === 1 ? '#e88b76'
                   : this.atmosphere === 2 ? '#162440'
                   : this.atmosphere === 3 ? '#2c3645'
                   : '#d4ebff';
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        const x = Math.round(c.x);
        const y = Math.round(c.y);
        const sc = c.scale;
        ctx.fillStyle = botCol;
        ctx.fillRect(Math.round(x - 16 * sc), Math.round(y + 3 * sc), Math.round(32 * sc), Math.round(5 * sc));
        ctx.fillStyle = topCol;
        ctx.fillRect(Math.round(x - 13 * sc), Math.round(y - 2 * sc), Math.round(26 * sc), Math.round(6 * sc));
        ctx.fillRect(Math.round(x - 7 * sc), Math.round(y - 6 * sc), Math.round(14 * sc), Math.round(5 * sc));
        ctx.fillRect(Math.round(x + 4 * sc), Math.round(y - 4 * sc), Math.round(9 * sc), Math.round(4 * sc));
      }
    }

    _drawHotAirBalloon(ctx) {
      const bx = Math.round(this.balloon.x);
      const by = Math.round(this.balloon.y + Math.sin(this.balloon.bobPhase) * 2.5);
      // 彩条气球囊
      ctx.fillStyle = '#e84a3c';
      ctx.fillRect(bx - 5, by - 9, 10, 9);
      ctx.fillRect(bx - 4, by - 11, 8, 2);
      ctx.fillRect(bx - 3, by, 6, 2);
      ctx.fillStyle = '#ffd64a';
      ctx.fillRect(bx - 2, by - 11, 4, 13);
      ctx.fillStyle = '#fff9d6';
      ctx.fillRect(bx - 4, by - 8, 1, 5);
      // 吊绳与小篮
      ctx.fillStyle = '#6b4328';
      ctx.fillRect(bx - 2, by + 2, 1, 3);
      ctx.fillRect(bx + 1, by + 2, 1, 3);
      ctx.fillRect(bx - 2, by + 5, 4, 3);
    }

    _drawBirds(ctx) {
      ctx.fillStyle = '#2d4661';
      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        const x = Math.round(b.x);
        const y = Math.round(b.y + Math.sin(b.phase * 0.5) * 1.5);
        const wingUp = Math.sin(b.phase) > 0;
        ctx.fillRect(x, y, 2, 1);
        ctx.fillRect(x - 2, wingUp ? y - 1 : y + 1, 2, 1);
        ctx.fillRect(x + 2, wingUp ? y - 1 : y + 1, 2, 1);
      }
    }

    _drawSimpleBlades(ctx, cx, cy, r, angle, color) {
      ctx.fillStyle = color;
      for (let b = 0; b < 3; b++) {
        const a = angle + b * ((Math.PI * 2) / 3);
        for (let k = 1; k <= r; k++) {
          ctx.fillRect(Math.round(cx + Math.cos(a) * k), Math.round(cy + Math.sin(a) * k), 1, 1);
        }
      }
    }

    _drawGiantWindmill(ctx, cx, cy, angle, s) {
      const len = 25;
      // 强风时加一层淡淡动感旋转残影
      if (s > 0.65) {
        ctx.fillStyle = 'rgba(255, 250, 232, 0.22)';
        for (let b = 0; b < 4; b++) {
          const a = angle - 0.18 + b * (Math.PI / 2);
          for (let r = 5; r <= len; r += 2) {
            ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 2, 2);
          }
        }
      }

      for (let b = 0; b < 4; b++) {
        const a = angle + b * (Math.PI / 2);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pxDir = -sa;
        const pyDir = ca;

        for (let r = 2; r <= len; r++) {
          const bx = Math.round(cx + ca * r);
          const by = Math.round(cy + sa * r);
          ctx.fillStyle = '#5c361e';
          ctx.fillRect(bx, by, 2, 2);
          // 帆布格翼
          if (r >= 6) {
            const sailW = r > 18 ? 4 : 5;
            for (let w = 2; w <= sailW; w++) {
              const sx = Math.round(cx + ca * r + pxDir * w);
              const sy = Math.round(cy + sa * r + pyDir * w);
              ctx.fillStyle = (r % 5 === 0) ? '#b58d63' : '#f7efd9';
              ctx.fillRect(sx, sy, 1, 1);
            }
          }
        }
      }
      ctx.fillStyle = '#472815';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
      ctx.fillStyle = '#f5cf64';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }

    _drawFourColorPinwheel(ctx, cx, cy, angle) {
      const bladeColors = ['#ffd43b', '#3fa3f5', '#f04a3e', '#58cf62'];
      for (let b = 0; b < 4; b++) {
        const a = angle + b * (Math.PI / 2);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pxDir = -sa;
        const pyDir = ca;
        ctx.fillStyle = bladeColors[b];
        for (let r = 1; r <= 7; r++) {
          const wMax = r < 5 ? r : 8 - r;
          for (let w = 0; w <= wMax; w++) {
            ctx.fillRect(Math.round(cx + ca * r + pxDir * w), Math.round(cy + sa * r + pyDir * w), 1, 1);
          }
        }
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }

    _drawWaterwheel(ctx, cx, cy, angle) {
      // 木轮外圈与辐条
      for (let i = 0; i < 16; i++) {
        const a = angle + (i / 16) * Math.PI * 2;
        const rx = Math.round(cx + Math.cos(a) * 11);
        const ry = Math.round(cy + Math.sin(a) * 11);
        ctx.fillStyle = i % 2 === 0 ? '#784929' : '#a3683e';
        ctx.fillRect(rx - 1, ry - 1, 3, 2);
      }
      for (let b = 0; b < 6; b++) {
        const a = angle + b * (Math.PI / 3);
        ctx.fillStyle = '#5c361d';
        for (let r = 1; r <= 11; r++) {
          ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
        }
      }
      ctx.fillStyle = '#3e2312';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      // 飞溅水花
      ctx.fillStyle = '#e8f8ff';
      for (let i = 0; i < this.splashParticles.length; i++) {
        const sp = this.splashParticles[i];
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 1, 1);
      }
    }

    _drawSmoke(ctx) {
      for (let i = 0; i < this.smokeParticles.length; i++) {
        const p = this.smokeParticles[i];
        const t = p.age / p.life;
        const alpha = Math.max(0, (1.0 - t) * 0.78);
        const sz = t < 0.25 ? 2 : t < 0.6 ? 4 : 5;
        ctx.fillStyle = `rgba(248, 251, 255, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
      }
    }

    _drawBuntingAndClothesline(ctx, s, gust) {
      // A. 木屋与磨坊之间的庆典三角彩旗串 (x=54..94, y=94..108)
      const flagColors = ['#ff5247', '#ffd845', '#4cb5ff', '#ff85b8', '#68db77'];
      for (let x = 54; x <= 94; x++) {
        const t = (x - 54) / 40;
        const sag = Math.sin(t * Math.PI) * (5 - s * 2.5);
        const y = Math.round(98 + t * 8 + sag + Math.sin(this.time * (5 + s * 8) - x * 0.2) * s * 1.4);
        ctx.fillStyle = '#5c4330';
        ctx.fillRect(x, y, 1, 1);

        if ((x - 57) % 8 === 0 && x < 91) {
          const idx = Math.floor((x - 57) / 8) % flagColors.length;
          const blow = Math.round(s * 4.5 + Math.sin(this.time * (8 + s * 10) + idx) * s * 1.8);
          ctx.fillStyle = flagColors[idx];
          ctx.fillRect(x, y + 1, 4, 2);
          ctx.fillRect(x + Math.round(blow * 0.5), y + 3, 3, 2);
          ctx.fillRect(x + blow, y + 5, 2, 1);
        }
      }

      // B. 屋右晾衣绳与迎风狂舞的彩色衣物 (x = 223..283, y = 128)
      const x1 = this.anchors.clotheslineStart.x;
      const x2 = this.anchors.clotheslineEnd.x;
      const baseY = this.anchors.clotheslineStart.y;
      for (let x = x1; x <= x2; x++) {
        const t = (x - x1) / (x2 - x1);
        const sag = Math.sin(t * Math.PI) * (3.5 - s * 1.8);
        ctx.fillStyle = '#dcd4c0';
        ctx.fillRect(x, Math.round(baseY + sag), 1, 1);
      }

      const clothes = [
        { offset: 8, col: '#f7f9fc', w: 7, h: 9 },   // 白衬衫
        { offset: 21, col: '#e84338', w: 5, h: 10 }, // 红围巾
        { offset: 33, col: '#4a90e2', w: 7, h: 8 },  // 蓝围裙
        { offset: 47, col: '#ffd447', w: 6, h: 8 },  // 黄毛巾
      ];
      clothes.forEach((item, idx) => {
        const anchorX = x1 + item.offset;
        const t = item.offset / (x2 - x1);
        const anchorY = Math.round(baseY + Math.sin(t * Math.PI) * (3.5 - s * 1.8));
        ctx.fillStyle = item.col;
        for (let row = 0; row < item.h; row++) {
          const rt = row / item.h;
          const flutter = Math.sin(this.time * (6 + s * 14) - row * 0.5 + idx * 1.7) * (0.4 + s * 2.2);
          const windPush = rt * (s * 9.5 + gust * s * 3.5);
          // 风越大衣物越向右拉平抬起！
          const dy = Math.round(row * (1.0 - s * 0.42));
          const dx = Math.round(windPush + flutter * rt);
          ctx.fillRect(anchorX + dx, anchorY + 1 + dy, item.w, 1);
        }
      });
    }

    // ================= 5 位风力交互行人 =================

    _drawHatTraveler(ctx, s) {
      const ht = this.hatTraveler;
      const { cx } = this.anchors.getPathBounds(ht.y);
      const x = Math.round(cx - 5 + (s > 0.7 ? Math.sin(this.time * 12) * 1 : 0));
      const y = Math.round(ht.y);
      const step = Math.round(Math.sin(ht.walkCycle) * (s > 0.7 ? 1 : 2));
      const lean = s > 0.55 ? 2 : s > 0.28 ? 1 : 0; // 顶风身体微倾

      // 影子
      ctx.fillStyle = 'rgba(40,55,35,0.4)';
      ctx.fillRect(x - 4, y + 6, 9, 3);
      // 双腿迈步
      ctx.fillStyle = '#3b5382';
      ctx.fillRect(x - 2, y + 2 + Math.max(0, step), 2, 5);
      ctx.fillRect(x + 1, y + 2 + Math.max(0, -step), 2, 5);
      // 身体与背带裤
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(x - 3 + lean, y - 5, 7, 7);
      ctx.fillStyle = '#4e6da8';
      ctx.fillRect(x - 2 + lean, y - 2, 5, 4);
      // 头部
      ctx.fillStyle = '#f5cca6';
      ctx.fillRect(x - 2 + lean, y - 10, 5, 5);
      ctx.fillStyle = '#2b211a';
      ctx.fillRect(x - 1 + lean, y - 8, 1, 1);
      ctx.fillRect(x + 1 + lean, y - 8, 1, 1);

      if (!ht.hatOff) {
        // 戴着草帽：中风时一手抬起按住草帽！
        if (s > 0.30) {
          ctx.fillStyle = '#f5cca6';
          ctx.fillRect(x - 4 + lean, y - 9, 2, 5); // 捂帽手
        } else {
          ctx.fillStyle = '#f5cca6';
          ctx.fillRect(x - 4, y - 4 + step, 1, 4);
          ctx.fillRect(x + 4, y - 4 - step, 1, 4);
        }
        // 草帽本体
        ctx.fillStyle = '#efd06e';
        ctx.fillRect(x - 6 + lean, y - 12, 13, 2);
        ctx.fillStyle = '#f7e088';
        ctx.fillRect(x - 4 + lean, y - 15, 9, 3);
        ctx.fillStyle = '#d93d32';
        ctx.fillRect(x - 4 + lean, y - 13, 9, 1);
        // 随风向右水平飘飞的红帽带
        const ribLen = Math.round(3 + s * 8);
        for (let r = 0; r < ribLen; r++) {
          const ry = y - 13 + Math.round(Math.sin(this.time * (8 + s * 12) - r * 0.6) * (0.4 + s * 1.2));
          ctx.fillStyle = '#e8453a';
          ctx.fillRect(x + 5 + lean + r, ry, 1, 1);
        }
      } else {
        // 草帽被吹飞！乱发向右横吹 + 双手惊慌抬起 + 感叹号气泡
        ctx.fillStyle = '#5c3b24';
        ctx.fillRect(x - 2 + lean, y - 11, 6, 2);
        ctx.fillRect(x + 3 + lean, y - 11, 3, 1); // 吹乱的头发
        ctx.fillStyle = '#f5cca6';
        ctx.fillRect(x - 4 + lean, y - 9, 1, 5);
        ctx.fillRect(x + 4 + lean, y - 9, 1, 5);

        // 头顶像素惊叹号气泡 "!"
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 3 + lean, y - 22, 7, 8);
        ctx.fillStyle = '#e6392e';
        ctx.fillRect(x + lean, y - 21, 1, 4);
        ctx.fillRect(x + lean, y - 16, 1, 1);

        // 空中翻滚飞走的草帽！
        const hx = Math.round(ht.hatX);
        const hy = Math.round(ht.hatY);
        const flip = Math.sin(ht.hatRot) > 0;
        ctx.fillStyle = '#efd06e';
        ctx.fillRect(hx - 6, hy, 12, 2);
        ctx.fillStyle = '#f7e088';
        ctx.fillRect(hx - 4, flip ? hy - 3 : hy + 2, 8, 3);
        ctx.fillStyle = '#d93d32';
        ctx.fillRect(hx - 4, flip ? hy - 1 : hy + 2, 8, 1);
      }
    }

    _drawUmbrellaGirl(ctx, s) {
      const ug = this.umbrellaGirl;
      const { cx } = this.anchors.getPathBounds(ug.y);
      const x = Math.round(cx + 5 + ug.stumbleX);
      const y = Math.round(ug.y);
      const step = Math.round(Math.sin(ug.walkCycle) * 1.8);
      const braceLean = ug.inverted ? -2 : s > 0.35 ? -1 : 0; // 强风拽伞身体后仰死蹬！

      // 影子
      ctx.fillStyle = 'rgba(40,55,35,0.4)';
      ctx.fillRect(x - 5, y + 6, 10, 3);
      // 腿与长裙（裙摆被风猛烈吹向右方！）
      ctx.fillStyle = '#f5cca6';
      ctx.fillRect(x - 2, y + 3 + Math.max(0, step), 2, 4);
      ctx.fillRect(x + 1, y + 3 + Math.max(0, -step), 2, 4);

      // 飘飞长裙
      const skirtBlow = Math.round(s * 6.5);
      ctx.fillStyle = '#f282a8';
      ctx.fillRect(x - 3 + braceLean, y - 4, 7, 5);
      ctx.fillRect(x - 4 + braceLean, y + 1, 8 + skirtBlow, 3);
      ctx.fillStyle = '#ffd1e3';
      ctx.fillRect(x - 2 + braceLean, y - 4, 5, 2);

      // 头与随风横飞的长发
      ctx.fillStyle = '#f5cca6';
      ctx.fillRect(x - 2 + braceLean, y - 9, 5, 5);
      ctx.fillStyle = '#3b2820';
      ctx.fillRect(x - 3 + braceLean, y - 10, 7, 2);
      const hairLen = Math.round(3 + s * 9);
      for (let h = 0; h < hairLen; h++) {
        const hy = y - 8 + Math.round(Math.sin(this.time * (9 + s * 10) - h * 0.5) * (0.4 + s * 1.4));
        ctx.fillRect(x + 3 + braceLean + h, hy, 2, 2);
      }

      // 红阳伞（微风正撑 -> 中风斜倾顶风 -> 狂风吹翻开花！）
      const ux = x + braceLean + (ug.inverted ? 3 : 0);
      const uy = y - 15;
      // 伞柄
      ctx.fillStyle = '#5c3a24';
      ctx.fillRect(ux, uy, 1, 13);

      if (!ug.inverted) {
        // 正常 / 斜倾阳伞
        const tilt = s > 0.35 ? 2 : 0;
        ctx.fillStyle = '#e33b3b';
        ctx.fillRect(ux - 8 - tilt, uy - 2, 17, 3);
        ctx.fillRect(ux - 6 - tilt, uy - 4, 13, 2);
        ctx.fillRect(ux - 3 - tilt, uy - 5, 7, 1);
        ctx.fillStyle = '#ff8080';
        ctx.fillRect(ux - 5 - tilt, uy - 4, 4, 2);
      } else {
        // 狂风把红阳伞吹翻成 V 字开花状！
        const shake = Math.round(Math.sin(this.time * 24) * 1.2);
        ctx.fillStyle = '#e33b3b';
        ctx.fillRect(ux - 3 + shake, uy - 1, 7, 2);
        ctx.fillRect(ux - 6 + shake, uy - 3, 4, 2);
        ctx.fillRect(ux + 3 + shake, uy - 3, 4, 2);
        ctx.fillRect(ux - 9 + shake, uy - 6, 4, 3);
        ctx.fillRect(ux + 6 + shake, uy - 6, 4, 3);
        ctx.fillStyle = '#ffb3b3';
        ctx.fillRect(ux - 1 + shake, uy - 2, 3, 2);
        // 头顶像素汗滴（表达举步维艰！）
        const dropY = Math.round((this.time * 16) % 5);
        ctx.fillStyle = '#6ec8ff';
        ctx.fillRect(x - 6 + braceLean, y - 12 + dropY, 2, 3);
      }
    }

    _drawCapeTraveler(ctx, s, gust) {
      const ct = this.capeTraveler;
      const { cx } = this.anchors.getPathBounds(ct.y);
      const x = Math.round(cx + ct.stumbleX);
      const y = Math.round(ct.y);
      const step = Math.round(Math.sin(ct.walkCycle) * (s > 0.65 ? 1 : 2));
      const crouch = s > 0.65 ? 2 : s > 0.35 ? 1 : 0; // 强风明显压低重心弓身！

      ctx.fillStyle = 'rgba(40,55,35,0.4)';
      ctx.fillRect(x - 4, y + 6, 9, 3);

      // 猎猎狂舞的鲜红长披风（多段逐像素波浪带，越强风越水平飞扬！）
      const capeLen = Math.round(5 + s * 16 + gust * s * 4);
      for (let i = 0; i < capeLen; i++) {
        const t = i / Math.max(1, capeLen);
        const wave = Math.sin(this.time * (7 + s * 15) - i * 0.45) * (0.6 + s * 2.4) * t;
        const drop = (1.0 - s * 0.85) * i * 0.7;
        const pxX = x + 2 + Math.round(i * (0.35 + s * 0.75));
        const pxY = y - 6 + crouch + Math.round(drop + wave);
        ctx.fillStyle = i % 4 === 0 ? '#b82525' : '#e63932';
        ctx.fillRect(pxX, pxY, 2, Math.max(2, Math.round(4 - t * 2)));
      }

      // 身体与腿
      ctx.fillStyle = '#333d4d';
      ctx.fillRect(x - 2, y + 2 + Math.max(0, step), 2, 5);
      ctx.fillRect(x + 1, y + 2 + Math.max(0, -step), 2, 5);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - 3, y - 5 + crouch, 7, 7 - Math.floor(crouch * 0.5));
      // 头部 + 强风护脸手臂
      ctx.fillStyle = '#f5cca6';
      ctx.fillRect(x - 2, y - 10 + crouch, 5, 5);
      ctx.fillStyle = '#2d241e';
      ctx.fillRect(x - 3, y - 11 + crouch, 7, 2);
      if (s > 0.6) {
        ctx.fillStyle = '#f5cca6';
        ctx.fillRect(x - 4, y - 8 + crouch, 3, 2); // 抬臂遮风护脸
      }
    }

    _drawBasketWoman(ctx, s) {
      const bw = this.basketWoman;
      const x = Math.round(bw.x);
      const y = Math.round(bw.y);
      const crouch = bw.crouching ? 3 : 0;
      const step = bw.crouching ? 0 : Math.round(Math.sin(bw.walkCycle) * 1.5);

      ctx.fillStyle = 'rgba(35,68,28,0.4)';
      ctx.fillRect(x - 4, y + 5, 9, 2);
      ctx.fillStyle = '#5c4b3c';
      ctx.fillRect(x - 2, y + 2 + Math.max(0, step), 2, 4);
      ctx.fillRect(x + 1, y + 2 + Math.max(0, -step), 2, 4);
      // 围裙裙装
      ctx.fillStyle = '#3f8a6e';
      ctx.fillRect(x - 3, y - 4 + crouch, 7, 7 - crouch);
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(x - 2, y - 2 + crouch, 5, 4 - Math.floor(crouch * 0.5));
      // 头部与头巾
      ctx.fillStyle = '#f5cca6';
      ctx.fillRect(x - 2, y - 9 + crouch, 5, 5);
      ctx.fillStyle = '#f5c73d';
      ctx.fillRect(x - 3, y - 10 + crouch, 7, 2);
      ctx.fillRect(x + 3, y - 9 + crouch, Math.round(2 + s * 4), 1); // 头巾飘角
      // 手提鲜花篮
      ctx.fillStyle = '#a86e3b';
      ctx.fillRect(x + 3, y - 2 + crouch, 5, 4);
      ctx.fillStyle = '#ff6b96';
      ctx.fillRect(x + 4, y - 3 + crouch, 2, 2);
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(x + 6, y - 3 + crouch, 2, 2);

      // 狂风蹲身避风气泡
      if (bw.crouching) {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillRect(x - 4, y - 19, 9, 7);
        ctx.fillStyle = '#3a8ee6';
        ctx.fillRect(x - 2, y - 16, 5, 1);
        ctx.fillRect(x - 1, y - 14, 4, 1);
      }
    }

    _drawKiteAndDog(ctx, s) {
      const kk = this.kiteKid;
      const x = Math.round(kk.x);
      const y = Math.round(kk.y);
      const leanBack = s > 0.55 ? -2 : 0;

      // 小孩身体
      ctx.fillStyle = 'rgba(35,68,28,0.4)';
      ctx.fillRect(x - 3, y + 5, 7, 2);
      ctx.fillStyle = '#3b649c';
      ctx.fillRect(x - 2, y + 2, 2, 4);
      ctx.fillRect(x + 1, y + 2, 2, 4);
      ctx.fillStyle = '#ff9838';
      ctx.fillRect(x - 2 + leanBack, y - 3, 5, 5);
      ctx.fillStyle = '#f5cca6';
      ctx.fillRect(x - 2 + leanBack, y - 7, 4, 4);
      ctx.fillStyle = '#473020';
      ctx.fillRect(x - 2 + leanBack, y - 8, 5, 2);

      // 悬链弧线风筝绳（风越大拉得越绷直）
      const handX = x + 3 + leanBack;
      const handY = y - 2;
      const kx = Math.round(kk.kiteX);
      const ky = Math.round(kk.kiteY);
      const steps = 28;
      ctx.fillStyle = 'rgba(245, 245, 240, 0.72)';
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const sag = Math.sin(t * Math.PI) * (14 * (1.0 - s * 0.75));
        const lx = Math.round(handX + (kx - handX) * t);
        const ly = Math.round(handY + (ky - handY) * t + sag);
        ctx.fillRect(lx, ly, 1, 1);
      }

      // 菱形彩色像素风筝 + 飘舞彩尾
      ctx.fillStyle = '#ff4d42';
      ctx.fillRect(kx - 1, ky - 4, 3, 9);
      ctx.fillRect(kx - 4, ky - 1, 9, 3);
      ctx.fillStyle = '#ffd945';
      ctx.fillRect(kx - 2, ky - 2, 5, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(kx, ky, 1, 1);

      const tailCols = ['#4cb5ff', '#ffd945', '#ff6fa5', '#68db77', '#ffffff'];
      for (let t = 1; t <= 12; t++) {
        const tx = kx + 3 + Math.round(t * (0.9 + s * 0.8));
        const ty = ky + 2 + Math.round(Math.sin(this.time * (8 + s * 14) - t * 0.7) * (1.2 + s * 2.5));
        ctx.fillStyle = tailCols[t % tailCols.length];
        ctx.fillRect(tx, ty, 2, 1);
      }

      // 河岸草坪追花瓣的小白狗
      const dx = Math.round(kk.dogX);
      const hop = s >= 0.78 ? 0 : Math.round(Math.abs(Math.sin(kk.dogHop)) * 2.5);
      const dy = Math.round(kk.dogY - hop);
      ctx.fillStyle = 'rgba(35,68,28,0.35)';
      ctx.fillRect(dx - 3, kk.dogY + 3, 7, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dx - 3, dy, 6, 3);
      ctx.fillRect(kk.dogDir > 0 ? dx + 2 : dx - 4, dy - 2, 3, 3);
      ctx.fillStyle = '#d9b589'; // 棕耳朵
      ctx.fillRect(kk.dogDir > 0 ? dx + 2 : dx - 3, s >= 0.78 ? dy - 1 : dy - 2, 2, 1);
    }

    /**
     * 可视化半透明白色气流风痕（增强“风吹过整座山谷”的震撼动感）
     */
    _drawWindRibbons(ctx, s) {
      const activeRatio = Math.max(0, (s - 0.25) / 0.75);
      for (let i = 0; i < this.windRibbons.length; i++) {
        const r = this.windRibbons[i];
        if (r.threshold > activeRatio) continue;
        const alpha = (0.14 + s * 0.28) * (0.65 + 0.35 * Math.sin(this.time * 3 + r.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        const segs = Math.round(r.len);
        for (let k = 0; k < segs; k += 2) {
          const rx = Math.round(r.x + k);
          if (rx < 0 || rx >= this.width) continue;
          const ry = Math.round(r.y + Math.sin(k * r.freq + this.time * 6 + r.phase) * r.amp + k * 0.14);
          ctx.fillRect(rx, ry, 2, 1);
        }
        // 气浪末端可爱像素风卷钩
        if (r.hasCurl && s > 0.55) {
          const ex = Math.round(r.x + segs);
          const ey = Math.round(r.y + segs * 0.14);
          ctx.fillRect(ex, ey - 1, 2, 1);
          ctx.fillRect(ex + 1, ey - 3, 1, 2);
          ctx.fillRect(ex - 1, ey - 3, 2, 1);
        }
      }
    }

    _drawBotanicalParticles(ctx, s) {
      const activeRatio = 0.20 + s * 0.80;
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (p.threshold > activeRatio) continue;
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        ctx.fillStyle = p.color;
        ctx.fillRect(x, y, p.size, p.size);
        // 强风时拖出风速残影尾迹
        if (s > 0.55) {
          ctx.fillStyle = 'rgba(255, 252, 224, 0.34)';
          ctx.fillRect(x - 2, y, 2, 1);
        }
      }
    }
  }

  global.FlowerSeaWind = {
    GlobalWindSystem,
  };
})(window);
