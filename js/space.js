/* ============================================================
 * 宇宙狗 · 3D 星际场景
 * ------------------------------------------------------------
 * 一块全屏画布（#space），每一帧分四步画：
 *   1) 星云：先按四分之一大小算一层慢慢流动的云气，当作最远的背景
 *   2) 场景：星星三层（远处的碎星、带十字星芒的亮星、飘在近处的大光斑）+ 流星、
 *      带环行星 + 卫星、远处一颗暖色的小行星、宇航员小狗
 *   3) 辉光：把亮的部分抽出来、由近到远模糊三层再叠回去 —— 星星和大气边缘会发光
 *   4) 合成：色调映射、暗角、一点点颗粒
 * 行星、星云、星星的颜色跟着当前专辑走（setPalette）。
 * 宇航员小狗：全部用几何体拼出来，动作全是程序化的
 *      待机漂浮、跟着指针看、眨眼、摇尾巴、挥右手、喷口火焰
 *      点赞 → 后空翻 + 甩星星；点它 → 转圈 / 弹跳；开屏 → 飞到自己的位置
 * three.js 按需加载；加载不到或不支持 WebGL 时退回 CSS 静态星空。
 * ============================================================ */

/* ---------- 着色器里公用的几段 ---------- */
const GLSL_NOISE = `
float hash1(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash1(i), hash1(i + vec3(1.0, 0.0, 0.0)), u.x), mix(hash1(i + vec3(0.0, 1.0, 0.0)), hash1(i + vec3(1.0, 1.0, 0.0)), u.x), u.y),
             mix(mix(hash1(i + vec3(0.0, 0.0, 1.0)), hash1(i + vec3(1.0, 0.0, 1.0)), u.x), mix(hash1(i + vec3(0.0, 1.0, 1.0)), hash1(i + vec3(1.0, 1.0, 1.0)), u.x), u.y), u.z);
}
float fbm(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise3(p); p = p * 2.03 + vec3(1.7, 9.2, 4.1); a *= 0.5; } return v; }`;

/* 星环的疏密：细环纹 + 中间一道大缝 + 靠外一道细缝。行星上的投影要用同一套，所以单独拿出来 */
const GLSL_RING = `
float ringProfile(float t){
  float fine = 0.66 + 0.34 * sin(t * 63.0 + 0.4) * sin(t * 17.0 + 1.3);
  float gap = 1.0 - (smoothstep(0.56, 0.585, t) * (1.0 - smoothstep(0.635, 0.66, t))) * 0.9;
  float thin = 1.0 - (smoothstep(0.882, 0.89, t) * (1.0 - smoothstep(0.902, 0.91, t))) * 0.85;
  float zones = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.94, 1.0, t)) * mix(0.3, 1.0, smoothstep(0.1, 0.34, t));
  return clamp(fine * gap * thin * zones, 0.0, 1.0);
}`;

/* 球体共用的顶点着色器：带出世界坐标下的法线、位置和它自己的坐标（贴图不跟着转） */
const GLSL_BODY_VS = `
varying vec3 vWN, vWP, vOP;
void main(){ vOP = position; vWN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;

/* 行星：流动的云带 + 晨昏线的暖光 + 星环投下来的影子 + 边缘的大气 */
const GLSL_PLANET_FS = GLSL_NOISE + GLSL_RING + `
uniform vec3 uA, uB, uC, uRim, uLightW, uLightO, uRingN;
uniform float uTime, uIn, uOut, uR, uDim;
varying vec3 vWN, vWP, vOP;
void main(){
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vWP), L = normalize(uLightW);
  vec3 p = vOP * 0.16;
  float lat = vOP.y / uR;
  float turb = fbm(vec3(p.x, p.y * 3.2, p.z) + vec3(0.0, 0.0, uTime * 0.004));
  float flow = fbm(vec3(p.x * 0.6 + turb * 1.6, p.y * 4.0, p.z * 0.6) + vec3(uTime * 0.003));
  float b1 = sin(lat * 15.0 + flow * 2.6 + sin(lat * 4.0) * 0.9) * 0.5 + 0.5;
  float b2 = sin(lat * 38.0 + turb * 3.2 + 1.7) * 0.5 + 0.5;
  vec3 alb = mix(uC, uA, smoothstep(0.12, 0.88, b1));
  alb = mix(alb, uB, b2 * b1 * 0.55);
  float swirl = smoothstep(0.6, 0.82, fbm(vOP * 0.42 + vec3(flow)));
  alb = mix(alb, uB, swirl * 0.4);
  float cl = smoothstep(0.56, 0.84, fbm(vOP * 0.5 + vec3(uTime * 0.004, 0.0, uTime * 0.002)));
  alb = mix(alb, vec3(0.92, 0.95, 1.0), cl * 0.28);
  float ndl = dot(N, L);
  float day = smoothstep(-0.1, 0.32, ndl);
  float sh = 1.0;
  float dn = dot(uLightO, uRingN);
  if (abs(dn) > 0.0001) { float s = -dot(vOP, uRingN) / dn; if (s > 0.0) { float rr = length(vOP + uLightO * s); if (rr > uIn && rr < uOut) sh = 1.0 - ringProfile((rr - uIn) / (uOut - uIn)) * 0.72; } }
  float ndv = max(dot(N, V), 0.0);
  vec3 col = alb * (0.03 + max(ndl, 0.0) * 1.15 * sh) * mix(0.5, 1.0, pow(ndv, 0.45));
  col += vec3(1.0, 0.96, 0.9) * pow(max(dot(N, normalize(L + V)), 0.0), 60.0) * 0.45 * day * sh;
  float term = smoothstep(-0.2, 0.03, ndl) * (1.0 - smoothstep(0.03, 0.42, ndl));
  col += vec3(1.0, 0.42, 0.26) * term * 0.2;
  float sunSide = 0.3 + 0.7 * smoothstep(-0.5, 0.7, ndl);
  col += uRim * pow(1.0 - ndv, 3.2) * (0.18 + 1.0 * sunSide) + uRim * 0.04 * day;
  gl_FragColor = vec4(col * uDim, 1.0);
}`;

const GLSL_RING_VS = `
varying float vR; varying vec3 vWP, vWN;
void main(){ vR = length(position.xy); vWN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;

/* 星环：疏密不匀，行星挡住太阳的那一段是暗的 */
const GLSL_RING_FS = GLSL_RING + `
uniform vec3 uA, uB, uLightW, uCenter; uniform float uIn, uOut, uDim;
varying float vR; varying vec3 vWP, vWN;
void main(){
  vec3 L = normalize(uLightW), V = normalize(cameraPosition - vWP);
  float t = clamp((vR - uIn) / (uOut - uIn), 0.0, 1.0);
  float d = ringProfile(t);
  if (d < 0.003) discard;
  vec3 toC = uCenter - vWP; float sc = dot(toC, L);
  float sh = 1.0;
  if (sc > 0.0) sh = smoothstep(uIn * 0.68, uIn * 0.8, length(toC - L * sc));
  float lit = 0.4 + 0.6 * smoothstep(-0.5, 0.5, dot(normalize(vWN), L));
  float glow = pow(max(dot(-V, L), 0.0), 4.0);
  vec3 col = mix(uA, uB, t) * lit * (0.75 + 0.9 * glow) * (0.35 + 0.65 * sh);
  gl_FragColor = vec4(col * uDim, d * (0.5 + 0.5 * sh) * mix(1.0, uDim, 0.5));
}`;

/* 大气：比行星略大的一层壳，只留边缘，越靠近星球越亮 */
const GLSL_ATMO_FS = `
uniform vec3 uC, uLightW; uniform float uK, uDim;
varying vec3 vWN, vWP;
void main(){
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vWP);
  float f = pow(clamp(abs(dot(N, V)) / uK, 0.0, 1.0), 2.3);
  if (f < 0.003) discard;
  float sun = 0.25 + 0.75 * smoothstep(-0.6, 0.8, dot(N, normalize(uLightW)));
  gl_FragColor = vec4(uC * f * sun * uDim, 1.0);
}`;

const GLSL_MOON_FS = GLSL_NOISE + `
uniform vec3 uLightW, uRim; uniform float uDim; varying vec3 vWN, vWP, vOP;
void main(){
  vec3 N = normalize(vWN), L = normalize(uLightW), V = normalize(cameraPosition - vWP);
  float d = smoothstep(-0.08, 0.5, dot(N, L));
  vec3 alb = vec3(0.8, 0.82, 0.88) * (0.7 + 0.3 * noise3(vOP * 9.0)) * (0.85 + 0.15 * noise3(vOP * 23.0));
  gl_FragColor = vec4((alb * (0.03 + d * 1.4) + uRim * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.4 * (0.3 + 0.7 * d)) * uDim, 1.0);
}`;

/* 全屏三角形（铺满，不用管相机） */
const GLSL_QUAD_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`;

/* 星云：两层扭曲的噪声云 + 一条斜着的「银河」+ 暗尘埃带 */
const GLSL_NEB_FS = `
uniform vec2 uRes, uOff; uniform float uTime; uniform vec3 uA, uB, uC;
varying vec2 vUv;
float hash2(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm2(vec2 p){ float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 5; i++){ v += a * noise2(p); p = m * p + vec2(3.1, 7.7); a *= 0.5; } return v; }
void main(){
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.6 + uOff;
  float t = uTime * 0.01;
  vec2 q = vec2(fbm2(p + t), fbm2(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm2(p + 2.4 * q + vec2(1.7, 9.2) + 0.35 * t), fbm2(p + 2.4 * q + vec2(8.3, 2.8) - 0.28 * t));
  float f = fbm2(p + 2.0 * r);
  float band = exp(-pow((p.y * 0.8 + p.x * 0.6 - 0.5 + (q.y - 0.5) * 1.1) * 1.25, 2.0) * 2.0);
  float dust = fbm2(p * 4.0 + r * 2.5);
  vec3 col = vec3(0.0035, 0.0045, 0.016);
  col += uA * smoothstep(0.38, 1.0, f) * (0.028 + 0.1 * band);
  col += uB * smoothstep(0.55, 1.05, f * 0.7 + dust * 0.5) * 0.075;
  col += uC * smoothstep(0.6, 0.95, r.x * f) * 0.07;
  col += vec3(0.05, 0.06, 0.09) * band * smoothstep(0.35, 0.85, dust) * 0.3;
  col *= 1.0 - smoothstep(0.55, 0.95, r.y) * 0.5 * band;
  gl_FragColor = vec4(col, 1.0);
}`;

const GLSL_BRIGHT_FS = `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 0.2;
  c += texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb * 0.2; c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb * 0.2;
  c += texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb * 0.2; c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb * 0.2;
  float l = max(max(c.r, c.g), c.b);
  gl_FragColor = vec4(c * smoothstep(uThresh, uThresh + 0.4, l), 1.0);
}`;

const GLSL_BLUR_FS = `
uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270270;
  c += texture2D(tSrc, vUv + uDir * 1.3846153846).rgb * 0.3162162162; c += texture2D(tSrc, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
  c += texture2D(tSrc, vUv + uDir * 3.2307692308).rgb * 0.0702702703; c += texture2D(tSrc, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(c, 1.0);
}`;

/* 合成：场景 + 三层辉光 → 色调映射（和 three 自带的是同一个公式）→ 暗角 → 颗粒 */
const GLSL_COMP_FS = `
uniform sampler2D tScene, tB0, tB1, tB2; uniform float uExp, uTime, uStrength; uniform vec2 uRes;
varying vec2 vUv;
vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
float hash12(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  c += (texture2D(tB0, vUv).rgb * 0.55 + texture2D(tB1, vUv).rgb * 0.75 + texture2D(tB2, vUv).rgb * 0.9) * uStrength;
  c = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777)) * (c * uExp / 0.6);
  c = RRTAndODTFit(c);
  c = clamp(mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602)) * c, 0.0, 1.0);
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.45;
  c = mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
  c += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.014;
  gl_FragColor = vec4(c, 1.0);
}`;

/* 星星：高斯亮点 + 光晕 + 十字星芒；穿梭时拉成朝向画面中心的线 */
const GLSL_STAR_VS = `
attribute vec3 aColor; attribute float aSize, aPhase, aSpeed, aRange;
uniform float uTime, uPR, uDrift, uWarp;
varying vec3 vColor; varying float vAlpha; varying vec2 vDir;
void main() {
  vColor = aColor;
  vec3 p = position;
  p.y = mod(p.y + uDrift * aSpeed + aRange, aRange * 2.0) - aRange;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vAlpha = 0.6 + 0.4 * sin(uTime * (1.1 + aPhase * 2.4) + aPhase * 40.0) * sin(uTime * (0.7 + aPhase) + aPhase * 9.0);
  float k = clamp(46.0 / -mv.z, 0.35, 2.6);
  gl_PointSize = min(aSize * uPR * (0.75 + 0.25 * vAlpha) * (1.0 + uWarp * 1.9) * k, 180.0);
  float l = length(mv.xy);
  vDir = l > 0.0001 ? -mv.xy / l : vec2(1.0, 0.0);
  gl_Position = projectionMatrix * mv;
}`;

const GLSL_STAR_FS = `
uniform float uCross, uWarp, uGain; uniform vec3 uTint;
varying vec3 vColor; varying float vAlpha; varying vec2 vDir;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float shape = exp(-d * d * 38.0) + exp(-d * 6.0) * 0.22;
  shape += (exp(-abs(uv.y) * 52.0) * max(0.0, 1.0 - abs(uv.x) * 2.0) + exp(-abs(uv.x) * 52.0) * max(0.0, 1.0 - abs(uv.y) * 2.0)) * uCross;
  float w = clamp(uWarp, 0.0, 1.0);
  if (w > 0.001) {
    vec2 dir = vDir, side = vec2(-dir.y, dir.x);
    float streak = max(0.0, 1.0 - abs(dot(uv, dir)) * 2.0) * max(0.0, 1.0 - abs(dot(uv, side)) * 10.0);
    shape = mix(shape, streak * 0.95, w);
  }
  float a = shape * vAlpha * uGain;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(vColor, vColor * uTint * 1.7, 0.3) * 1.35, a);
}`;

/* 近处的大光斑：像镜头虚焦出来的圆 */
const GLSL_DUST_FS = `
uniform float uGain; uniform vec3 uTint;
varying vec3 vColor; varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = (1.0 - smoothstep(0.5, 1.0, d)) * (0.55 + 0.45 * smoothstep(0.25, 0.92, d)) * vAlpha * uGain;
  gl_FragColor = vec4(mix(vColor, uTint * 1.6, 0.55), a);
}`;

const Space = {
  T: null, ok: false, canvas: null, renderer: null, scene: null, camera: null,
  stars: [], shots: [], nextShot: 4, planet: null, planetSpin: null, ring: null, atmo: null, moon: null, moonA: 0, far: null, farSpin: null, farY: 0,
  dog: null, halo: null, anchor: null, mix: null, dx: 0, dy: 0, ds: 0,
  pointer: { x: 0, y: 0, tx: 0, ty: 0 }, scroll: { y: 0, to: 0 }, warping: 0, drift: 0, wagBoost: 0, bpm: 0, // scroll：页面滚了多少（js/depth.js 写 to），镜头跟着抬一点
  t: 0, last: 0, lastFrame: 0, raf: 0, reduced: false, lite: false, pool: [], fov: 42, dogZ: 6, dogH: 5.6,
  vw: 0, vh: 0,
  blink: { next: 2.2, until: 0 }, trick: null, post: null, sun: null, palTo: null, pal: null, dims: [], dim: 1, dimTo: 1,

  async init() {
    this.canvas = document.getElementById('space');
    const rm = matchMedia('(prefers-reduced-motion: reduce)'), rmSync = () => { this.reduced = rm.matches; };
    this.reduced = rm.matches; // 系统的「减少动态效果」中途改了：现场跟上
    if (rm.addEventListener) rm.addEventListener('change', rmSync); else if (rm.addListener) rm.addListener(rmSync);
    this.lite = matchMedia('(max-width: 640px)').matches;
    let T;
    try {
      T = await import('../vendor/three.module.min.js');
      this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      document.documentElement.classList.add('no-webgl');
      return false;
    }
    this.T = T;
    this._m4 = new T.Matrix4();
    const r = this.renderer;
    r.setClearColor(0x000000, 0);
    r.toneMapping = T.NoToneMapping; // 色调映射放到最后合成那一步自己做
    r.outputColorSpace = T.SRGBColorSpace;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(this.fov, 1, 0.1, 320);
    this.camera.position.set(0, 0, 14);
    // 太阳的方向：左上、偏观众这一侧（界面上的高光也都在左上，光源是一致的）
    this.sun = new T.Vector3(-0.62, 0.55, 0.56).normalize();

    this.scene.add(new T.HemisphereLight(0xdfe8ff, 0x2a2450, 0.7));
    const key = new T.DirectionalLight(0xfff4e6, 1.7); key.position.copy(this.sun).multiplyScalar(12); this.scene.add(key);
    const fill = new T.DirectionalLight(0xffd9b0, 0.6); fill.position.set(8, -3, 5); this.scene.add(fill);
    const rim = new T.DirectionalLight(0xb9c8ff, 1.8); rim.position.set(-3, 4, -7); this.scene.add(rim);

    this.palette(this.palTo || ['#B9C2FF', '#5B6BFF', '#141A5E'], true);
    this.buildEnv();
    this.buildStars();
    this.buildShots();
    this.buildBodies();
    this.buildDog();
    this.buildBurst();
    this.buildPost();
    this.applyPalette();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => {
      this.pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    this.ok = true;
    document.documentElement.classList.add('webgl');
    this.loop();
    return true;
  },

  resize() {
    if (!this.renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lite ? 1.5 : 1.6));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pr = this.renderer.getPixelRatio(), W = Math.max(1, Math.round(w * pr)), H = Math.max(1, Math.round(h * pr));
    this.stars.forEach((s) => { s.material.uniforms.uPR.value = pr; });
    if (this.post) {
      const P = this.post;
      P.W = W; P.H = H;
      P.scene.setSize(W, H);
      P.neb.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2));
      P.lv.forEach((l, i) => { const s = [0.5, 0.25, 0.125][i]; l.a.setSize(Math.max(1, Math.round(W * s)), Math.max(1, Math.round(H * s))); l.b.setSize(l.a.width, l.a.height); });
      this.nebMat.uniforms.uRes.value.set(P.neb.width, P.neb.height);
      this.comp.uniforms.uRes.value.set(W, H);
    }
    if (this.planet) {
      // 宽屏挂在右上角；竖屏往中间收一点，露出半个球
      const a = w / h;
      this.planet.position.set(...(a >= 1.3 ? [25, 14.5, -52] : a >= .9 ? [19, 16.5, -52] : [9.5, 18.5, -52]));
      const hh = 154 * Math.tan((this.fov / 2) * Math.PI / 180), hw = hh * Math.max(a, .5); // 远处那颗在 z = -140
      this.farY = -hh * .97; // 只从底边露出半个圆顶（在左侧导航和小狗之间）
      this.far.position.set(-hw * .42, this.farY, -140);
    }
  },

  /* ---------- 换一颗星球：行星、星云、星星的颜色跟着当前专辑走 ---------- */
  setPalette(p) { if (!p) return; this.palTo = p; if (this.ok) this.palette(p, false); },
  palette(p, now) {
    const T = this.T, to = p.map((c) => new T.Color(c));
    if (now || !this.pal) this.pal = { cur: to.map((c) => c.clone()), to };
    else this.pal.to = to;
  },
  applyPalette() {
    const T = this.T, [a, b, c] = this.pal.cur, mix = (x, y, k) => x.clone().lerp(y, k); // 亮色 / 主色 / 暗色
    const u = this.planetSpin.material.uniforms;
    u.uA.value.copy(b);                                   // 主色的云带
    u.uB.value.copy(mix(a, b, 0.45));                     // 亮的云带
    u.uC.value.copy(mix(c, b, 0.35));                     // 暗带
    u.uRim.value.copy(mix(a, new T.Color(0xffffff), 0.25));
    this.atmo.material.uniforms.uC.value.copy(mix(b, a, 0.4));
    const ring = this.ring.material.uniforms;
    ring.uA.value.copy(mix(b, c, 0.5)); ring.uB.value.copy(mix(a, b, 0.35));
    this.moon.material.uniforms.uRim.value.copy(mix(a, b, 0.5));
    const n = this.nebMat.uniforms;
    n.uA.value.copy(mix(new T.Color(0x3B4BD8), b, 0.45)); n.uB.value.copy(new T.Color(0x8A5CF6)); n.uC.value.copy(b);
    this.stars.forEach((s) => { s.material.uniforms.uTint.value.copy(b); });
  },

  /* ---------- 贴图（Canvas 生成，不依赖外部图片） ---------- */
  glowTexture(inner = 'rgba(255,255,255,1)', size = 128) {
    const T = this.T, c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner); g.addColorStop(0.28, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, size, size);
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
  streakTexture() {
    const T = this.T, c = document.createElement('canvas');
    c.width = 256; c.height = 16;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 16);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  },

  /* ---------- 星星：三层 ---------- */
  points(count, o, frag) {
    const T = this.T;
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), size = new Float32Array(count), phase = new Float32Array(count), speed = new Float32Array(count), range = new Float32Array(count);
    const palette = o.dust ? [[.72, .78, 1], [1, .9, .75], [.86, 1, .42], [1, .72, .8], [1, 1, 1]] : [[1, 1, 1], [1, 1, 1], [.72, .78, 1], [1, .86, .7], [.86, 1, .42]];
    const tanH = Math.tan((this.fov / 2) * Math.PI / 180), ax = Math.max(window.innerWidth / window.innerHeight, 1.9);
    for (let i = 0; i < count; i++) {
      // 离得越远铺得越宽：每一层都刚好铺满整个视野
      const z = o.z[0] + Math.random() * (o.z[1] - o.z[0]), hh = (14 - z) * tanH * 1.05;
      pos[i * 3] = (Math.random() * 2 - 1) * hh * ax; pos[i * 3 + 1] = (Math.random() * 2 - 1) * hh; pos[i * 3 + 2] = z;
      range[i] = hh;
      const c = palette[Math.floor(Math.random() * palette.length)], b = o.dust ? .5 + Math.random() * .5 : .55 + Math.random() * .45;
      col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
      size[i] = o.s[0] + Math.pow(Math.random(), 1.6) * (o.s[1] - o.s[0]); phase[i] = Math.random(); speed[i] = o.dust ? .12 + Math.random() * .2 : .5 + Math.random();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new T.BufferAttribute(col, 3));
    g.setAttribute('aSize', new T.BufferAttribute(size, 1));
    g.setAttribute('aPhase', new T.BufferAttribute(phase, 1));
    g.setAttribute('aSpeed', new T.BufferAttribute(speed, 1));
    g.setAttribute('aRange', new T.BufferAttribute(range, 1));
    const m = new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPR: { value: this.renderer.getPixelRatio() }, uDrift: { value: 0 }, uWarp: { value: 0 }, uCross: { value: o.cross || 0 }, uGain: { value: o.gain }, uTint: { value: new T.Color(0x5B6BFF) } },
      vertexShader: GLSL_STAR_VS, fragmentShader: frag,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    });
    const pts = new T.Points(g, m);
    pts.frustumCulled = false;
    this.scene.add(pts);
    return pts;
  },
  buildStars() {
    const lite = this.lite;
    this.stars = [
      this.points(lite ? 900 : 1700, { s: [1.3, 2.9], cross: 0, z: [-26, -120], gain: .9 }, GLSL_STAR_FS),
      this.points(lite ? 80 : 150, { s: [9, 16], cross: 1, z: [-16, -64], gain: 1 }, GLSL_STAR_FS),
      this.points(lite ? 36 : 64, { s: [16, 38], z: [-1.5, -9], gain: .055, dust: true }, GLSL_DUST_FS),
    ];
  },

  /* ---------- 流星 ---------- */
  buildShots() {
    const T = this.T, tex = this.streakTexture();
    for (let i = 0; i < 3; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
      sp.visible = false; sp.userData = { on: false, life: 0, dur: 1, v: new T.Vector3() }; sp.position.z = -20;
      this.scene.add(sp); this.shots.push(sp);
    }
  },
  launchShot() {
    const sp = this.shots.find((s) => !s.userData.on); if (!sp) return;
    const u = sp.userData, hh = 34 * Math.tan((this.fov / 2) * Math.PI / 180), hw = hh * Math.max(this.camera.aspect, 1);
    const ang = (-25 - Math.random() * 30) * Math.PI / 180, v = 26 + Math.random() * 14;
    sp.position.set((Math.random() * 1.4 - 0.7) * hw, (0.15 + Math.random() * 0.7) * hh, -20);
    u.v.set(Math.cos(ang) * v, Math.sin(ang) * v, 0);
    u.life = 0; u.dur = .8 + Math.random() * .5; u.on = true; sp.visible = true;
    sp.material.rotation = ang; sp.scale.set(7, .5, 1);
  },
  updateShots(dt) {
    if (this.reduced) return;
    this.nextShot -= dt;
    if (this.nextShot <= 0) { this.nextShot = 5 + Math.random() * 9; this.launchShot(); }
    for (const sp of this.shots) {
      const u = sp.userData; if (!u.on) continue;
      u.life += dt;
      const p = u.life / u.dur;
      if (p >= 1) { u.on = false; sp.visible = false; continue; }
      sp.position.addScaledVector(u.v, dt); sp.material.opacity = Math.sin(p * Math.PI) * .9;
    }
  },

  /* ---------- 行星（带环 + 卫星）和远处那颗小行星 ---------- */
  bodyMat(fs, uniforms, extra) {
    return new this.T.ShaderMaterial(Object.assign({ uniforms: Object.assign({ uDim: { value: 1 } }, uniforms), vertexShader: GLSL_BODY_VS, fragmentShader: fs, toneMapped: false }, extra || {}));
  },
  /** 大气：比行星略大的一层壳，只画背面，露在星球外面的一圈在发光 */
  shell(R, k) {
    const T = this.T;
    const m = new T.Mesh(new T.SphereGeometry(R * k, 64, 48), new T.ShaderMaterial({
      uniforms: { uC: { value: new T.Color() }, uLightW: { value: this.sun }, uK: { value: Math.sqrt(1 - 1 / (k * k)) }, uDim: { value: 1 } },
      vertexShader: GLSL_BODY_VS, fragmentShader: GLSL_ATMO_FS, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    }));
    m.renderOrder = 1;
    return m;
  },
  buildBodies() {
    const T = this.T, R = 10, g = new T.Group(), col = () => ({ value: new T.Color() });
    const noRing = { uIn: { value: 1e9 }, uOut: { value: 1e9 } }, ringOf = { uIn: { value: R * 1.35 }, uOut: { value: R * 2.05 } };
    this.planetSpin = new T.Mesh(new T.SphereGeometry(R, 128, 80), this.bodyMat(GLSL_PLANET_FS, Object.assign({ uA: col(), uB: col(), uC: col(), uRim: col(), uLightW: { value: this.sun }, uLightO: { value: new T.Vector3(0, 1, 0) }, uRingN: { value: new T.Vector3(0, 1, 0) }, uTime: { value: 0 }, uR: { value: R } }, ringOf)));
    g.add(this.planetSpin);
    const rIn = R * 1.35, rOut = R * 2.05;
    this.ring = new T.Mesh(new T.RingGeometry(rIn, rOut, 240, 1), this.bodyMat(GLSL_RING_FS, { uA: col(), uB: col(), uLightW: { value: this.sun }, uCenter: { value: g.position }, uIn: { value: rIn }, uOut: { value: rOut } }, { vertexShader: GLSL_RING_VS, side: T.DoubleSide, transparent: true, depthWrite: false }));
    this.ring.rotation.x = Math.PI / 2 - 0.34;
    g.add(this.ring);
    this.atmo = this.shell(R, 1.17);
    g.add(this.atmo);
    this.moon = new T.Mesh(new T.SphereGeometry(1.1, 40, 28), this.bodyMat(GLSL_MOON_FS, { uLightW: { value: this.sun }, uRim: col() }));
    g.add(this.moon);
    g.rotation.z = -0.3;
    this.scene.add(g);
    this.planet = g;

    // 远处还有一颗小的：暖色，不跟专辑走 —— 画面里就有远、中、近三层了
    const f = new T.Group(), FR = 5;
    this.farSpin = new T.Mesh(new T.SphereGeometry(FR, 96, 64), this.bodyMat(GLSL_PLANET_FS, Object.assign({ uA: col(), uB: col(), uC: col(), uRim: col(), uLightW: { value: this.sun }, uLightO: { value: new T.Vector3(0, 1, 0) }, uRingN: { value: new T.Vector3(0, 1, 0) }, uTime: { value: 0 }, uR: { value: FR } }, noRing)));
    const farAtmo = this.shell(FR, 1.2);
    f.add(this.farSpin); f.add(farAtmo); f.rotation.z = 0.35;
    this.scene.add(f);
    this.far = f;
    const fu = this.farSpin.material.uniforms;
    fu.uA.value.set('#F08A4B'); fu.uB.value.set('#FFD9A6'); fu.uC.value.set('#5A1F14'); fu.uRim.value.set('#FFC38A');
    farAtmo.material.uniforms.uC.value.set('#FF9A5C');
    this.planet.updateMatrixWorld(true); this.far.updateMatrixWorld(true);
    this.dims = [this.planetSpin, this.ring, this.atmo, this.moon, this.farSpin, farAtmo].map((m) => m.material.uniforms.uDim);
  },

  /* ---------- 环境反射：给小狗的宇航服、玻璃罩用的（几块亮板 + 渐变底） ---------- */
  buildEnv() {
    const T = this.T, s = new T.Scene();
    s.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      vertexShader: `varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vY; void main(){ gl_FragColor = vec4(mix(vec3(0.004, 0.005, 0.02), vec3(0.05, 0.07, 0.2), smoothstep(-0.6, 1.0, vY)), 1.0); }`,
    })));
    const panel = (color, k, w, h, x, y, z) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    panel('#fff6e8', 6, 18, 18, -18, 22, 24);  // 太阳那块大的柔光箱
    panel('#8fa4ff', 1.6, 26, 30, 26, 6, 10);  // 右边一块冷色
    panel('#D8FF3E', 1.2, 20, 6, 8, -22, 16);  // 下面一点青柠的反光
    panel('#ff9a5c', 0.7, 14, 8, -22, -14, -6);
    const pm = new T.PMREMGenerator(this.renderer), rt = pm.fromScene(s, 0.06);
    this.scene.environment = rt.texture;
    pm.dispose();
  },
  /** 头盔玻璃罩上反射的那点东西：六个面的小立方体贴图（上面亮、下面暗） */
  envCube() {
    const T = this.T, face = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d'), 64); return c; };
    const side = (a) => face((x, s) => { const g = x.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#1B2246'); g.addColorStop(1, '#07081A'); x.fillStyle = g; x.fillRect(0, 0, s, s); x.fillStyle = `rgba(255,255,255,${a})`; x.fillRect(s * .18, 0, s * .09, s); x.fillStyle = `rgba(216,255,62,${a * .35})`; x.fillRect(s * .62, s * .55, s * .2, s * .06); });
    const tex = new T.CubeTexture([
      side(.3), side(.16),
      face((x, s) => { const g = x.createRadialGradient(s * .4, s * .4, 0, s * .5, s * .5, s * .75); g.addColorStop(0, '#FFFFFF'); g.addColorStop(.45, '#C9D8FF'); g.addColorStop(1, '#3A4788'); x.fillStyle = g; x.fillRect(0, 0, s, s); }),
      face((x, s) => { const g = x.createRadialGradient(s * .5, s * .5, 0, s * .5, s * .5, s * .7); g.addColorStop(0, '#2A3320'); g.addColorStop(1, '#05060F'); x.fillStyle = g; x.fillRect(0, 0, s, s); }),
      side(.22), side(.1),
    ]);
    tex.colorSpace = T.SRGBColorSpace; tex.needsUpdate = true;
    return tex;
  },

  /* ---------- 宇航员小狗 ---------- */
  buildDog() {
    const T = this.T, P = T.MeshPhysicalMaterial, S = T.MeshStandardMaterial;
    const fur = (color, sheen) => new P({ color, roughness: .84, sheen: 1, sheenRoughness: .75, sheenColor: new T.Color(sheen), envMapIntensity: .45 });
    const flame = (c1, c2, seed) => new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uC1: { value: new T.Color(c1) }, uC2: { value: new T.Color(c2) } },
      vertexShader: `varying vec2 vUv; varying vec3 vN, vV;
        void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime, uSeed; uniform vec3 uC1, uC2; varying vec2 vUv; varying vec3 vN, vV;
        void main(){
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 0.8);
          float f = 0.78 + 0.22 * sin(uTime * 21.0 + uSeed) * sin(uTime * 15.3 + uSeed * 2.7);
          float a = (1.0 - vUv.y); a *= a;
          gl_FragColor = vec4(mix(uC1, uC2, vUv.y) * 2.0 * a * edge * f, a * edge);
        }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    });
    const M = {
      suit: new P({ color: 0xF3F5FB, roughness: .42, clearcoat: 1, clearcoatRoughness: .16, envMapIntensity: .5 }),
      suitDark: new P({ color: 0xD5DBEA, roughness: .5, clearcoat: .7, clearcoatRoughness: .25, envMapIntensity: .7 }),
      orange: new P({ color: 0xFF8A3D, roughness: .34, clearcoat: .9, clearcoatRoughness: .18, envMapIntensity: .7 }),
      fur: fur(0xE9B979, 0xFFE6BF),
      furDark: fur(0xC98A4B, 0xFFD9A8),
      cream: new P({ color: 0xFFF1DC, roughness: .82, sheen: 1, sheenRoughness: .6, sheenColor: new T.Color(0xffffff), envMapIntensity: .5 }),
      black: new P({ color: 0x16171F, roughness: .1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.2 }),
      white: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }),
      pink: new P({ color: 0xFF8FA3, roughness: .5, clearcoat: .6, envMapIntensity: .6 }),
      glass: new T.ShaderMaterial({
        uniforms: { uEnv: { value: this.envCube() }, uC: { value: new T.Color('#CFE0FF') } },
        vertexShader: `varying vec3 vN, vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform samplerCube uEnv; uniform vec3 uC; varying vec3 vN, vV;
          void main(){ vec3 N = normalize(vN), V = normalize(vV); float f = pow(1.0 - abs(dot(N, V)), 3.0);
            vec3 env = textureCube(uEnv, reflect(-V, N)).rgb;
            gl_FragColor = vec4(uC * (0.025 + f * 1.25) + env * (0.05 + f * 0.6), 1.0); }`,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
      }),
      lime: new T.MeshBasicMaterial({ color: new T.Color(0xD8FF3E).multiplyScalar(1.8), toneMapped: false }),
      metal: new S({ color: 0xB9C1D6, roughness: .3, metalness: .9 }),
      limeStd: new P({ color: 0xD8FF3E, roughness: .32, clearcoat: .8, clearcoatRoughness: .15, envMapIntensity: .7 }),
      dark: new S({ color: 0x1A1C28, roughness: .5 }),
    };
    const Sph = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, seg = 32) => { const m = new T.Mesh(new T.SphereGeometry(r, seg, Math.max(12, seg * .75 | 0)), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
    const root = new T.Group(), body = new T.Group();
    body.position.y = -0.75; // 让视觉中心落在原点
    root.add(body);

    // 躯干与胸前面的橙色面板
    body.add(Sph(1, M.suit, 0, .1, 0, .98, 1.12, .86, 48));
    body.add(Sph(.42, M.orange, 0, .34, .72, 1, .8, .5));
    body.add(Sph(.085, M.lime, 0, .44, .93));
    const collar = new T.Mesh(new T.TorusGeometry(.84, .13, 18, 56), M.orange);
    collar.rotation.x = Math.PI / 2; collar.position.y = 1.0; body.add(collar);

    // 头
    const head = new T.Group(); head.position.y = 1.78; body.add(head);
    head.add(Sph(.92, M.fur, 0, 0, 0, 1.05, .95, .95, 48));
    head.add(Sph(.46, M.cream, 0, -.28, .66, 1.05, .72, .8));
    head.add(Sph(.14, M.black, 0, -.1, 1.0, 1.2, .85, .9));
    head.add(Sph(.1, M.pink, .05, -.5, .9, 1.15, .42, 1.3)); // 舌头
    const eyes = [-1, 1].map((sx) => Sph(.115, M.black, .36 * sx, .1, .74, 1, 1, 1, 20));
    eyes.forEach((e) => head.add(e));
    [-1, 1].forEach((sx) => head.add(Sph(.038, M.white, .36 * sx + .04, .145, .84, 1, 1, 1, 12)));
    [-1, 1].forEach((sx) => head.add(Sph(.13, M.pink, .62 * sx, -.18, .6, 1.35, .65, .5, 20)));
    const ears = [-1, 1].map((sx) => {
      const g = new T.Group(); g.position.set(.54 * sx, .74, -.02);
      const outer = new T.Mesh(new T.ConeGeometry(.3, .62, 28), M.furDark); outer.position.y = .25; g.add(outer);
      const inner = new T.Mesh(new T.ConeGeometry(.16, .4, 20), M.cream); inner.position.set(0, .2, .2); g.add(inner);
      g.rotation.z = -.26 * sx; head.add(g); return g;
    });
    head.add(new T.Mesh(new T.SphereGeometry(1.36, 56, 40), M.glass)); // 头盔玻璃罩
    head.add(Sph(.2, M.white, -.64, .81, .89, 1.3, .5, .3, 16));          // 玻璃上的高光
    head.add(Sph(.07, M.white, .72, -.5, 1.06, 1.5, .5, .3, 12));
    const rod = new T.Mesh(new T.CylinderGeometry(.03, .03, .52, 10), M.metal); rod.position.y = 1.6; head.add(rod);
    const tip = Sph(.1, M.lime, 0, 1.9, 0, 1, 1, 1, 16); head.add(tip);   // 天线顶端的信号灯
    // 耳机（打歌时戴上）：一道梁 + 两个耳罩
    const phones = new T.Group();
    phones.position.z = -.42;
    phones.add(new T.Mesh(new T.TorusGeometry(1.52, .075, 12, 48, Math.PI), M.limeStd));
    [-1, 1].forEach((sx) => {
      const cup = new T.Mesh(new T.CylinderGeometry(.34, .34, .2, 28), M.limeStd);
      cup.rotation.z = Math.PI / 2; cup.position.set(1.5 * sx, 0, 0); phones.add(cup);
      const pad = new T.Mesh(new T.CylinderGeometry(.37, .37, .07, 28), M.dark);
      pad.rotation.z = Math.PI / 2; pad.position.set(1.39 * sx, 0, 0); phones.add(pad);
    });
    phones.visible = false;
    head.add(phones);

    // 手臂（向外上方张开，像在失重里飞）
    const arms = [-1, 1].map((sx) => {
      const g = new T.Group(); g.position.set(.8 * sx, .62, .06);
      const a = new T.Mesh(new T.CapsuleGeometry(.23, .56, 8, 20), M.suit); a.position.y = -.32; g.add(a);
      g.add(Sph(.27, M.orange, 0, -.76, 0));
      g.rotation.z = sx * 2.25; body.add(g); return g;
    });
    // 腿
    const legs = [-1, 1].map((sx) => {
      const g = new T.Group(); g.position.set(.4 * sx, -.9, 0);
      const l = new T.Mesh(new T.CapsuleGeometry(.26, .46, 8, 20), M.suit); l.position.y = -.3; g.add(l);
      g.add(Sph(.34, M.orange, 0, -.7, .08, 1, .8, 1.22));
      g.rotation.x = .22; body.add(g); return g;
    });
    // 尾巴
    const tail = new T.Group(); tail.position.set(0, -.5, -.8); tail.rotation.x = -.75;
    const tb = new T.Mesh(new T.CapsuleGeometry(.12, .44, 6, 16), M.fur); tb.position.y = .26; tail.add(tb);
    tail.add(Sph(.14, M.cream, 0, .56, 0, 1, 1, 1, 16));
    body.add(tail);
    // 背包与喷口：两圈火（外橙内青柠）+ 喷口那儿一团光
    body.add(Sph(.5, M.suitDark, 0, .38, -.9, 1, 1.05, .5, 32));
    const glowTex = this.glowTexture(), glows = [];
    const flames = [-1, 1].map((sx, i) => {
      const nozzle = new T.Mesh(new T.CylinderGeometry(.13, .16, .26, 20), M.metal); nozzle.position.set(.28 * sx, -.18, -.9); body.add(nozzle);
      const f = new T.Mesh(new T.ConeGeometry(.12, .55, 16), flame(0xFFB347, 0xD8FF3E, i * 3.1)); f.position.set(.28 * sx, -.6, -.9); f.rotation.x = Math.PI; body.add(f);
      const f2 = new T.Mesh(new T.ConeGeometry(.07, .34, 12), flame(0xD8FF3E, 0xFFFFFF, i * 5.7 + 1)); f2.position.set(.28 * sx, -.5, -.9); f2.rotation.x = Math.PI; body.add(f2);
      const gl = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xFFB347, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
      gl.position.set(.28 * sx, -.5, -.9); gl.scale.setScalar(.9); body.add(gl); glows.push(gl);
      return [f, f2];
    });
    // 身后那圈青柠柔光：跟着小狗走，大小随小狗缩放
    const halo = new T.Sprite(new T.SpriteMaterial({ map: this.glowTexture('rgba(255,255,255,.45)'), color: 0xD8FF3E, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    halo.position.set(0, -.3, -2.4); halo.scale.set(8, 8, 1); root.add(halo);
    this.halo = halo;

    root.visible = false;
    this.scene.add(root);
    this.dog = { root, body, head, eyes, ears, arms, legs, tail, flames, glows, tip, phones };
  },

  /* ---------- 甩出来的小星星 ---------- */
  buildBurst() {
    const T = this.T, map = this.starTexture(), colors = [0xD8FF3E, 0xFF8A3D, 0xFFFFFF, 0xFF4D6D];
    for (let i = 0; i < 26; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map, color: colors[i % colors.length], transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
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
  warp() { if (this.ok && !this.reduced) { this.warping = 1; this.launchShot(); } },
  /** 页面视图（星球 / 歌单 / 创作 / 我的）里行星退后压暗，别抢卡片上的字；回到刷刷页亮回来 */
  setFocus(on) { this.dimTo = on ? 0.3 : 1; },
  /** 戴上 / 摘下耳机（歌单页、歌曲版） */
  setPhones(on) { if (this.dog) this.dog.phones.visible = !!on; },
  /** 跟着节拍点头、甩手；bpm 传 0 停下 */
  groove(bpm) { this.bpm = bpm || 0; },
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

  /* ---------- 后期：星云 → 场景 → 辉光 → 合成 ---------- */
  buildPost() {
    const T = this.T, r = this.renderer, gl = r.getContext(), ext = r.extensions;
    const hdr = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'); // 能不能存比 1 还亮的颜色
    const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
    let samples = 0;
    if (hdr) {
      // 试试这台设备能不能给半精度浮点开 4 倍抗锯齿；不行就不开（画面照样出，只是边缘硬一点）
      while (gl.getError() !== gl.NO_ERROR) { /* 先清掉之前攒下的错误 */ }
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA16F, 4, 4);
      samples = gl.getError() === gl.NO_ERROR && gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES) >= 2 ? 4 : 0;
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      gl.deleteRenderbuffer(rb);
    }
    const mk = (o = {}) => new T.WebGLRenderTarget(4, 4, { type, depthBuffer: !!o.depth, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, samples: o.msaa ? samples : 0 });
    const P = { type, msaa: samples, W: 4, H: 4, scene: mk({ depth: true, msaa: true }), neb: mk(), lv: [{}, {}, {}].map(() => ({ a: mk(), b: mk() })) };
    const mat = (fs, uniforms) => new T.ShaderMaterial({ uniforms, vertexShader: GLSL_QUAD_VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
    this.nebMat = mat(GLSL_NEB_FS, { uRes: { value: new T.Vector2(4, 4) }, uOff: { value: new T.Vector2() }, uTime: { value: 0 }, uA: { value: new T.Color(0x3B4BD8) }, uB: { value: new T.Color(0x8A5CF6) }, uC: { value: new T.Color(0x5B6BFF) } });
    this.bright = mat(GLSL_BRIGHT_FS, { tSrc: { value: P.scene.texture }, uTexel: { value: new T.Vector2() }, uThresh: { value: 0.78 } });
    this.blurMat = mat(GLSL_BLUR_FS, { tSrc: { value: null }, uDir: { value: new T.Vector2() } });
    this.comp = mat(GLSL_COMP_FS, { tScene: { value: P.scene.texture }, tB0: { value: P.lv[0].a.texture }, tB1: { value: P.lv[1].a.texture }, tB2: { value: P.lv[2].a.texture }, uExp: { value: 1.05 }, uTime: { value: 0 }, uStrength: { value: 0.6 }, uRes: { value: new T.Vector2() } });
    // 全屏只用一个三角形（比两个三角形少一条对角线上的重复计算）
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    geo.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new T.Scene();
    this.quad = new T.Mesh(geo, this.nebMat); this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    // 场景最底下那层：把算好的星云铺满（画布从此是不透明的，星星、行星都叠在它上面）
    const bg = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { tNeb: { value: P.neb.texture } }, vertexShader: GLSL_QUAD_VS, fragmentShader: `uniform sampler2D tNeb; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tNeb, vUv).rgb, 1.0); }`, depthTest: false, depthWrite: false, toneMapped: false }));
    bg.frustumCulled = false; bg.renderOrder = -100;
    this.scene.add(bg);
    this.post = P;
  },
  blit(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.quadScene, this.quadCam); },
  /** 高斯模糊，横一次竖一次；步长按目标那张图的大小算，所以从大图往小图画的时候顺便就缩小了 */
  blur(src, dst, dx, dy) { const m = this.blurMat; m.uniforms.tSrc.value = src.texture; m.uniforms.uDir.value.set(dx * 1.6 / dst.width, dy * 1.6 / dst.height); this.blit(m, dst); },
  render() {
    const r = this.renderer, P = this.post, [l0, l1, l2] = P.lv;
    this.blit(this.nebMat, P.neb);
    r.setRenderTarget(P.scene);
    r.render(this.scene, this.camera);
    this.bright.uniforms.uTexel.value.set(1 / P.W, 1 / P.H);
    this.blit(this.bright, l0.a);
    this.blur(l0.a, l0.b, 1, 0); this.blur(l0.b, l0.a, 0, 1);
    this.blur(l0.a, l1.b, 1, 0); this.blur(l1.b, l1.a, 0, 1);
    this.blur(l1.a, l2.b, 1, 0); this.blur(l2.b, l2.a, 0, 1);
    this.comp.uniforms.uTime.value = this.reduced ? 0 : this.t; // 减少动态效果：星云、星光这些自己会动的不动
    this.blit(this.comp, null);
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
      const worldH = 2 * (this.camera.position.z - this.dogZ) * Math.tan((this.camera.fov / 2) * Math.PI / 180);
      ts = (r.height / window.innerHeight) * worldH / this.dogH;
    } else { tx = this.dx; ty = this.dy; } // 没有落脚点：原地缩小消失
    if (!isFinite(tx) || !isFinite(ty) || !isFinite(ts)) { d.root.visible = false; return; } // 窗口还没有大小：这一帧先不算（不然无效值会一直留着）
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
    this.halo.material.opacity = .34 * Math.min(1, s / .45);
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
      if (this.bpm > 0) {
        // 打歌：跟着节拍点头、甩手
        const beat = (t * this.bpm / 60) * Math.PI * 2;
        d.head.position.y = 1.78 + Math.sin(beat) * .07;
        d.head.rotation.z = Math.sin(beat / 2) * .06;
        d.arms[0].rotation.z = -2.25 - Math.sin(beat + Math.PI) * .35;
        d.arms[1].rotation.z = 2.25 + Math.sin(beat) * .5;
      } else {
        d.head.position.y = 1.78; d.head.rotation.z = 0;
        d.arms[0].rotation.z = -2.25;
        d.arms[1].rotation.z = 2.25 + Math.sin(t * 4.2) * .22;
      }
      d.flames.forEach(([f, f2], i) => {
        f.material.uniforms.uTime.value = t; f2.material.uniforms.uTime.value = t;
        f.scale.set(1, .75 + Math.random() * .5 + this.warping * .8, 1); f2.scale.set(1, .8 + Math.random() * .5, 1);
        d.glows[i].scale.setScalar(.75 + Math.random() * .3 + this.warping * .9);
      });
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
    const k = 1 - Math.pow(.001, dt), calm = this.reduced ? 0 : 1;
    this.pointer.x = lerp(this.pointer.x, this.pointer.tx, k);
    this.pointer.y = lerp(this.pointer.y, this.pointer.ty, k);
    this.scroll.y = lerp(this.scroll.y, this.scroll.to, k);
    // 镜头跟着指针做视差；没动的时候也在慢慢漂，画面一直是活的
    // 页面往下滚时镜头跟着往上抬：身后的星球、星星比卡片走得慢，前后就有层次
    this.camera.position.set(this.pointer.x * .9 + Math.sin(t * .21) * .14 * calm, this.pointer.y * .45 + this.scroll.y + Math.sin(t * .17 + 1.3) * .1 * calm, 14);
    const fov = this.fov + this.warping * 5; // 穿梭时视野拉开一点，像在往前冲
    if (Math.abs(fov - this.camera.fov) > .01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(0, 0, -20);
    this.warping *= Math.exp(-dt * 3.4);
    this.drift += dt * ((this.reduced ? 0 : .35) + this.warping * 26);
    const n = this.nebMat.uniforms;
    n.uTime.value = t; n.uOff.value.set(-this.pointer.x * .07, -this.pointer.y * .05 - this.scroll.y * .04);
    this.stars.forEach((s) => { const u = s.material.uniforms; u.uTime.value = t; u.uDrift.value = this.drift; u.uWarp.value = this.warping; });
    if (this.pal) { // 换了专辑：颜色慢慢过渡过去
      const kp = 1 - Math.pow(.04, dt); let moved = false;
      this.pal.cur.forEach((c, i) => { const o = this.pal.to[i]; if (Math.abs(c.r - o.r) + Math.abs(c.g - o.g) + Math.abs(c.b - o.b) > 1e-4) { c.lerp(o, kp); moved = true; } });
      if (moved) this.applyPalette();
    }
    this.planetSpin.rotation.y += dt * .03;
    this.planet.updateMatrixWorld(true);
    const pu = this.planetSpin.material.uniforms;
    pu.uTime.value = t;
    this._m4.copy(this.planetSpin.matrixWorld).invert();
    pu.uLightO.value.copy(this.sun).transformDirection(this._m4);                                         // 太阳方向，换到行星自己的坐标里
    pu.uRingN.value.set(0, 0, 1).transformDirection(this.ring.matrixWorld).transformDirection(this._m4);  // 星环平面的法线，也换过去（算星环投在行星上的影子）
    this.moonA += dt * .12;
    this.moon.position.set(Math.cos(this.moonA) * 31, Math.sin(this.moonA) * 31 * .28 + 5, Math.sin(this.moonA) * 20);
    this.farSpin.rotation.y -= dt * .05;
    this.farSpin.material.uniforms.uTime.value = t;
    this.far.position.y = this.farY + Math.sin(t * .13) * .5;
    const dim = lerp(this.dim, this.dimTo, k);
    if (Math.abs(dim - this.dim) > 1e-4) { this.dim = dim; this.dims.forEach((u) => { u.value = dim; }); }
    this.updateDog(dt, t);
    this.updateBurst(dt);
    this.updateShots(dt);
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
    if (this.vw !== window.innerWidth || this.vh !== window.innerHeight) { this.vw = window.innerWidth; this.vh = window.innerHeight; this.resize(); }
    if (!this.vw || !this.vh) { this.last = 0; return; } // 窗口还没有大小（页面刚打开、还没显示出来）：先不画
    const dt = this.last ? Math.min(.05, (now - this.last) / 1000) : .016;
    this.last = now; this.lastFrame = now;
    this.t += dt;
    this.update(dt, this.t);
    this.render();
  },
  /** 手动推进 n 帧（调试用） */
  tick(n = 1, dt = .016) { if (!this.ok) return; for (let i = 0; i < n; i++) { this.t += dt; this.update(dt, this.t); } this.render(); },
};
