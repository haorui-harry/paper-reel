#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 成片合成的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 * 创作舱直连视频模型的那些「不用浏览器就能验」的逻辑：
 *   1. 给「直播式」WebM 补时长：补在哪、值是多少、不该动的别动
 *   2. 万相各代的参数（哪一代能选时长、哪一代只能 5 秒）
 *   3. 每一镜的画面提示词：文本模型写不出来的时候，有几镜就有几条
 *   4. 解说的声音从哪儿来（按文本模型的服务商推断）
 *   5. 发给两家的请求长什么样：地址、请求头、请求体（真接口要 Key，用假的 fetch 接住）
 *   6. 备料的暂存：做到一半关了页面，回来接着做不重复花钱（本机存储、网络都用假的顶替）
 *   7. 报错说人话、模型输出断了打捞、盯任务不放弃、歌的任务号接着等、两边的作品不互相盖
 *   8. Key 体检说清是哪一项不对、备选的开场、让模型写文案、挑声音、料改挂到新的时间戳下
 * 出片之后（字幕文件、封面、发布包、质量关）和创作舱的界面，在 tools/test/export_test.mjs 里。
 * 真正录一遍要浏览器，那条是在页面里人工验的（见 tools/SCHEMA.md 第 7 节）。
 *
 *       node tools/test/compose_test.mjs
 * ============================================================ */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 300)}`); if (!ok) bad++; };

const load = (file, args, ret) => new Function(...Object.keys(args), readFileSync(join(ROOT, file), 'utf8') + `\nreturn ${ret};`)(...Object.values(args));
const Composer = load('js/compose.js', {}, 'Composer');
// creator.js 一加载就要读 Key、看自己从哪儿来：给它一个空的本机存储和一个最简的 document；
// 平时在 util.js 里的两个小函数（那里要用到页面）这里给最简的
const store = { get: (k, d) => d, set() {} };
const extractJSON = (t) => JSON.parse(String(t).match(/\{[\s\S]*\}/)[0]), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const C = load('js/creator.js', { store, document: { currentScript: null }, location: { href: 'http://localhost/' }, Voice: undefined, extractJSON, clamp }, '({ Video, VIDEO_PRESETS, AI })');
C.AI.ready = () => true; // 这里只看「配了哪一家」，不去真连
C.Video.cfg = { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com', model: 'wan2.7-t2v', apiKey: 'k' };

/* ---------- 1. 给 WebM 补时长 ---------- */
const cat = (...b) => Buffer.concat(b);
const size = (n) => { let len = 1; while (n > Math.pow(2, 7 * len) - 2) len++; const b = Buffer.alloc(len); b[0] = (0x80 >> (len - 1)) | Math.floor(n / Math.pow(256, len - 1)); for (let k = 1; k < len; k++) b[k] = Math.floor(n / Math.pow(256, len - 1 - k)) & 255; return b; };
const el = (hex, ...body) => { const b = cat(...body); return cat(Buffer.from(hex, 'hex'), size(b.length), b); };
const HEADER = Buffer.from('1a45dfa39f4286810042f7810042f2810442f381084282847765626d4287810442858102', 'hex');
const UNKNOWN = Buffer.from('01ffffffffffffff', 'hex'), TRACKS = el('1654ae6b', el('ae', el('d7', Buffer.from([1])), el('83', Buffer.from([1]))));
const info = (...extra) => el('1549a966', el('2ad7b1', Buffer.from('0f4240', 'hex')), el('4d80', Buffer.from('Chrome')), el('5741', Buffer.from('Chrome')), ...extra);
const block = (off, id) => el(id, Buffer.from([0x81, off >> 8, off & 255, 0x00]), Buffer.from([0x82, 0x49, 0x83]));
const cluster = (tc, ...blocks) => cat(Buffer.from('1f43b675', 'hex'), UNKNOWN, el('e7', Buffer.from([tc >> 8, tc & 255])), ...blocks);
const live = (infoEl, ...clusters) => cat(HEADER, Buffer.from('18538067', 'hex'), UNKNOWN, infoEl, TRACKS, ...clusters);
const payload = (el) => { let len = 1, mask = 0x80; while (!(el[4] & mask)) { mask >>= 1; len++; } let v = el[4] & (mask - 1); for (let k = 1; k < len; k++) v = v * 256 + el[4 + k]; return v; }; // 读 Info 元素自己的长度字段（ID 固定 4 个字节，长度字段 1～8 个字节）
const f64 = (ms) => { const b = Buffer.alloc(8); b.writeDoubleBE(ms); return b; };
const durationOf = (u8) => { const b = Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength); const at = b.indexOf(Buffer.from('448988', 'hex')); return at < 0 ? null : b.readDoubleBE(at + 3); };

const file = live(info(), cluster(0, block(0, 'a3'), block(33, 'a3'), el('a0', block(66, 'a1'))), cluster(100, block(0, 'a3'), block(50, 'a3')), cluster(200, block(20, 'a3')));
const out = Composer.withDuration(new Uint8Array(file), 19200);
one('1a 直播式的文件没有时长 → 补进去，值就是给的值', durationOf(out) === 19200, durationOf(out));
const orig = Buffer.from(file), after = Buffer.from(out.buffer, out.byteOffset, out.byteLength);
const oldInfoEnd = HEADER.length + 12 + 4 + 1 + payload(info()), newInfoEnd = oldInfoEnd + 11; // Info 的 ID 4 个字节、长度 1 个字节

one('1b 只多出时长那 11 个字节，Tracks 和后面的数据块一个字节没动', after.length === orig.length + 11 && after.subarray(0, HEADER.length + 12 + 4).equals(orig.subarray(0, HEADER.length + 12 + 4)) && after.subarray(newInfoEnd).equals(orig.subarray(oldInfoEnd)), [after.length, orig.length]);
one('1c Info 的长度跟着改对了：内容多了 11 个字节，还是用一个字节写得下', after[HEADER.length + 16] === (0x80 | (payload(info()) + 11)));
const derived = durationOf(Composer.withDuration(new Uint8Array(file)));
one('1d 没给时长：取最后一个数据块的时间戳（200+20）再加两帧', derived === 287, derived);
const withDur = live(info(el('4489', f64(1234))), cluster(0, block(10, 'a3')));
const same = new Uint8Array(withDur);
one('1e 文件本来就有时长：原样交回（浏览器算得比我们准）', Composer.withDuration(same, 99999) === same && durationOf(same) === 1234);
const seekable = cat(HEADER, Buffer.from('18538067', 'hex'), UNKNOWN, el('114d9b74', el('53ab', el('53ac', Buffer.from('1549a966', 'hex')))), info(), TRACKS, cluster(0, block(10, 'a3')));
const keep = new Uint8Array(seekable);
one('1f 带 SeekHead 的文件记着别的元素的位置：没有时长也不动它', Composer.withDuration(keep, 500) === keep && durationOf(keep) === null);
for (const junk of [new Uint8Array(0), new Uint8Array([1, 2, 3]), new Uint8Array(Buffer.from('1a45dfa39f4286810042f7810042f2810442f381084282847765626d42878104428581021853806701ffffffffffffffff', 'hex'))]) {
  try { Composer.withDuration(junk, 5); one('1g 不像 WebM 的字节：不崩、原样交回', true); } catch (e) { one('1g 不像 WebM 的字节：不崩、原样交回', false, String(e)); }
}
const fat = live(info(Buffer.alloc(112, 0x42)), cluster(0, block(10, 'a3'))); // Info 已经 140 多个字节：加上时长，长度得用两个字节写
const fatOut = Buffer.from(Composer.withDuration(new Uint8Array(fat), 1000).buffer);
one('1h Info 很长的时候，长度改用两个字节写，值对得上', fatOut[HEADER.length + 16] >> 6 === 1 && ((fatOut[HEADER.length + 16] & 0x3f) << 8 | fatOut[HEADER.length + 17]) === payload(info(Buffer.alloc(112, 0x42))) + 11 && durationOf(new Uint8Array(fatOut.buffer)) === 1000, [fatOut[HEADER.length + 16], fatOut[HEADER.length + 17]]);
const blob = await Composer.fix(new Blob([file], { type: 'video/webm' }), 4321);
one('1i fix()：进去一个 Blob，出来还是 video/webm，时长补好了', blob.type === 'video/webm' && blob.size === file.length + 11 && durationOf(new Uint8Array(await blob.arrayBuffer())) === 4321);

/* ---------- 2. 万相各代的参数 ---------- */
const P = (m, want) => C.Video.wanParams(m, want);
one('2a wan2.7：分辨率 + 比例 + 时长按解说来，夹在 2～15 秒', JSON.stringify(P('wan2.7-t2v', 7.6)) === JSON.stringify({ resolution: '720P', ratio: '9:16', duration: 8 }) && P('wan2.7-t2v', 1).duration === 2 && P('wan2.7-t2v', 40).duration === 15, P('wan2.7-t2v', 7.6));
one('2b wan2.6：size + 时长按解说来', JSON.stringify(P('wan2.6-t2v', 9.4)) === JSON.stringify({ size: '720*1280', duration: 9 }), P('wan2.6-t2v', 9.4));
one('2c wan2.5：只有 5 秒和 10 秒两档', P('wan2.5-t2v-preview', 4).duration === 5 && P('wan2.5-t2v-preview', 6).duration === 10);
one('2d wan2.2 / 2.1：固定 5 秒，分辨率各是各的', JSON.stringify(P('wan2.2-t2v-plus', 9)) === JSON.stringify({ size: '480*832' }) && JSON.stringify(P('wan2.1-t2v-turbo', 9)) === JSON.stringify({ size: '720*1280' }));

/* ---------- 3. 画面提示词 ---------- */
const ep = { title_zh: '一篇假论文', scenes: [{ t: 'hook', n: '开场', v: { lines: ['一'] } }, { t: 'counter', n: '提高了 12.5%', v: { value: 12.5 } }, { t: 'outro', n: '', v: {} }] };
C.AI.chat = async () => { throw new Error('模型不肯说'); };
const fb = await C.Video.shotPrompts(ep, '纸片拼贴');
one('3a 文本模型写不出来：有几镜就有几条，带着画面风格，不带解说里的数字', fb.length === 3 && fb.every((p) => p.includes('纸片拼贴')) && !fb[1].includes('12.5'), fb);
C.AI.chat = async () => '{"shots":["甲甲甲","乙乙乙","丙丙丙"]}';
one('3b 文本模型写出来了：用它写的', (await C.Video.shotPrompts(ep, '')).join() === '甲甲甲,乙乙乙,丙丙丙');
C.AI.chat = async () => '{"shots":["只有一条"]}';
one('3c 条数不够：当作没写出来', (await C.Video.shotPrompts(ep, '赛博')).length === 3 && (await C.Video.shotPrompts(ep, '赛博'))[0].includes('赛博'));

/* ---------- 4. 解说的声音从哪儿来 ---------- */
const src = (cfg) => { C.AI.cfg = cfg; return C.Video.narrationSource(); };
const K = 'sk-x';
one('4a 文本模型是百炼：同一个 Key 拿去配音，地址去掉兼容模式的后缀', JSON.stringify(src({ provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'q', apiKey: K })) === JSON.stringify({ kind: 'dashscope', base: 'https://dashscope.aliyuncs.com', key: K, model: 'qwen3-tts-flash', voice: 'Cherry' }));
one('4b 文本模型是硅基流动：CosyVoice，关掉流式', (src({ provider: 'siliconflow', baseUrl: 'https://api.siliconflow.cn/v1', model: 'd', apiKey: K }) || {}).model === 'FunAudioLLM/CosyVoice2-0.5B' && src({ provider: 'siliconflow', baseUrl: 'https://api.siliconflow.cn/v1', model: 'd', apiKey: K }).extra.stream === false);
one('4c 文本模型是 OpenAI 的兼容接口：gpt-4o-mini-tts', (src({ provider: 'custom', baseUrl: 'https://api.openai.com/v1', model: 'g', apiKey: K }) || {}).model === 'gpt-4o-mini-tts');
one('4d 别的接口配音不了：告诉调用方「没有声音来源」，不乱猜', src({ provider: 'custom', baseUrl: 'http://127.0.0.1:8787/v1', model: 'm', apiKey: K }) === null);
const C2 = load('js/creator.js', { store, document: { currentScript: null }, location: { href: 'http://localhost/' }, extractJSON, clamp, Voice: { use: () => true, cfg: { baseUrl: 'https://api.siliconflow.cn/v1', apiKey: 'v', model: 'vm', voice: 'vv', provider: 'siliconflow' } } }, 'Video');
one('4e 「真人声解说」里配了声音：优先用它', JSON.stringify(C2.narrationSource()) === JSON.stringify({ kind: 'openai', base: 'https://api.siliconflow.cn/v1', key: 'v', model: 'vm', voice: 'vv', extra: { stream: false } }));

/* ---------- 5. 发给两家的请求长什么样（真接口要 Key，这里用假的 fetch 把请求接住，看请求本身对不对） ---------- */
const realFetch = globalThis.fetch, calls = [];
const replies = [
  { output: { task_status: 'PENDING', task_id: 't1' } },                                                                                    // 1 百炼：提交
  { output: { task_status: 'SUCCEEDED', video_url: 'https://dashscope-result-sh.oss-accelerate.aliyuncs.com/a.mp4?Expires=1&Signature=x' } }, // 2 百炼：问进度
  { requestId: 'r1' },                                                                                                                        // 3 硅基流动：提交
  { status: 'Succeed', reason: '', results: { videos: [{ url: 'https://files.example.siliconflow.cn/b.mp4' }] } },                           // 4 硅基流动：问进度
  { code: 'Throttling.RateQuota', message: 'Requests rate limit exceeded' },                                                                  // 5 被限流
  { code: 'InvalidApiKey', message: 'Invalid API-key provided.' },                                                                            // 6 Key 不对
];
globalThis.fetch = async (url, init = {}) => {
  const n = calls.length;
  calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null });
  const hit = replies[n] || {};
  return { ok: n < 4, status: n === 4 ? 429 : n === 5 ? 401 : 200, json: async () => hit, headers: { get: () => null } };
};
try {
  C.Video.cfg = { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com', model: 'wan2.7-t2v', apiKey: 'sk-k' };
  one('5a 百炼 · 提交：异步请求头、Bearer、画面描述、不要文字水印、按解说要 8 秒', (await C.Video.submitClip('一束光汇聚', 7.6)) === 't1' && calls[0].url.endsWith('/api/v1/services/aigc/video-generation/video-synthesis') && calls[0].headers['X-DashScope-Async'] === 'enable' && calls[0].headers.Authorization === 'Bearer sk-k' && calls[0].body.input.prompt === '一束光汇聚' && /字幕|水印/.test(calls[0].body.input.negative_prompt) && JSON.stringify(calls[0].body.parameters) === JSON.stringify({ resolution: '720P', ratio: '9:16', duration: 8 }), calls[0]);
  const pb = await C.Video.pollClip('t1');
  one('5b 百炼 · 问进度：带着 Key 问任务号，做成后拿到短片的完整地址', calls[1].method === 'GET' && calls[1].url.endsWith('/api/v1/tasks/t1') && calls[1].headers.Authorization === 'Bearer sk-k' && JSON.stringify(pb) === JSON.stringify({ state: 'done', url: replies[1].output.video_url }), [calls[1], pb]);
  C.Video.cfg = { provider: 'siliconflow', baseUrl: 'https://api.siliconflow.cn', model: 'MiniMaxAI/MiniMax-H3', apiKey: 'sk-s' };
  one('5c 硅基流动 · 提交：模型、画面描述、5～15 秒的时长、分辨率、比例（没有老的 image_size）', (await C.Video.submitClip('一束光汇聚', 20)) === 'r1' && calls[2].url === 'https://api.siliconflow.cn/v1/video/submit' && JSON.stringify(calls[2].body) === JSON.stringify({ model: 'MiniMaxAI/MiniMax-H3', prompt: '一束光汇聚', duration: 15, resolution: '768p', ratio: '9:16' }), calls[2]);
  const ps = await C.Video.pollClip('r1');
  one('5d 硅基流动 · 问进度：POST 任务号，做成后从 results.videos 里拿出地址', calls[3].method === 'POST' && calls[3].url.endsWith('/v1/video/status') && calls[3].body.requestId === 'r1' && ps.state === 'done' && ps.url === replies[3].results.videos[0].url, [calls[3], ps]);
  let err = null;
  try { await C.Video.submitClip('再提交一次', 5); } catch (e) { err = e; }
  one('5e 被限流：错误上带着状态码，调用方知道该等一等再提', err && err.status === 429 && /频繁/.test(err.message), err && [err.status, err.message]);
  C.Video.cfg = { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com', model: 'wan2.7-t2v', apiKey: 'sk-wrong' };
  let err2 = null;
  try { await C.Video.submitClip('Key 不对', 5); } catch (e) { err2 = e; }
  one('5f Key 不对：错误上说清楚了是 Key 的问题', err2 && err2.status === 401 && /Key 不对/.test(err2.message), err2 && [err2.status, err2.message]);
} finally { globalThis.fetch = realFetch; }

/* ---------- 6. 备料的暂存：做到一半关了页面，回来不重复花钱（本机存储用一块内存顶替） ---------- */
{
  const mem = new Map(), keysOf = () => [...mem.keys()];
  const memIDB = { set: async (k, v) => { mem.set(k, v); }, get: async (k) => mem.get(k), del: async (k) => { mem.delete(k); }, run: async () => keysOf() };
  const aborted = () => Object.assign(new Error('已取消'), { name: 'AbortError' });
  const D = load('js/creator.js', { store, document: { currentScript: null, hidden: false }, location: { href: 'http://localhost/' }, Voice: undefined, extractJSON, clamp, Composer, sleep: () => Promise.resolve(),
    window: { AudioContext: class { async decodeAudioData(b) { return { duration: b.byteLength / 8000 }; } close() { return Promise.resolve(); } } } }, '({ Video, Prep, AI, IDB })');
  Object.assign(D.IDB, memIDB);
  D.AI.ready = () => true;
  D.Video.cfg = { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com', model: 'wan2.7-t2v', apiKey: 'k' };
  let narr = 0;
  D.Video.shotPrompts = async () => ['镜一', '镜二', '镜三'];
  D.Video.narration = async () => { narr++; return new Blob([new Uint8Array(800)]); };
  let submits = 0, polls = [], grabs = 0, pollLimit = 0, ac = null, pollReply = () => ({ output: { task_status: 'RUNNING' } });
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url), dead = () => { if (init.signal && init.signal.aborted) throw aborted(); };
    if (init.method === 'POST') { dead(); submits++; return { ok: true, status: 200, json: async () => ({ output: { task_id: 'T' + submits } }), headers: { get: () => null } }; }
    if (/\/api\/v1\/tasks\//.test(u)) { const id = u.match(/tasks\/([^/]+)$/)[1]; polls.push(id); if (pollLimit && polls.length >= pollLimit) ac.abort(); dead(); return { ok: true, status: 200, json: async () => pollReply(id), headers: { get: () => null } }; }
    grabs++; return { ok: !/expired/.test(u), status: /expired/.test(u) ? 403 : 200, blob: async () => new Blob([new Uint8Array(50)], { type: 'video/mp4' }) };
  };
  const ep = { title_zh: '备料测试', scenes: [{ t: 'hook', n: '第一镜' }, { t: 'bullets', n: '第二镜' }, { t: 'outro', n: '' }] };
  const run = (signal, cache = { id: 'wtest', stamp: 'S1' }) => D.Video.prepare({ ep, style: '', signal, cache });
  try {
    ac = new AbortController(); pollLimit = 3;
    let e1 = null;
    try { await run(ac.signal); } catch (e) { e1 = e; }
    const meta = mem.get('prep:wtest'), narr1 = narr, sub1 = submits;
    one('6a 做到一半停了：三镜的任务号、有解说的两镜配音都存下来了（片尾没解说，不用配音）', e1 && e1.name === 'AbortError' && !!meta && meta.jobs.length === 3 && meta.jobs.every((j) => j.id) && [0, 1].every((i) => mem.has('prep:wtest:v' + i)) && !mem.has('prep:wtest:v2'), e1 && [e1.name, meta && meta.jobs.map((j) => j.id)]);
    pollLimit = 0;
    pollReply = () => ({ output: { task_status: 'SUCCEEDED', video_url: 'https://oss.example/' + polls.length + '.mp4' } });
    const p2 = await run();
    one('6b 回来接着等上次提交的任务：一镜都没有重新提交，配音没有重新要，三镜画面都齐了', submits === sub1 && narr === narr1 && p2.shots.length === 3 && p2.shots.every((s) => s.blob), [submits - sub1, narr - narr1]);
    one('6b2 取回来的画面也存下来了', [0, 1, 2].every((i) => mem.has('prep:wtest:c' + i)), keysOf());
    const net = submits + polls.length + grabs;
    const p3 = await run();
    one('6c 画面、配音都在本机：再备一次料，一次网都不走', submits + polls.length + grabs === net && p3.shots.every((s) => s.blob), submits + polls.length + grabs - net);
    const s4 = submits, M4 = () => mem.get('prep:wtest');
    await D.Video.prepare({ ep, style: '水彩', cache: { id: 'wtest', stamp: 'S2' } });
    one('6d 印章对不上（讲解或风格换了）：不吃旧的料，旧料清掉，三镜重新生成', submits === s4 + 3 && ['T4', 'T5', 'T6'].every((id) => M4().jobs.some((j) => j.id === id)), submits - s4);
    const M = () => mem.get('prep:wtest');
    const S2 = { id: 'wtest', stamp: 'S2' }, s5 = submits;
    pollReply = (id) => (id === 'T5' ? { output: { task_status: 'FAILED', message: '内容审核没过' } } : { output: { task_status: 'SUCCEEDED', video_url: 'https://oss.example/again.mp4' } });
    M().jobs[1].state = 'running'; mem.delete('prep:wtest:c1');
    const p5 = await run(undefined, S2);
    one('6e 上次提交的那一镜服务商没做成：只把这一镜重新提交', submits === s5 + 1 && p5.shots.every((s) => s.blob) && M().jobs[1].id === 'T7', [submits - s5, M().jobs.map((j) => j.id)]);
    const s6 = submits;
    M().jobs[2] = { prompt: M().jobs[2].prompt, want: M().jobs[2].want, id: 'T6', state: 'done', url: 'https://oss.example/expired.mp4' };
    mem.delete('prep:wtest:c2');
    const p6 = await run(undefined, S2);
    one('6f 任务号还查得到、短片地址却过期了：只把这一镜重新提交、重新取', submits === s6 + 1 && p6.shots.every((s) => s.blob) && M().jobs[2].id === 'T8', [submits - s6, M().jobs.map((j) => j.id)]);
    await D.Prep.clear('wtest');
    one('6g 清掉一集的料：任务单、配音、画面一个不留', !keysOf().some((k) => k.indexOf('prep:wtest') === 0), keysOf());
    await D.Prep.put('old', 'v', 0, new Blob(['x'])); await D.IDB.set('prep:old', { stamp: 's', at: Date.now() - 3 * 86400e3, jobs: [{}] });
    await D.Prep.put('orphan', 'c', 0, new Blob(['x']));
    await D.Prep.put('keep', 'c', 0, new Blob(['x'])); await D.IDB.set('prep:keep', { stamp: 's', at: Date.now() - 3 * 86400e3, jobs: [{}] });
    await D.Prep.sweep('keep');
    one('6h 大扫除：别的稿子放了两天的、只剩零碎文件的都清掉；正在做的这一集不动', !mem.has('prep:old') && !mem.has('prep:old:v0') && !mem.has('prep:orphan:c0') && mem.has('prep:keep') && mem.has('prep:keep:c0'), keysOf());
  } finally { globalThis.fetch = realFetch; }
}

/* ---------- 7. 报错说人话、输出断了打捞、盯任务不放弃、两边的作品不互相盖（网络、本机存储都用假的顶替） ---------- */
{
  const mem = new Map();
  const mk = () => load('js/creator.js', { store: { get: (k, d) => (mem.has(k) ? mem.get(k) : d), set: (k, v) => { mem.set(k, v); return true; } }, Data: { setWorks() {} }, S: (t, n, v) => ({ t, n, v: v || {} }), document: { currentScript: null, hidden: false }, location: { href: 'http://localhost/' }, Voice: undefined, extractJSON: (t) => { try { return extractJSON(t); } catch (e) { return null; } }, clamp, Composer, sleep: () => Promise.resolve() }, '({ Video, Prep, AI, IDB, Works, Music, sayRaw, sayHttp, sayErr, salvageArray, headOf })');
  const E = mk();
  E.AI.ready = () => true;
  one('7a 服务商的原话翻成中文：Key、余额、限流、模型名', /Key 不对/.test(E.sayRaw('Invalid API-key provided.')) && /余额/.test(E.sayRaw('Insufficient balance, please top up')) && /频繁/.test(E.sayRaw('Requests rate limit exceeded')) && /没有这个模型/.test(E.sayRaw('Model gpt-9 not found')) && E.sayRaw('') === '');
  one('7b 认不出的原话照抄（截到 90 字）；断网、地方不够换成中文', E.sayRaw('something odd happened') === 'something odd happened' && E.sayRaw('x'.repeat(200)).length === 90 && /连不上/.test(E.sayErr(new TypeError('Failed to fetch'))) && /地方不够/.test(E.sayErr(new Error('QuotaExceededError'))) && E.sayErr(new Error('随便什么')) === '随便什么' && E.sayErr(new Error('')) === '网络不通');
  const cut = '{"title_zh":"数字背后是一笔账","tags":["效率"],"quad":{"motivation":"要省钱"},"scenes":[{"t":"hook","n":"第一镜","v":{"lines":["大字"]}},{"t":"bullets","n":"第二镜","v":{"items":[{"icon":"a","title":"t"}]}},{"t":"counter","n":"第三镜","v":{"value":28.4,"decimals":1,"unit":"%","label":"指标"}},{"t":"outro","n":"第四镜","v":{"teaser":';
  const sv = E.salvageArray(cut, 'scenes'), hd = E.headOf(cut);
  one('7c 输出断在半路：写完整的镜头捞出来、没写完的不要；前面的标题、标签也还在', sv.length === 3 && sv[0].t === 'hook' && hd.title_zh === '数字背后是一笔账' && hd.tags[0] === '效率', [sv, hd]);
  one('7c2 数组本身没写完也一样；没有这个键就是空', E.salvageArray('{"lines":[["a","b"],["c","d"],["e', 'lines').length === 2 && E.salvageArray('{"x":1}', 'lines').length === 0 && E.salvageArray('', 'lines').length === 0);
  E.AI.chat = async () => cut;
  const sc = await E.AI.script({ title: 'Paper' }, {});
  one('7d 讲解只写了一半：照着捞出来的 3 镜做成一集（结尾补齐），不整份扔掉', sc.scenes.length === 4 && sc.scenes[2].t === 'counter' && sc.scenes[0].t === 'hook' && sc.scenes[sc.scenes.length - 1].t === 'outro' && sc.title_zh === '数字背后是一笔账', sc.scenes.map((x) => x.t));
  E.AI.chat = async () => '{"title_zh":"x","scenes":[{"t":"hook","n":"一"}]';
  let e1 = null;
  try { await E.AI.script({ title: 'P' }, {}); } catch (e) { e1 = e; }
  one('7d2 只写出 1～2 镜：成不了一集，老实说没解析出来', !!e1 && /能解析/.test(e1.message), e1 && e1.message);
  E.AI.chat = async () => '{"title":"账","style":"Lo-fi 说唱","bpm":90,"beat":"rap","lines":[["今天刷到一篇论文","讲的是注意力"],["一句话说清楚","不用绕弯子"],["数字会说话';
  const ly = await E.AI.lyrics({ title: 'P', abstract: 'a' }, { title_zh: 'T' }, {});
  one('7e 歌词断在半路：写完整的段落留下，歌名、速度也保住', ly.lines.length === 2 && ly.bpm === 90 && ly.beat === 'rap' && ly.title === '账' && ly.lines[0][0] === '今天刷到一篇论文', ly);
  const nz = E.AI.normalize({ title_zh: 'T', scenes: [{ t: 'hook', n: 'n', v: { badges: '热乎 #新' } }, { t: 'hook', n: 'n2', v: { badges: ['a'] } }] }, { title: 'P' });
  one('7f 标签被写成了一句话：拆成几个；本来就是列表的不动', nz.scenes[0].v.badges.join('|') === '热乎|新' && nz.scenes[1].v.badges.join('|') === 'a', nz.scenes.map((x) => x.v.badges));
  const calls = [];
  let reply = null;
  globalThis.fetch = async (url, init = {}) => {
    if (init.signal && init.signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
    calls.push(String(url));
    return reply(calls.length - 1, String(url));
  };
  try {
    E.Video.cfg = { provider: 'agent', baseUrl: 'https://vid.example', model: '', apiKey: 'k' };
    let n = 0;
    const json = (o) => ({ ok: true, status: 200, json: async () => o, headers: { get: () => null } });
    reply = () => { n++; if (n <= 2) throw new TypeError('Failed to fetch'); return json(n === 3 ? { data: { status: 'running', progress: 40 } } : { data: { status: 'completed', video_url: 'https://vid.example/v/1.mp4', seconds: 61 } }); };
    const v = await E.Video.watch('job1', {});
    one('7g 盯成片任务：网络抖了两下不算失败，接着问', !!v.url && /1\.mp4$/.test(v.url) && v.seconds === 61 && calls.length === 4, calls);
    calls.length = 0; reply = () => ({ ok: false, status: 404, json: async () => ({}), headers: { get: () => null } });
    let e2 = null;
    try { await E.Video.watch('gone', {}); } catch (e) { e2 = e; }
    one('7g2 服务商那边找不到任务了：明确说「没了」，任务号可以丢', !!e2 && e2.gone === true && /找不到/.test(e2.message), e2 && [e2.gone, e2.message]);
    calls.length = 0; reply = () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'Invalid API key' } }), headers: { get: () => null } });
    let e3 = null;
    try { await E.Video.watch('badkey', {}); } catch (e) { e3 = e; }
    one('7g3 Key 不对：第一次就停，报的是人话', !!e3 && e3.status === 401 && /Key 不对/.test(e3.message) && calls.length === 1, e3 && [e3.status, e3.message]);
    // 歌：提交了、还没等到就停了 → 任务号记下来，再点一次接着等
    E.Music.cfg = { provider: 'mureka', baseUrl: 'https://api.mureka.cn', model: 'auto', apiKey: 'k' };
    const ac = new AbortController(), args = { title: 'T', lines: [['a', 'b']], style: 'Lo-fi', bpm: 90, beat: 'lofi' };
    let polls = 0, subs = 0;
    reply = (k, u) => {
      if (/\/v1\/song\/generate$/.test(u)) { subs++; return json({ id: 'song1' }); }
      polls++; if (polls === 1) ac.abort();
      return Object.assign(json({ status: polls === 1 ? 'running' : 'succeeded', choices: [{ url: 'https://cdn.example/song1.mp3', duration: 61000 }] }), { blob: async () => new Blob([new Uint8Array(300)]) });
    };
    let e4 = null;
    try { await E.Music.generate(Object.assign({ signal: ac.signal }, args)); } catch (e) { e4 = e; }
    one('7h 歌提交了、还没等到就停了：任务号记下来', !!e4 && e4.name === 'AbortError' && subs === 1 && !!E.Music.pend && E.Music.pend.id === 'song1' && !!mem.get('music:pending'), [e4 && e4.name, subs, E.Music.pend]);
    polls = 0;
    const song = await E.Music.generate(args);
    one('7h2 再点一次：接着等那一首，没有重新提交；拿到音频后任务号清掉', subs === 1 && !!song.blob && song.blob.size === 300 && song.remoteUrl === 'https://cdn.example/song1.mp3' && !E.Music.pend, [subs, song && !!song.blob, E.Music.pend]);
    // 作品：另一个窗口存进来的，这边存盘时不会盖掉；这边删掉的，也不会被旧名单带回来
    const F = mk();
    mem.set('works', [{ id: 'a', createdAt: 1, updatedAt: 1, ep: { title_zh: 'A', scenes: [{ t: 'hook', n: 'a' }] } }]);
    await F.Works.load();
    const w = F.Works.create({});
    w.ep = { title_zh: 'B', scenes: [{ t: 'hook', n: 'b' }] };
    mem.set('works', mem.get('works').concat([{ id: 'c', createdAt: 3, updatedAt: 3, ep: { title_zh: 'C', scenes: [{ t: 'hook', n: 'c' }] } }]));
    F.Works.save(w);
    const ids = () => mem.get('works').map((x) => x.id).sort().join(), all = ['a', 'c', w.id].sort().join();
    one('7i 另一个窗口存进来的作品，这边存盘时不会把它盖掉', ids() === all && F.Works.list.map((x) => x.id).sort().join() === all && !!F.Works.get('c'), ids());
    await F.Works.remove('c');
    F.Works.save(w);
    one('7i2 这边删掉的，别的窗口留着的旧名单也不会把它带回来', ids() === ['a', w.id].sort().join(), ids());
  } finally { globalThis.fetch = realFetch; }
}

/* ---------- 8. Key 体检说清是哪一项不对、备选的开场、让模型写文案、挑声音、料改挂到新的时间戳下（网络、本机存储都用假的顶替） ---------- */
{
  const E = load('js/export.js', {}, '({ Export })');
  const mem = new Map();
  const D = load('js/creator.js', { store: { get: (k, d) => d, set() {} }, Data: { setWorks() {} }, S: (t, n, v) => ({ t, n, v: v || {} }), document: { currentScript: null, hidden: false }, location: { href: 'http://localhost/' }, Voice: undefined, extractJSON, clamp, Composer, Export: E.Export, sleep: () => Promise.resolve(), window: { AudioContext: class { async decodeAudioData(b) { return { duration: b.byteLength / 8000 }; } close() { return Promise.resolve(); } } } }, '({ Video, Prep, AI, Music, IDB, diagnoseFail, badUrl, packVideo })');
  Object.assign(D.IDB, { set: async (k, v) => { mem.set(k, v); }, get: async (k) => mem.get(k), del: async (k) => { mem.delete(k); } });
  const DEV = /\bJSON\b|\bAPI\b|\bhash\b|\bworker\b|\bLUFS\b|\bfetch\b/i, plain = (s) => String(s || '').replace(/[`*#]/g, '');
  // 各家的报错长得不一样：状态码 + 返回的内容 → 归成哪一类、怎么说、怎么办
  const cases = [
    [401, { error: { message: 'Incorrect API key provided: sk-abc', type: 'invalid_request_error', code: 'invalid_api_key' } }, 'key', /Key 不对.*sk-abc/],
    [200, { code: 'InvalidApiKey', message: 'Invalid API-key provided.' }, 'key', /Key 不对/], [401, 'Invalid token', 'key', /Key 不对/],
    [402, { error: { message: 'Insufficient Balance' } }, 'balance', /余额/], [402, { message: '余额不足' }, 'balance', /余额/],
    [429, { error: { message: 'You exceeded your current quota, please check your plan and billing details.', code: 'insufficient_quota' } }, 'balance', /余额/], // OpenAI 的额度用完：状态码像限流，原话说的是额度
    [429, { code: 'Throttling.RateQuota', message: 'Requests rate limit exceeded' }, 'busy', /频繁/], [429, { message: '请求过于频繁' }, 'busy', /频繁/], [529, '', 'busy', /频繁/],
    [404, { error: { message: 'The model `gpt-9` does not exist or you do not have access to it.', code: 'model_not_found' } }, 'model', /「gpt-9」/],
    [400, { code: 'InvalidParameter', message: 'The model `gpt-9` does not exist or you do not have access to it.' }, 'model', /「gpt-9」/], [404, { message: '模型不存在或未开通' }, 'model', /模型/],
    [404, '<!doctype html><html>404 page not found</html>', 'url', /接口地址/], [405, '', 'url', /接口地址/],
    [403, { error: { message: 'Country, region, or territory not supported', code: 'unsupported_country_region_territory' } }, 'region', /地区/], [403, { message: 'Permission denied' }, 'permission', /权限/],
    [400, { error: { message: "Unsupported parameter: 'temperature' is not supported with this model." } }, 'format', /参数/], [400, {}, 'format', /参数/], [413, '', 'format', /参数/],
    [503, { error: { message: 'The engine is currently overloaded' } }, 'busy', /繁忙|频繁/], [500, '', 'server', /服务商那边出了问题/], [502, '<html>Bad Gateway</html>', 'server', /服务商那边出了问题/], [404, '<!doctype html><html>404</html>', 'url', /接口地址/],
    [418, 'something odd happened', 'unknown', /something odd happened.*418|418.*something odd happened/],
  ];
  const wrong = cases.filter(([status, body, kind, re]) => { const g = D.diagnoseFail({ status, body, model: 'gpt-9' }); return !(g.kind === kind && re.test(g.text) && g.hint && !DEV.test(g.text.replace(/（[^）]*）/g, '') + g.hint)); }); // 括号里是服务商的原话（可能带着 API key 这样的字眼），只管我们自己说的那一句
  one('8a 服务商的报错翻成一句人话，并归到类：Key 不对、余额不够、限流、模型不存在、地址不对、地区、权限、参数、服务商出问题（各家常见写法 24 种）', wrong.length === 0, wrong.map(([s, b, k]) => [s, JSON.stringify(b).slice(0, 50), k, D.diagnoseFail({ status: s, body: b, model: 'gpt-9' })]));
  const net1 = D.diagnoseFail({ error: new TypeError('Failed to fetch'), base: 'https://api.x.com' }), net2 = D.diagnoseFail({ error: new TypeError('Failed to fetch'), base: 'api.x.com' }), net3 = D.diagnoseFail({ error: new TypeError('Failed to fetch') });
  one('8a2 连回应都没拿到：地址不像话就说地址写得不对；像是地址就说连不上，并把断网、跨域的可能性都说上', net1.kind === 'url' && /连不上这个接口地址/.test(net1.text) && /跨域/.test(net1.hint) && net2.kind === 'url' && /接口地址写得不对.*http/.test(net2.text) && net3.kind === 'url' && /连不上/.test(net3.text) && /网络不通/.test(net1.text) && !DEV.test(net1.text + net1.hint + net2.text), [net1, net2, net3]);
  one('8b 接口地址像不像话：空的、没带 http:// 、带空格或中文的都说清楚；没问题的不打扰', D.badUrl('') === '还没填接口地址' && /http/.test(D.badUrl('api.x.com')) && /空格或者中文/.test(D.badUrl('https://a.com /v1')) && /空格或者中文/.test(D.badUrl('https://a.com/接口')) && D.badUrl('https://a.com/v1') === '');
  const calls = [];
  let reply = async () => res(500, {});
  const res = (status, body, raw) => ({ ok: status < 400, status, text: async () => (raw != null ? raw : JSON.stringify(body)), json: async () => body, headers: { get: () => null }, blob: async () => new Blob([new Uint8Array(300)], { type: 'audio/mpeg' }) });
  const chatOf = (content) => res(200, { choices: [{ message: { content } }] });
  globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), init }); return reply(String(url), init); };
  const LLM = { provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1/', model: 'deepseek-chat', apiKey: ' sk-123 ' }, VID = { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com', model: 'wan2.7-t2v', apiKey: 'k' };
  try {
    // 文本模型的 Key 体检：最小的请求（一句话，不带任何采样设置）
    D.AI.cfg = Object.assign({}, LLM); D.AI.ready = () => true;
    reply = async () => chatOf('好');
    const ok0 = await D.AI.check(), body = calls.length ? JSON.parse(calls[calls.length - 1].init.body) : {};
    one('8c 文本模型体检：只发一句话、不带任何采样设置（服务商挑参数也挑不出毛病），地址就是 接口地址/chat/completions', calls.length === 1 && calls[0].url === 'https://api.deepseek.com/v1/chat/completions' && Object.keys(body).join() === 'model,messages' && body.model === 'deepseek-chat' && Object.keys(body.messages[0]).join() === 'role,content' && body.messages[0].role === 'user' && body.messages[0].content === '你好，请只回复一个字：好' && calls[0].init.headers.Authorization === 'Bearer sk-123' && Object.keys(calls[0].init.headers).join() === 'Content-Type,Authorization' && ok0.ok === true && ok0.kind === 'ok' && /deepseek-chat/.test(ok0.text) && /ms/.test(ok0.text) && ok0.hint === '', [calls[0] && calls[0].url, body, ok0]);
    reply = async (url) => (/\/models$/.test(url) ? res(200, { data: [{ id: 'deepseek-chat' }, { id: 'deepseek-reasoner' }, { id: 'x' }] }) : res(404, { error: { message: 'The model `deepseek-chat` does not exist or you do not have access to it.', code: 'model_not_found' } })); // 服务商的原话里带着模型名，照它说的写
    const m1 = await D.AI.check();
    one('8c2 模型不存在：说清是哪个模型，还顺手列出这个 Key 能用的模型', m1.ok === false && m1.kind === 'model' && /「deepseek-chat」/.test(m1.text) && /does not exist/.test(m1.text) && /这个 Key 能用的模型里有：deepseek-chat、deepseek-reasoner、x/.test(m1.hint), m1);
    reply = async () => res(401, { error: { message: 'Incorrect API key provided: sk-abc', code: 'invalid_api_key' } });
    const k1 = await D.AI.check();
    one('8c3 Key 不对：说的是 Key，怎么办是去控制台重新复制', k1.ok === false && k1.kind === 'key' && /Key 不对/.test(k1.text) && /控制台/.test(k1.hint) && k1.status === 401, k1);
    reply = async () => { throw new TypeError('Failed to fetch'); };
    const u1 = await D.AI.check();
    one('8c4 连不上：归到接口地址，说清几种可能', u1.ok === false && u1.kind === 'url' && /连不上这个接口地址/.test(u1.text) && /跨域/.test(u1.hint), u1);
    calls.length = 0;
    D.AI.cfg = Object.assign({}, LLM, { apiKey: '' });
    const f1 = await D.AI.check();
    D.AI.cfg = Object.assign({}, LLM, { baseUrl: 'api.deepseek.com' });
    const f2 = await D.AI.check();
    D.AI.cfg = Object.assign({}, LLM, { model: '' });
    const f3 = await D.AI.check();
    one('8c5 表单没填全：直接说还缺什么，一个请求都不发', f1.ok === false && f1.text === '还没填 Key' && f2.text === '接口地址要以 http:// 或 https:// 开头' && f3.text === '还没填模型名' && calls.length === 0, [f1, f2, f3]);
    // 备选的开场：模型写得好就用模型的；写得少拿这一集自己的四句话补；写不出来全用本地的
    D.AI.cfg = Object.assign({}, LLM);
    const ep = { title_zh: '注意力就是一切', evidence: '不用循环也能翻译', motivation: '循环网络太慢了，序列算不完', method: '只用注意力，不用循环', result: '准确率从 18.5% 涨到 38.6%', conclusion: '一句话记住它：注意力就是一切', tags: ['注意力'], scenes: [{ t: 'hook', n: '你敢信吗，训练这样一个模型的电费，比一栋楼一年用的还多。', v: { lines: ['电费', '比楼还高'] } }] };
    const paper = { title: 'Attention Is All You Need', abstract: 'We train a model for 3.5 days on 8 GPUs. Accuracy rises from 18.5% to 38.6%.' };
    reply = async () => chatOf('```json\n{"hooks":[{"n":"**你敢信吗**，这个模型训练一次的电费，比一栋写字楼一整年用的还多，而且还在往上涨。","lines":["电费**比楼还高**","还在涨","这句大字也太长了吧肯定超过十四个字了"]},{"n":"如果不用循环网络，翻译一句话就不用一个词一个词地等，全都能同时算出来。","lines":["不用等","同时算"]},{"n":"先说结论：这套办法把准确率从 18.5% 提到了 38.6%，钱还花得更少。","lines":["先说结论","38.6%"]}]}');
    const h1 = await D.AI.hooks(paper, ep);
    one('8d 备选的开场（模型写的）：三个，去掉强调的星号，解说不超过 90 个字，大字最多 3 句、每句不超过 14 个字', h1.by === 'model' && h1.list.length === 3 && h1.list[0].n.startsWith('你敢信吗，') && !h1.list.some((h) => /[*#`]/.test(h.n + h.lines.join())) && h1.list.every((h) => h.n.length >= 12 && h.n.length <= 90 && h.lines.length >= 1 && h.lines.length <= 3 && h.lines.every((l) => E.Export.wide(l) <= 14)), h1);
    reply = async () => chatOf('{"hooks":[{"n":"只用注意力的办法，八块卡训了 3.5 天就够了，你敢信吗。","lines":["八块卡"]}]}');
    const h2 = await D.AI.hooks(paper, ep);
    one('8d2 模型只写出一句：拿这一集自己的四句话补到三个（问题、结果、结论各一个），不带进新的数字；和现在这版重复的不要', h2.by === 'mix' && h2.list.length === 3 && h2.list[1].n === '注意力就是一切要解决的问题：' + ep.motivation && h2.list[2].n === '先说结论：' + ep.result && !h2.list.some((h) => h.n === plain(ep.scenes[0].n)) && !/18\.5|38\.6/.test(h2.list[1].n + h2.list[0].lines.join()), h2);
    reply = async () => chatOf('模型今天不想写 JSON');
    const h3 = await D.AI.hooks(paper, ep);
    one('8d3 模型写不出来：三个全拿这一集自己的四句话拼，照常有得挑', h3.by === 'local' && h3.list.length === 3 && h3.list[2].n === '记住这一句：' + ep.conclusion, h3);
    // 让模型写文案
    reply = async () => chatOf('{"titles":["甲","乙","丙"],"desc":"简介","tags":["#自写","论文"]}');
    const c1 = await D.AI.copy(paper, ep);
    one('8e 让模型写发布文案：三个标题、简介、标签（去掉 #）', c1.by === 'model' && c1.titles.join() === '甲,乙,丙' && c1.desc === '简介' && c1.tags[0] === '自写', c1);
    reply = async () => chatOf('{"title_zh":"x","scenes":[]}');
    let ce = null;
    try { await D.AI.copy(paper, ep); } catch (e) { ce = e; }
    one('8e2 模型答非所问：老实说没写出能用的文案（调用方退回本地写的那份）', !!ce && /文案/.test(ce.message), ce && ce.message);
    reply = async () => chatOf('{"titles":["只有一个"],"desc":"自己写的简介"}');
    const c2 = await D.AI.copy(paper, ep);
    one('8e3 标题不够三个：拿本地写的补齐，简介用模型写的', c2.titles.length === 3 && c2.titles[0] === '只有一个' && c2.desc === '自己写的简介' && new Set(c2.titles).size === 3, c2);
    // 挑声音：按配音从哪儿来给候选；选了哪个，配音请求里就带哪个
    D.AI.cfg = Object.assign({}, LLM, { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' });
    const v1 = D.Video.voices().map((v) => v.id).join();
    D.AI.cfg = Object.assign({}, LLM, { provider: 'siliconflow', baseUrl: 'https://api.siliconflow.cn/v1', model: 'd' });
    const v2 = D.Video.voices().map((v) => v.id).join();
    D.AI.cfg = Object.assign({}, LLM, { baseUrl: 'https://api.openai.com/v1' });
    const v3 = D.Video.voices().map((v) => v.id).join();
    D.AI.cfg = Object.assign({}, LLM);
    const v0 = D.Video.voices();
    one('8f 能挑的声音：百炼四个、硅基流动五个（名字前面带模型）、OpenAI 官方五个；配不了音的服务商不给挑', v1 === 'Cherry,Serena,Ethan,Chelsie' && v2.split(',').length === 5 && v2.split(',').every((id) => /^FunAudioLLM\/CosyVoice2-0\.5B:(anna|bella|claire|alex|benjamin)$/.test(id)) && v3 === 'nova,shimmer,alloy,echo,onyx' && v0.length === 0, [v1, v2, v3]);
    D.AI.cfg = Object.assign({}, LLM, { provider: 'siliconflow', baseUrl: 'https://api.siliconflow.cn/v1', model: 'd' });
    reply = async () => res(200, {});
    await D.Video.narration('你好', undefined, 'FunAudioLLM/CosyVoice2-0.5B:bella');
    const b1 = JSON.parse(calls[calls.length - 1].init.body);
    await D.Video.narration('你好');
    const b2 = JSON.parse(calls[calls.length - 1].init.body);
    one('8f2 挑了哪个声音，配音请求里就带哪个；没挑就用默认的那个', b1.voice === 'FunAudioLLM/CosyVoice2-0.5B:bella' && b2.voice === 'FunAudioLLM/CosyVoice2-0.5B:anna' && b1.input === '你好' && b1.stream === false, [b1, b2]);
    D.AI.cfg = Object.assign({}, LLM, { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' });
    reply = async () => res(200, {}, 'data: {"output":{"audio":{"data":"aGVsbG8="}}}\n\n');
    const nb = await D.Video.narration('你好', undefined, 'Ethan');
    const b3 = JSON.parse(calls[calls.length - 1].init.body);
    one('8f3 百炼的声音：同一个 Key 就能配音，请求里带声音名；回的是一串声音数据', nb.size === 5 && b3.input.voice === 'Ethan' && b3.input.text === '你好', [nb.size, b3]);
    // 视频模型的 Key 体检：都不花钱
    D.Video.cfg = Object.assign({}, VID, { baseUrl: 'https://dashscope.aliyuncs.com/' });
    reply = async (url) => (/\/api\/v1\/tasks\//.test(url) ? res(404, { code: 'InvalidParameter', message: 'Task not found', request_id: 'r1' }) : res(500, {})); // 百炼对不存在的任务号：老实回「找不到这个任务」
    const w1 = await D.Video.check();
    D.Video.cfg = Object.assign({}, VID, { model: 'foo', baseUrl: 'https://dashscope.aliyuncs.com' });
    const w2 = await D.Video.check();
    one('8g 百炼的 Key：拿一个不存在的任务号去问（不花钱），它回「找不到这个任务」说明地址和 Key 都通了；模型名不像万相的就提醒一句', w1.ok === true && /连接成功/.test(w1.text) && /wan2\.7-t2v/.test(w1.text) && !/提醒/.test(w1.text) && w2.ok === true && /提醒.*wan/.test(w2.text) && /「foo」/.test(w2.text) && !DEV.test(w1.text + w2.text), [w1, w2]);
    reply = async () => res(401, { error: { message: 'Invalid API key' } });
    const w3 = await D.Video.check();
    reply = async () => res(404, {}, '<!doctype html><html>404</html>'); // 这个地址下压根没有这个接口：回的是一张网页
    const w4 = await D.Video.check();
    one('8g2 Key 不对 → Key；没有 /api/v1/tasks 这个接口 → 接口地址填得不对，并把百炼的地址给人', w3.ok === false && w3.kind === 'key' && w4.ok === false && w4.kind === 'url' && /dashscope\.aliyuncs\.com/.test(w4.hint) && /接口地址/.test(w4.text), [w3, w4]);
    D.Video.cfg = Object.assign({}, VID, { provider: 'siliconflow', baseUrl: 'https://api.siliconflow.cn', model: 'MiniMaxAI/MiniMax-H3' });
    reply = async () => res(200, { data: { balance: 0 } });
    const w5 = await D.Video.check();
    reply = async () => res(200, { data: { balance: 0.5 } });
    const w6 = await D.Video.check();
    reply = async () => res(401, { message: 'Invalid token' });
    const w7 = await D.Video.check();
    one('8g3 硅基流动的 Key：查一下账户（不花钱）。余额是 0 → 余额不够；不到 1 元 → 提醒可能不够出一集；Key 不对 → Key', w5.ok === false && w5.kind === 'balance' && w6.ok === true && /余额 0\.50/.test(w6.text) && /提醒/.test(w6.text) && w7.ok === false && w7.kind === 'key', [w5, w6, w7]);
    D.Video.cfg = Object.assign({}, VID, { provider: 'agent', baseUrl: 'https://vid.example', model: 'm9' });
    reply = async () => res(200, { data: [{ id: 'm1' }, { id: 'm2' }] });
    const w8 = await D.Video.check();
    D.Video.cfg = Object.assign({}, VID, { provider: 'agent', baseUrl: 'https://vid.example', model: 'm1' });
    const w9 = await D.Video.check();
    reply = async () => res(404, {});
    const w10 = await D.Video.check();
    one('8g4 站点视频服务 / 自定义接口：列得出模型就核一下模型名（列出来的里面没有 → 提醒）；没有 /v1/models 也算通；没有 Key 也通不了', w8.ok === true && /提醒/.test(w8.text) && /「m9」/.test(w8.text) && w9.ok === true && !/提醒/.test(w9.text) && /m1、m2/.test(w9.text) && w10.ok === true && /\/v1\/models/.test(w10.text), [w8, w9, w10]);
    reply = async () => res(401, { message: 'Invalid token' });
    const w11 = await D.Video.check();
    D.Video.cfg = Object.assign({}, VID, { apiKey: '' });
    const w12 = await D.Video.check();
    D.Video.cfg = Object.assign({}, VID, { provider: 'agent', baseUrl: '' }); // 自定义接口却不填地址
    const w13 = await D.Video.check();
    one('8g5 Key 不对 → Key；表单没填全直接说，不发请求', w11.ok === false && w11.kind === 'key' && w12.text === '还没填 Key' && w13.text === '还没填接口地址', [w11, w12, w13]);
    // 歌曲模型的 Key 体检
    D.Music.cfg = { provider: 'mureka', baseUrl: 'https://api.mureka.cn', model: '', apiKey: 'k' };
    reply = async () => res(200, { balance: 0 });
    const s1 = await D.Music.check();
    reply = async () => res(200, { balance: 12.5 });
    const s2 = await D.Music.check();
    reply = async () => res(401, { error: { message: 'Invalid API key' } });
    const s3 = await D.Music.check();
    D.Music.cfg = { provider: 'custom', baseUrl: 'https://song.example', model: '', apiKey: 'k' };
    calls.length = 0;
    const s4 = await D.Music.check();
    one('8h 歌曲模型的 Key：Mureka 查账户（不花钱），余额 0 → 余额不够；自定义接口没有可查的，老实说到第一次生成时才用得上', s1.ok === false && s1.kind === 'balance' && s2.ok === true && /12\.5/.test(s2.text) && s3.ok === false && s3.kind === 'key' && s4.ok === true && /第一次生成/.test(s4.text) && calls.length === 0, [s1, s2, s3, s4]);
  } finally { globalThis.fetch = realFetch; }
  // 料改挂到新的时间戳下：换了开场白、画面风格之后，还有些料能接着用
  mem.set('prep:rs', { stamp: 'S1', at: 1, jobs: [{ prompt: 'p0', want: 3, id: 'T0', state: 'done', url: 'u0' }, { prompt: 'p1', want: 4, id: 'T1', state: 'done', url: 'u1' }] });
  const r1 = await D.Prep.restamp('rs', 'S2', (m) => { m.jobs[0] = { prompt: '', want: 0, id: '', state: 'wait', url: '' }; });
  const rec = mem.get('prep:rs');
  mem.set('prep:bad', { stamp: 'S1', at: 1 });
  const r2 = await D.Prep.restamp('nope', 'S2'), r3 = await D.Prep.restamp('bad', 'S2');
  one('8i 料改挂到新的时间戳下：任务单跟着改（开场那一镜重写，别的照用）；料已经不在了、任务单坏了：说改不了', r1 === true && rec.stamp === 'S2' && rec.jobs[0].id === '' && rec.jobs[1].id === 'T1' && r2 === false && r3 === false, [r1, rec, r2, r3]);
  const kept = await D.Prep.load('rs', 'S2'), gone = await D.Prep.load('rs', 'S9');
  one('8i2 改挂之后按新的时间戳读得到；按别的时间戳读，旧的清掉、重新开始', !!kept && kept.jobs.length === 2 && !!gone && gone.jobs.length === 0 && !mem.has('prep:rs'), [kept && kept.jobs.length, gone && gone.jobs.length]);
  const pv = D.packVideo({ local: true, key: 'video:w', url: 'blob:http://x/1', seconds: 61.2, mime: 'video/mp4', model: 'm', provider: 'dashscope', poster: 'data:image/jpeg;base64,xx', at: 5, timeline: { v: 1, total: 61.2, shots: [{ t: 'hook', n: '第一镜', dur: 2.5, say: 1.1, voice: 1 }, { t: 'outro', n: '', dur: 2.5, say: 0, voice: 0 }] }, ratio: '1:1', rec: '["1:1","soft",true,true]' });
  const pv0 = D.packVideo({ local: true, key: 'k', url: 'blob:x', mime: 'video/webm' });
  one('8j 成片存盘的样子：不留临时地址；带上每一镜的起止（只留要用的字段）、画面比例、录制的设置；老成片没有这些也不编', !('url' in pv) && pv.timeline.shots.length === 2 && Object.keys(pv.timeline.shots[0]).join() === 't,n,dur,say,voice' && pv.ratio === '1:1' && pv.rec === '["1:1","soft",true,true]' && JSON.stringify(pv0.timeline) === 'null' && pv0.ratio === '9:16' && pv0.rec === '' && D.packVideo(null) === null && D.packVideo(undefined) === null, [pv, pv0]);
}

console.log(`\n合成自测${bad ? `有 ${bad} 项没通过` : '全部通过'}。`);
process.exitCode = bad ? 1 : 0;
