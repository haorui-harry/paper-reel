/* ============================================================
 * 宇宙狗 · 3D 星际场景
 * ------------------------------------------------------------
 * 一块全屏画布（#space）上画三层东西：
 *   1) 星空：两层发光点，一层细碎、一层带十字星芒；切换剧集时「穿梭」加速
 *   2) 带环行星 + 卫星：放在远景，随鼠标做轻微视差（彩色底晕在页面背景里）
 *   3) 宇航员小狗：全部用几何体拼出来，动作全是程序化的
 *      待机漂浮、跟着指针看、眨眼、摇尾巴、挥右手、喷口火焰
 *      点赞 → 后空翻 + 甩星星；点它 → 转圈 / 弹跳；开屏 → 飞到自己的位置
 * three.js 按需加载；加载不到或不支持 WebGL 时退回 CSS 静态星空。
 * ============================================================ */
const Space = {
  T: null, ok: false, canvas: null, renderer: null, scene: null, camera: null,
  stars: [], planet: null, planetSpin: null, moon: null, moonA: 0,
  dog: null, anchor: null, mix: null, dx: 0, dy: 0, ds: 0,
  pointer: { x: 0, y: 0, tx: 0, ty: 0 }, warping: 0, drift: 0, wagBoost: 0,
  t: 0, last: 0, raf: 0, reduced: false, pool: [], fov: 42, dogZ: 6, dogH: 5.6,
  blink: { next: 2.2, until: 0 }, trick: null,

  async init() {
    this.canvas = document.getElementById('space');
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let T;
    try {
      T = await import('../vendor/three.module.min.js');
      this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      document.documentElement.classList.add('no-webgl');
      return false;
    }
    this.T = T;
    const r = this.renderer;
    const lite = matchMedia('(max-width: 640px)').matches;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 1.75));
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(this.fov, 1, 0.1, 260);
    this.camera.position.set(0, 0, 14);

    this.scene.add(new T.HemisphereLight(0xdfe8ff, 0x2a2450, 1.25));
    const key = new T.DirectionalLight(0xffffff, 2.4); key.position.set(3, 6, 8); this.scene.add(key);
    const fill = new T.DirectionalLight(0xffd9b0, 0.8); fill.position.set(-6, -2, 4); this.scene.add(fill);
    const rim = new T.DirectionalLight(0xb9c8ff, 1.6); rim.position.set(-3, 4, -6); this.scene.add(rim);

    this.buildStars(lite ? 700 : 1300, lite ? 44 : 90);
    this.buildPlanet();
    this.buildDog();
    this.buildBurst();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => {
      this.pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    this.ok = true;
    this.loop();
    return true;
  },

  resize() {
    if (!this.renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pr = this.renderer.getPixelRatio();
    this.stars.forEach((s) => { s.material.uniforms.uPR.value = pr; });
    if (this.planet) { // 宽屏挂在右上角；竖屏往中间收一点，露出半个球
      const a = w / h;
      this.planet.position.set(...(a >= 1.3 ? [27, 15.5, -52] : a >= .9 ? [19, 17, -52] : [9.5, 18.5, -52]));
    }
  },

  /* ---------- 贴图（Canvas 生成，不依赖外部图片） ---------- */
  softTexture() {
    const T = this.T, c = document.createElement('canvas'), n = 128;
    c.width = c.height = n;
    const x = c.getContext('2d'), img = x.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const dx = (i + .5) / n * 2 - 1, dy = (j + .5) / n * 2 - 1, d = dx * dx + dy * dy;
      const v = d >= 1 ? 0 : Math.exp(-d * 4.6);
      const k = (j * n + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = Math.round(v * 255);
    }
    x.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  },
  starTexture() {
    const T = this.T, c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.shadowColor = 'rgba(255,255,255,.95)'; x.shadowBlur = 22; x.fillStyle = '#fff';
    x.beginPath(); x.moveTo(64, 6); x.quadraticCurveTo(71, 57, 122, 64); x.quadraticCurveTo(71, 71, 64, 122); x.quadraticCurveTo(57, 71, 6, 64); x.quadraticCurveTo(57, 57, 64, 6); x.fill(); x.fill();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  },

  /* ---------- 星空 ---------- */
  buildStars(nSmall, nBig) {
    const T = this.T;
    const make = (count, sMin, sMax, cross, spread) => {
      const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), size = new Float32Array(count), phase = new Float32Array(count), speed = new Float32Array(count);
      const palette = [[1, 1, 1], [1, 1, 1], [.72, .78, 1], [1, .86, .7], [.86, 1, .42]];
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - .5) * spread.x; pos[i * 3 + 1] = (Math.random() - .5) * spread.y; pos[i * 3 + 2] = -6 - Math.random() * spread.z;
        const c = palette[Math.floor(Math.random() * palette.length)], b = .55 + Math.random() * .45;
        col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
        size[i] = sMin + Math.random() * (sMax - sMin); phase[i] = Math.random(); speed[i] = .5 + Math.random();
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('aColor', new T.BufferAttribute(col, 3));
      g.setAttribute('aSize', new T.BufferAttribute(size, 1));
      g.setAttribute('aPhase', new T.BufferAttribute(phase, 1));
      g.setAttribute('aSpeed', new T.BufferAttribute(speed, 1));
      const m = new T.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPR: { value: this.renderer.getPixelRatio() }, uDrift: { value: 0 }, uWarp: { value: 0 }, uCross: { value: cross } },
        vertexShader: `
          attribute vec3 aColor; attribute float aSize; attribute float aPhase; attribute float aSpeed;
          uniform float uTime, uPR, uDrift, uWarp;
          varying vec3 vColor; varying float vAlpha;
          void main() {
            vColor = aColor;
            vec3 p = position;
            p.y = mod(p.y + uDrift * aSpeed + 60.0, 120.0) - 60.0;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float tw = 0.62 + 0.38 * sin(uTime * (1.4 + aPhase * 2.2) + aPhase * 40.0);
            vAlpha = tw;
            float k = clamp(46.0 / -mv.z, 0.6, 2.4);
            gl_PointSize = aSize * uPR * tw * (1.0 + uWarp * 0.8) * k;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform float uCross;
          varying vec3 vColor; varying float vAlpha;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float d = length(uv);
            float core = 1.0 - smoothstep(0.05, 0.5, d); core *= core;
            float rx = max(0.0, 1.0 - abs(uv.x) * 3.4) * max(0.0, 0.5 - abs(uv.y) * 10.0);
            float ry = max(0.0, 1.0 - abs(uv.y) * 3.4) * max(0.0, 0.5 - abs(uv.x) * 10.0);
            float a = (core + (rx + ry) * 0.85 * uCross) * vAlpha;
            if (a < 0.02) discard;
            gl_FragColor = vec4(vColor, a);
          }`,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      });
      const pts = new T.Points(g, m);
      pts.frustumCulled = false;
      this.scene.add(pts);
      return pts;
    };
    this.stars = [make(nSmall, 2.0, 4.8, 0, { x: 120, y: 90, z: 80 }), make(nBig, 11, 18, 1, { x: 110, y: 80, z: 60 })];
  },

  /* ---------- 带环行星 ---------- */
  buildPlanet() {
    const T = this.T, R = 10, g = new T.Group();
    this.planetSpin = new T.Mesh(new T.SphereGeometry(R, 96, 64), new T.ShaderMaterial({
      uniforms: { uDay: { value: new T.Color('#5E6BD8') }, uNight: { value: new T.Color('#080B1E') }, uRim: { value: new T.Color('#AEB9FF') }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
        void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vUv = uv; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uDay; uniform vec3 uNight; uniform vec3 uRim; uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
        void main(){
          vec3 n = normalize(vN), v = normalize(vV);
          float l = dot(n, normalize(vec3(-0.55, 0.75, 0.6)));
          float day = smoothstep(-0.2, 0.4, l);
          vec3 col = mix(uNight, uDay, day);
          float band = sin(vUv.y * 22.0 + sin(vUv.x * 18.85 + uTime * 0.05) * 0.5) * 0.5 + 0.5;
          col *= 0.9 + band * 0.14;
          float rim = pow(1.0 - max(0.0, dot(n, v)), 3.0);
          col += uRim * rim * (0.25 + day * 0.5);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
    g.add(this.planetSpin);
    // 大气辉光：比行星略大的球，只留边缘
    const atmo = new T.Mesh(new T.SphereGeometry(R * 1.06, 64, 48), new T.ShaderMaterial({
      uniforms: { uC: { value: new T.Color('#8C9AFF') } },
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uC; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6); gl_FragColor = vec4(uC, f * 0.5); }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    }));
    g.add(atmo);
    const rIn = R * 1.35, rOut = R * 2.05;
    const ring = new T.Mesh(new T.RingGeometry(rIn, rOut, 180, 1), new T.ShaderMaterial({
      uniforms: { uIn: { value: rIn }, uOut: { value: rOut }, uA: { value: new T.Color('#6F7BD6') }, uB: { value: new T.Color('#DDE2FF') } },
      vertexShader: `varying float vR; varying vec2 vP;
        void main(){ vR = length(position.xy); vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uIn; uniform float uOut; uniform vec3 uA; uniform vec3 uB; varying float vR;
        void main(){
          float t = clamp((vR - uIn) / (uOut - uIn), 0.0, 1.0);
          float b = 0.55 + 0.45 * sin(t * 46.0 + 1.3) * sin(t * 13.0);
          float a = b * smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.88, 1.0, t)) * 0.5;
          gl_FragColor = vec4(mix(uA, uB, t), a);
        }`,
      side: T.DoubleSide, transparent: true, depthWrite: false,
    }));
    ring.rotation.x = Math.PI / 2 - 0.34;
    g.add(ring);
    this.moon = new T.Mesh(new T.SphereGeometry(.8, 32, 24), new T.MeshStandardMaterial({ color: 0xcfd5ea, roughness: .95 }));
    g.add(this.moon);
    g.rotation.z = -0.3;
    this.scene.add(g);
    this.planet = g;
  },

  /* ---------- 宇航员小狗 ---------- */
  buildDog() {
    const T = this.T;
    const M = {
      suit: new T.MeshStandardMaterial({ color: 0xF3F5FB, roughness: .52 }),
      suitDark: new T.MeshStandardMaterial({ color: 0xD5DBEA, roughness: .6 }),
      orange: new T.MeshStandardMaterial({ color: 0xFF8A3D, roughness: .45 }),
      fur: new T.MeshStandardMaterial({ color: 0xE9B979, roughness: .75 }),
      furDark: new T.MeshStandardMaterial({ color: 0xC98A4B, roughness: .8 }),
      cream: new T.MeshStandardMaterial({ color: 0xFFF1DC, roughness: .7 }),
      black: new T.MeshStandardMaterial({ color: 0x16171F, roughness: .25 }),
      white: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }),
      pink: new T.MeshStandardMaterial({ color: 0xFF8FA3, roughness: .6 }),
      glass: new T.ShaderMaterial({
        uniforms: { uC: { value: new T.Color('#CFE0FF') } },
        vertexShader: `varying vec3 vN; varying vec3 vV;
          void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 uC; varying vec3 vN; varying vec3 vV;
          void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC, 0.04 + pow(f, 2.6) * 0.8); }`,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      }),
      lime: new T.MeshBasicMaterial({ color: 0xD8FF3E }),
      flame: new T.MeshBasicMaterial({ color: 0xFFB347, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false }),
      flame2: new T.MeshBasicMaterial({ color: 0xD8FF3E, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false }),
      metal: new T.MeshStandardMaterial({ color: 0xB9C1D6, roughness: .35, metalness: .7 }),
    };
    const S = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, seg = 32) => { const m = new T.Mesh(new T.SphereGeometry(r, seg, Math.max(12, seg * .75 | 0)), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
    const root = new T.Group(), body = new T.Group();
    body.position.y = -0.75; // 让视觉中心落在原点
    root.add(body);

    // 躯干与胸前面的橙色面板
    body.add(S(1, M.suit, 0, .1, 0, .98, 1.12, .86, 48));
    body.add(S(.42, M.orange, 0, .34, .72, 1, .8, .5));
    body.add(S(.085, M.lime, 0, .44, .93));
    const collar = new T.Mesh(new T.TorusGeometry(.84, .13, 18, 56), M.orange);
    collar.rotation.x = Math.PI / 2; collar.position.y = 1.0; body.add(collar);

    // 头
    const head = new T.Group(); head.position.y = 1.78; body.add(head);
    head.add(S(.92, M.fur, 0, 0, 0, 1.05, .95, .95, 48));
    head.add(S(.46, M.cream, 0, -.28, .66, 1.05, .72, .8));
    head.add(S(.14, M.black, 0, -.1, 1.0, 1.2, .85, .9));
    head.add(S(.1, M.pink, .05, -.5, .9, 1.15, .42, 1.3)); // 舌头
    const eyes = [-1, 1].map((sx) => S(.115, M.black, .36 * sx, .1, .74, 1, 1, 1, 20));
    eyes.forEach((e) => head.add(e));
    [-1, 1].forEach((sx) => head.add(S(.038, M.white, .36 * sx + .04, .145, .84, 1, 1, 1, 12)));
    [-1, 1].forEach((sx) => head.add(S(.13, M.pink, .62 * sx, -.18, .6, 1.35, .65, .5, 20)));
    const ears = [-1, 1].map((sx) => {
      const g = new T.Group(); g.position.set(.54 * sx, .74, -.02);
      const outer = new T.Mesh(new T.ConeGeometry(.3, .62, 28), M.furDark); outer.position.y = .25; g.add(outer);
      const inner = new T.Mesh(new T.ConeGeometry(.16, .4, 20), M.cream); inner.position.set(0, .2, .2); g.add(inner);
      g.rotation.z = -.26 * sx; head.add(g); return g;
    });
    head.add(new T.Mesh(new T.SphereGeometry(1.36, 56, 40), M.glass)); // 头盔玻璃罩
    head.add(S(.2, M.white, -.64, .81, .89, 1.3, .5, .3, 16));          // 玻璃上的高光
    head.add(S(.07, M.white, .72, -.5, 1.06, 1.5, .5, .3, 12));
    const rod = new T.Mesh(new T.CylinderGeometry(.03, .03, .52, 10), M.metal); rod.position.y = 1.6; head.add(rod);
    const tip = S(.1, M.lime, 0, 1.9, 0, 1, 1, 1, 16); head.add(tip);   // 天线顶端的信号灯

    // 手臂（向外上方张开，像在失重里飞）
    const arms = [-1, 1].map((sx) => {
      const g = new T.Group(); g.position.set(.8 * sx, .62, .06);
      const a = new T.Mesh(new T.CapsuleGeometry(.23, .56, 8, 20), M.suit); a.position.y = -.32; g.add(a);
      g.add(S(.27, M.orange, 0, -.76, 0));
      g.rotation.z = sx * 2.25; body.add(g); return g;
    });
    // 腿
    const legs = [-1, 1].map((sx) => {
      const g = new T.Group(); g.position.set(.4 * sx, -.9, 0);
      const l = new T.Mesh(new T.CapsuleGeometry(.26, .46, 8, 20), M.suit); l.position.y = -.3; g.add(l);
      g.add(S(.34, M.orange, 0, -.7, .08, 1, .8, 1.22));
      g.rotation.x = .22; body.add(g); return g;
    });
    // 尾巴
    const tail = new T.Group(); tail.position.set(0, -.5, -.8); tail.rotation.x = -.75;
    const tb = new T.Mesh(new T.CapsuleGeometry(.12, .44, 6, 16), M.fur); tb.position.y = .26; tail.add(tb);
    tail.add(S(.14, M.cream, 0, .56, 0, 1, 1, 1, 16));
    body.add(tail);
    // 背包与喷口
    body.add(S(.5, M.suitDark, 0, .38, -.9, 1, 1.05, .5, 32));
    const flames = [-1, 1].map((sx) => {
      const nozzle = new T.Mesh(new T.CylinderGeometry(.13, .16, .26, 20), M.metal); nozzle.position.set(.28 * sx, -.18, -.9); body.add(nozzle);
      const f = new T.Mesh(new T.ConeGeometry(.12, .55, 16), M.flame); f.position.set(.28 * sx, -.6, -.9); f.rotation.x = Math.PI; body.add(f);
      const f2 = new T.Mesh(new T.ConeGeometry(.07, .34, 12), M.flame2); f2.position.set(.28 * sx, -.5, -.9); f2.rotation.x = Math.PI; body.add(f2);
      return [f, f2];
    });
    // 身后一圈青柠色的柔光，把小狗从星空里托出来
    const glow = new T.Sprite(new T.SpriteMaterial({ map: this.softTexture(), color: 0xD8FF3E, transparent: true, opacity: .2, depthWrite: false, blending: T.AdditiveBlending }));
    glow.scale.set(9, 9, 1); glow.position.z = -1.4; root.add(glow);

    root.visible = false;
    this.scene.add(root);
    this.dog = { root, body, head, eyes, ears, arms, legs, tail, flames, tip };
  },

  /* ---------- 甩出来的小星星 ---------- */
  buildBurst() {
    const T = this.T, map = this.starTexture(), colors = [0xD8FF3E, 0xFF8A3D, 0xFFFFFF, 0xFF4D6D];
    for (let i = 0; i < 26; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map, color: colors[i % colors.length], transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
      sp.visible = false; sp.userData = { on: false, v: new T.Vector3(), life: 0, s: .3 };
      this.scene.add(sp); this.pool.push(sp);
    }
  },
  burstStars(n = 14) {
    if (!this.ok || !this.dog.root.visible) return;
    const T = this.T, o = this.dog.root.position, s = this.dog.root.scale.x;
    let k = 0;
    for (const sp of this.pool) {
      if (sp.userData.on || k >= n) continue;
      k++;
      const a = Math.random() * Math.PI * 2, v = 2.2 + Math.random() * 2.6;
      sp.position.set(o.x + Math.cos(a) * .6 * s, o.y + (Math.random() - .3) * 1.2 * s, this.dogZ + .5);
      sp.userData.v.set(Math.cos(a) * v, Math.sin(a) * v + 1.2, 0);
      sp.userData.life = 0; sp.userData.s = (.22 + Math.random() * .26) * Math.max(.6, s);
      sp.userData.on = true; sp.visible = true; sp.material.opacity = 1; sp.scale.setScalar(sp.userData.s);
    }
  },
  updateBurst(dt) {
    for (const sp of this.pool) {
      const u = sp.userData; if (!u.on) continue;
      u.life += dt;
      const p = u.life / 1.0;
      if (p >= 1) { u.on = false; sp.visible = false; continue; }
      sp.position.addScaledVector(u.v, dt); u.v.multiplyScalar(1 - 2.2 * dt);
      sp.scale.setScalar(u.s * (1 - p * .8)); sp.material.rotation += dt * 3; sp.material.opacity = 1 - p * p;
    }
  },

  /* ---------- 对外动作 ---------- */
  like() { this.doTrick('flip'); this.wagBoost = 1.6; this.burstStars(16); },
  warp() { if (this.ok && !this.reduced) this.warping = 1; },
  poke() {
    if (this.trick) return;
    const names = ['spin', 'boing', 'flip', 'boing', 'spin'];
    this.doTrick(names[Math.floor(Math.random() * names.length)]);
    this.wagBoost = Math.max(this.wagBoost, 1);
    this.burstStars(6);
  },
  doTrick(name) {
    if (!this.ok || this.reduced) return;
    this.trick = { name, t0: this.t, dur: name === 'boing' ? .8 : .95 };
  },
  /** 换一个落脚点（比如从开屏位置飞到舞台旁边），带一段弧线 */
  flyTo(el, dur = 1.0) {
    if (!this.ok || el === this.anchor) { this.anchor = el; return; }
    this.anchor = el;
    this.mix = { t0: this.t, dur, x: this.dx, y: this.dy, s: this.ds };
  },

  /* ---------- 每帧 ---------- */
  worldFromScreen(nx, ny, z) {
    const T = this.T, v = new T.Vector3(nx, ny, .5).unproject(this.camera);
    const dir = v.sub(this.camera.position).normalize();
    const t = (z - this.camera.position.z) / dir.z;
    return this.camera.position.clone().addScaledVector(dir, t);
  },
  pickAnchor() {
    const el = this.anchor; if (!el) return null;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 ? r : null;
  },
  updateDog(dt, t) {
    const d = this.dog; if (!d) return;
    const r = this.pickAnchor();
    let tx = 0, ty = 0, ts = 0;
    if (r) {
      const nx = ((r.left + r.width / 2) / window.innerWidth) * 2 - 1, ny = -(((r.top + r.height / 2) / window.innerHeight) * 2 - 1);
      const w = this.worldFromScreen(nx, ny, this.dogZ);
      tx = w.x; ty = w.y;
      const worldH = 2 * (this.camera.position.z - this.dogZ) * Math.tan((this.fov / 2) * Math.PI / 180);
      ts = (r.height / window.innerHeight) * worldH / this.dogH;
    } else { tx = this.dx; ty = this.dy; } // 没有落脚点：原地缩小消失
    const k = 1 - Math.pow(.002, dt), ks = 1 - Math.pow(.01, dt);
    let x, y, s;
    if (this.mix) {
      const m = this.mix, p = clamp((t - m.t0) / m.dur, 0, 1), e = easeInOut(p);
      x = lerp(m.x, tx, e); y = lerp(m.y, ty, e) + Math.sin(p * Math.PI) * 1.5; s = lerp(m.s, ts, e);
      d.body.rotation.z = Math.sin(p * Math.PI) * -.35;
      if (p >= 1) { this.mix = null; d.body.rotation.z = 0; }
    } else {
      this.dx = lerp(this.dx, tx, k); this.dy = lerp(this.dy, ty, k); this.ds = lerp(this.ds, ts, ks);
      x = this.dx; y = this.dy; s = this.ds;
    }
    d.root.visible = s > .012;
    if (!d.root.visible) return;
    const still = this.reduced;
    d.root.position.set(x, y + (still ? 0 : Math.sin(t * 1.25) * .09 * s), this.dogZ);
    d.root.scale.setScalar(s);
    d.root.rotation.z = still ? 0 : Math.sin(t * .9) * .05;
    d.root.rotation.y = lerp(d.root.rotation.y, this.pointer.x * .38, k);      // 身体跟着指针转
    d.head.rotation.y = lerp(d.head.rotation.y, this.pointer.x * .24, k);      // 头再转一点
    d.head.rotation.x = lerp(d.head.rotation.x, -this.pointer.y * .16, k);
    if (!still) {
      if (t > this.blink.next) { this.blink.until = t + .13; this.blink.next = t + 2.4 + Math.random() * 3.2; }
      const open = t < this.blink.until ? .12 : 1;
      d.eyes.forEach((e) => { e.scale.y += (open - e.scale.y) * .55; });
      d.ears.forEach((ear, i) => { ear.rotation.x = Math.sin(t * 2.6 + i * 1.3) * .05; });
      this.wagBoost = Math.max(0, this.wagBoost - dt * .6);
      const wag = 7 + this.wagBoost * 16;
      d.tail.rotation.y = Math.sin(t * wag) * (.45 + this.wagBoost * .35);
      d.arms[1].rotation.z = 2.25 + Math.sin(t * 4.2) * .22;
      d.flames.forEach(([f, f2]) => { f.scale.set(1, .75 + Math.random() * .5 + this.warping * .8, 1); f2.scale.set(1, .8 + Math.random() * .5, 1); });
      d.tip.scale.setScalar(1 + Math.sin(t * 5) * .25);
      d.legs[0].rotation.x = .22 + Math.sin(t * 1.6) * .08; d.legs[1].rotation.x = .22 - Math.sin(t * 1.6) * .08;
    }
    if (this.trick) {
      const tr = this.trick, p = clamp((t - tr.t0) / tr.dur, 0, 1), e = easeInOut(p);
      if (tr.name === 'flip') { d.body.rotation.x = -Math.PI * 2 * e; d.body.position.y = -.75 + Math.sin(p * Math.PI) * 1.3; }
      else if (tr.name === 'spin') { d.body.rotation.y = Math.PI * 2 * e; d.body.position.y = -.75 + Math.sin(p * Math.PI) * .8; }
      else { const q = Math.sin(p * Math.PI * 3) * (1 - p) * .16; d.body.scale.set(1 - q, 1 + q, 1 - q); }
      if (p >= 1) { this.trick = null; d.body.rotation.set(0, 0, 0); d.body.position.y = -.75; d.body.scale.set(1, 1, 1); }
    }
  },
  update(dt, t) {
    const k = 1 - Math.pow(.001, dt);
    this.pointer.x = lerp(this.pointer.x, this.pointer.tx, k);
    this.pointer.y = lerp(this.pointer.y, this.pointer.ty, k);
    this.camera.position.x = this.pointer.x * .9; this.camera.position.y = this.pointer.y * .45;
    this.camera.lookAt(0, 0, -20);
    this.warping *= Math.exp(-dt * 3.4);
    this.drift += dt * ((this.reduced ? 0 : .35) + this.warping * 26);
    this.stars.forEach((s) => { const u = s.material.uniforms; u.uTime.value = t; u.uDrift.value = this.drift; u.uWarp.value = this.warping; });
    this.planetSpin.rotation.y += dt * .03;
    this.planetSpin.material.uniforms.uTime.value = t;
    this.moonA += dt * .12;
    this.moon.position.set(Math.cos(this.moonA) * 31, Math.sin(this.moonA) * 31 * .28 + 5, Math.sin(this.moonA) * 20);
    this.updateDog(dt, t);
    this.updateBurst(dt);
  },
  loop() {
    if (this.raf) return;
    const step = (now) => {
      this.raf = requestAnimationFrame(step);
      this.frame(now);
    };
    this.raf = requestAnimationFrame(step);
    // 有些内嵌 WebView 不触发 rAF：250ms 没有新帧就改用定时器驱动（约 24fps）
    setInterval(() => {
      if (!this.ok || document.hidden) return;
      if (performance.now() - this.lastFrame > 250) this.frame(performance.now());
    }, 42);
  },
  frame(now) {
    if (document.hidden) { this.last = 0; return; }
    const dt = this.last ? Math.min(.05, (now - this.last) / 1000) : .016;
    this.last = now; this.lastFrame = now;
    this.t += dt;
    this.update(dt, this.t);
    this.renderer.render(this.scene, this.camera);
  },
  /** 手动推进 n 帧（调试用） */
  tick(n = 1, dt = .016) { if (!this.ok) return; for (let i = 0; i < n; i++) { this.t += dt; this.update(dt, this.t); } this.renderer.render(this.scene, this.camera); },
};
