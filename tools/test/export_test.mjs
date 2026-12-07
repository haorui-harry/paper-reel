#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 出片之后、出片之前的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 * 创作舱这一轮新加的、不用浏览器就能验的逻辑：
 *   1. 字幕文件：时间轴用每一镜的真实时长，每条最多两行，时间从小到大、不重叠、没有空条目；SRT、VTT 的样子
 *   2. 成片的时间表、每一镜多长
 *   3. 封面取哪一镜、第几秒
 *   4. 发布文案（本地写的那份）、能当文件名的样子
 *   5. 发布包：自己打的 zip（只存不压）——拿 python3 的 zipfile 或者 unzip 再读一遍核对
 *   6. 出片前的质量关（时长、字幕、配音、数字出处）和数字核对（和 tools/lib/numcheck.py 对着比）
 *   7. 成片里的配乐：什么时候压低、压多少；音量统一；浏览器能录哪种格式；画面比例
 *   8. 创作舱的界面（js/studio.js）：页面用假的顶替，把几条路从头走到尾——
 *      样片关（样片那一镜全量生成时不重复花钱）、质量关、只重录不花钱、发布包、文案、封面、Key 体检的提示
 * 要真录一遍、真在页面上点一遍的，是在浏览器里人工验的（见 tools/SCHEMA.md 第 7 节）。
 *
 *       node tools/test/export_test.mjs
 * ============================================================ */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0, skip = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 400)}`); if (!ok) bad++; };
const skipOne = (name, why) => { console.log(`- ${name}（没验：${why}）`); skip++; };
const load = (file, args, ret) => new Function(...Object.keys(args), readFileSync(join(ROOT, file), 'utf8') + `\nreturn ${ret};`)(...Object.values(args));
const Composer = load('js/compose.js', {}, 'Composer');
const { Export, Num } = new Function(readFileSync(join(ROOT, 'js/export.js'), 'utf8') + '\nreturn ({ Export, Num });')();
/** 界面上不该出现的开发者词 */
const DEV = /\bJSON\b|\bAPI\b|\bhash\b|\bworker\b|\bLUFS\b|\bfetch\b|\bmime\b/i;

/* ---------- 1. 字幕文件 ---------- */
{
  const mk = (t, n, say) => ({ sc: { t, n }, audio: say ? { duration: say } : null, dur: Composer.shotDur(say || 0, n) });
  const shots = [
    mk('hook', '你敢信吗，训练一个大模型的电费，比一栋楼一年用的还多。', 4.2),
    mk('counter', '他们把成本压到了原来的三分之一，只花了 334.8 美元。', 3.1),
    mk('bullets', '先看数据：一百万条样本，每条都过了三道检查，删掉了将近一半；再看训练，八张卡跑了三天半，中间没有停过一次；最后看评测，分数和原模型只差 0.8 个百分点。', 9.9),
    mk('quad', '一句话总结：省钱不是靠省料，是靠每一步都想清楚。这句话很长很长很长很长很长，可是里面没有一个标点所以只能硬着头皮往下排看它会不会超出一行的宽度', 8),
    mk('outro', '', 0),
  ];
  const tl = Composer.timeline(shots), rows = Composer.rows(tl), cues = Export.cueRows(rows);
  one('1a 时间表：成片总长 = 片头 + 每一镜（配音真实长度 + 停顿，最短 2.5 秒）+ 片尾', Math.abs(tl.total - (Composer.PRE + [4.8, 3.7, 10.5, 8.6, 2.5].reduce((a, b) => a + b, 0) + Composer.TAIL)) < 1e-9 && tl.shots.length === 5, tl);
  one('1b 有配音的按配音算，没配音的（片尾）按最短时长算、不算有声音', tl.shots[3].dur === 8.6 && tl.shots[4].dur === 2.5 && tl.shots[4].voice === 0 && tl.shots[3].voice === 1, tl.shots.map((s) => [s.dur, s.voice]));
  one('1c 每一镜的起止首尾相接；开口在开始后 0.2 秒，说完不超过这一镜', rows.every((r, i) => i === 0 || Math.abs(r.start - rows[i - 1].end) < 1e-9) && rows[0].start === Composer.PRE && Math.abs(rows[1].voice[0] - rows[1].start - Composer.LEAD) < 1e-9 && Math.abs(rows[1].voice[1] - rows[1].voice[0] - 3.1) < 1e-9 && rows[4].voice === null, rows.map((r) => [r.start, r.end, r.voice]));
  one('1d 字幕条目：没有空条目，时间从小到大、条与条之间不重叠，都落在这一镜的解说时间里', cues.length > 6 && cues.every((c, k) => c.lines.join('').trim() && c.end > c.start && (k === 0 || c.start >= cues[k - 1].end) && rows[c.i].voice && c.start >= rows[c.i].voice[0] - 1e-9 && c.end <= rows[c.i].voice[1] + 1e-9) && !cues.some((c) => c.i === 4), cues.map((c) => [c.i, c.start, c.end, c.lines.join('|')]));
  one('1e 每条最多两行，每行不超过 18 个汉字', cues.every((c) => c.lines.length >= 1 && c.lines.length <= Export.LINES && c.lines.every((l) => Export.wide(l) <= Export.W)), cues.map((c) => c.lines));
  one('1f 长句按标点切成好几条；一行里不从头是标点', cues.filter((c) => c.i === 2).length >= 3 && cues.every((c) => c.lines.every((l) => !/^[，。！？；：、,.!?;:”’」』）)]/.test(l))), cues.filter((c) => c.i === 2).map((c) => c.lines));
  for (const t of ['研究人员把这件事做到了 99.9% 的准确率而且只花了不到三周的时间就训完了整个模型', '它的办法把这个关键指标一路做到了 99.9% 而且只花了不到三周的时间就训完了整个模型', '把 28.4 分和 41.0 分两个结果放在一起看差别其实很小但是训练成本下降了很多倍']) {
    const ls = Export.lines(t);
    one('1f2 一行里不切在数字中间、尽量不从数字开头（' + t.slice(0, 12) + '…），行尾不留空格', ls.length >= 2 && ls.join('').replace(/\s+/g, '') === t.replace(/\s+/g, '') && ls.every((l, k) => Export.wide(l) <= Export.W && !/\s$/.test(l) && !(k && /^[0-9０-９]/.test(l) && /[0-9０-９]$/.test(ls[k - 1]))), ls);
  }
  one('1g 小数、千分位不被切开', Export.lines('成本只要 1,234.5 美元，别split').join('').includes('1,234.5') && Export.clauses('成本 334.8 美元，数据 1,000 条。')[0] === '成本 334.8 美元，', Export.clauses('成本 334.8 美元，数据 1,000 条。'));
  one('1h 一条占多久，按它念出来有几个字分：同一镜里两条的时间加起来正好是这一镜的解说时间', (() => { const mine = cues.filter((c) => c.i === 2), span = rows[2].voice[1] - rows[2].voice[0]; return Math.abs(mine[mine.length - 1].end - mine[0].start - span) < 1e-6 && mine.every((c, k) => !k || c.end > c.start); })(), cues.filter((c) => c.i === 2));
  const srt = Export.srt(cues), vtt = Export.vtt(cues);
  one('1i SRT：开头带 UTF-8 记号；序号从 1 连着排；时间是 时:分:秒,毫秒；条目之间空一行', srt.charCodeAt(0) === 0xfeff && /^1\r?\n00:00:00,700 --> 00:00:0/.test(srt.slice(1)) && srt.includes('\n\n2\n') && new RegExp('\n' + cues.length + '\n').test(srt) && !new RegExp('\n' + (cues.length + 1) + '\n').test(srt), srt.slice(0, 120));
  one('1j VTT：第一行是 WEBVTT，时间用点隔毫秒，没有序号', vtt.startsWith('WEBVTT\n\n00:00:00.700 --> ') && !/\n\d+\n\d\d:\d\d:/.test(vtt), vtt.slice(0, 80));
  one('1k 只念标点的、没有解说时间的镜不出条目；空的时间表不出东西', Export.cueRows([{ i: 0, t: 'x', text: '……', voice: [1, 2] }, { i: 1, t: 'x', text: '有字', voice: null }, { i: 2, t: 'x', text: '有字', voice: [3, 3] }]).length === 0 && Export.cueRows([]).length === 0 && Export.cueRows(null).length === 0);
  const est = Composer.estimate({ scenes: shots.map((s) => s.sc) }, 75), er = Composer.rows(est);
  one('1l 成片没留时间表（老作品）：按字数估一份，知道成片多长就整体拉到一样长', est.est === 1 && Math.abs(est.total - 75) < 1e-9 && Math.abs(er[er.length - 1].end + Composer.TAIL - 75) < 1e-9, est);
}

/* ---------- 2. 每一镜多长 ---------- */
one('2a 一镜多长：有声音按声音加停顿；没声音按每秒 4.4 个字；最短 2.5 秒', Composer.shotDur(3.4, '') === 4 && Math.abs(Composer.shotDur(0, '一二三四五六七八九十') - (10 / 4.4 + Composer.GAP)) < 1e-9 && Composer.shotDur(0.1, '') === 2.5 && Composer.shotDur(0, '') === 2.5);

/* ---------- 3. 封面 ---------- */
{
  const ep = { scenes: [{ t: 'hook', n: 'a' }, { t: 'counter', n: 'b' }, { t: 'takeaway', n: 'c' }, { t: 'outro', n: '' }] }, flat = { scenes: [{ t: 'hook', n: 'a' }, { t: 'bullets', n: 'b' }] };
  one('3a 封面取哪一镜：人挑过的优先；没挑过取「划重点」那一镜；再没有就第一镜；挑出界的不算', Export.coverShot(ep) === 2 && Export.coverShot(ep, 1) === 1 && Export.coverShot(flat) === 0 && Export.coverShot(ep, 9) === 2 && Export.coverShot(ep, -1) === 2 && Export.coverShot(null) === 0, [Export.coverShot(ep), Export.coverShot(flat)]);
  const rows = Composer.rows(Composer.timeline([{ sc: { t: 'counter', n: 'x' }, audio: { duration: 2 }, dur: 2.6 }, { sc: { t: 'hook', n: 'y' }, audio: { duration: 0.2 }, dur: 2.5 }]));
  one('3b 第几秒：大数字等它滚完（1.5 秒），别的等淡入（0.9 秒）；都不越过这一镜', Export.coverAt(rows, 0) === Composer.PRE + 1.5 && Export.coverAt(rows, 1) === rows[1].start + .9 && Export.coverAt([{ start: 10, dur: .7, t: 'counter' }], 0) === 10.5 && Export.coverAt([], 0) === .9, [Export.coverAt(rows, 0), Export.coverAt(rows, 1)]);
  one('3c 样片做哪一镜：有大数字的那镜优先，其次对比、金句；没有解说的镜不算；都没有就第一镜', Export.sampleShot(ep) === 1 && Export.sampleShot({ scenes: [{ t: 'outro', n: '' }, { t: 'hook', n: 'x' }, { t: 'takeaway', n: 'y' }] }) === 2 && Export.sampleShot({ scenes: [{ t: 'hook', n: '' }, { t: 'outro', n: '' }] }) === -1 && Export.sampleShot(flat) === 1);
}

/* ---------- 4. 发布文案、文件名 ---------- */
{
  const paper = { title: 'Attention Is All You Need', arxiv: '1706.03762', venue: 'NeurIPS', year: 2017 }, ep = { title_zh: '注意力就是一切', evidence: '不用循环也能翻译', motivation: '循环网络太慢', method: '只用注意力', result: '快了 5 倍', conclusion: '一句话记住它', tags: ['#注意力', '语言模型'], scenes: [{ t: 'hook', n: '你敢信吗', v: { lines: ['**注意力**', '就是一切'] } }] };
  const c = Export.copyLocal(ep, paper);
  one('4a 本地文案：三个不一样的备选标题（各不超过 30 个字）、一段简介（带着四格内容和论文出处）、一组标签', c.titles.length === 3 && new Set(c.titles).size === 3 && c.titles.every((t) => t && Export.wide(t) <= 30) && c.by === 'local' && ['要解决什么', '怎么做', '结果', '一句话', '论文：', 'arxiv.org/abs/1706.03762'].every((k) => c.desc.includes(k)) && c.tags.includes('注意力') && c.tags.includes('大模型') && c.tags.length <= 8, c);
  one('4b 标签：去掉 #、去掉空格、去重、不带怪字符、最多 8 个；标题里没有强调用的星号', !c.tags.some((t) => /^#|\s/.test(t)) && new Set(c.tags).size === c.tags.length && !c.titles.join('').includes('*') && Export.fixTags(['#a', 'a', 'b c', 'x#y', '!?', '中文 标签']).join('|') === 'a|bc|中文标签', [c.tags, Export.fixTags(['#a', 'a', 'b c', 'x#y', '!?', '中文 标签'])]);
  const c2 = Export.copyLocal({ title_zh: '只有标题' }, {});
  one('4c 什么都没有的：照样凑得出三个不一样的标题，不报错', c2.titles.length === 3 && new Set(c2.titles).size === 3 && c2.desc.length > 10, c2);
  const fix = Export.copyFix({ titles: ['模型写的标题甲'], tags: ['#自写'] }, ep, paper);
  one('4d 模型写的收拾一下：不够三个标题拿本地的补，标签并上默认的，记着是模型写的', fix.titles.length === 3 && fix.titles[0] === '模型写的标题甲' && fix.by === 'model' && fix.tags[0] === '自写' && fix.tags.includes('论文'), fix);
  const txt = Export.copyText(c, { video: 'x.mp4', size: '720×1280', length: '1:12', sub: 'x.srt', cover: 2 });
  one('4e 排成能直接贴的文本：标题三选一、简介、标签（带 #）、发布包里有什么；没有视频就不写那一行', txt.includes('【标题（三选一）】\n1. ') && txt.includes('#注意力') && txt.includes('视频：x.mp4（720×1280，1:12）') && txt.includes('封面：2（取的是第 2 镜）') && txt.includes('时间跟着解说走') && !Export.copyText(c, { est: true, sub: 'a.srt' }).includes('视频：') && Export.copyText(c, { est: true, sub: 'a.srt' }).includes('时间是按字数估的'), txt);
  one('4f 能当文件名的样子：去掉 \\ / : * ? " < > | 和控制字符，收掉首尾的点和空格，最长 60 个字；空的就是「宇宙狗」', Export.fileSafe('注意力/就是*一切？"<>|::\u0001') === '注意力就是一切？' && Export.fileSafe('  …标题.  ') === '…标题' && Export.fileSafe('字'.repeat(80)).length === 60 && Export.fileSafe('') === '宇宙狗' && Export.fileSafe(null) === '宇宙狗' && Export.fileSafe('///') === '宇宙狗', [Export.fileSafe('注意力/就是*一切？"<>|::\u0001'), Export.fileSafe('  …标题.  ')]);
}

/* ---------- 5. 发布包：zip ---------- */
{
  const enc = new TextEncoder(), files = [{ name: '注意力就是一切.mp4', data: new Uint8Array([0, 0, 0, 0x18, 0xff, 0xd9]) }, { name: '注意力就是一切.srt', data: '\ufeff1\n00:00:00,700 --> 00:00:02,000\n第一行\n' }, { name: '空.txt', data: '' }, { name: '封面.jpg', data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]) }];
  const zip = Export.zip(files), dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const u16 = (o) => dv.getUint16(o, true), u32 = (o) => dv.getUint32(o, true), eocd = zip.length - 22, dirAt = u32(eocd + 16), dirSize = u32(eocd + 12), dec = new TextDecoder(), size = (f) => (f.data instanceof Uint8Array ? f.data : enc.encode(f.data)).length;
  one('5a zip 的样子：每个文件一条本地头（只存不压：压缩办法是 0，前后一样大）+ 一张中央目录 + 一条结尾记录（记着几个文件、目录多大、在哪儿）', u32(0) === 0x04034b50 && u16(8) === 0 && u32(18) === 6 && u32(22) === 6 && u16(6) === 0x0800 && u32(eocd) === 0x06054b50 && u16(eocd + 8) === 4 && u16(eocd + 10) === 4 && u32(eocd + 12) === dirSize && dirAt + dirSize === eocd, [zip.length, dirAt, dirSize]);
  const heads = [], names = [];
  let at = dirAt;
  for (let k = 0; k < 4; k++) { const n = u16(at + 28), ex = u16(at + 30), co = u16(at + 32); names.push(dec.decode(zip.subarray(at + 46, at + 46 + n))); heads.push(u32(at + 42)); at += 46 + n + ex + co; }
  let off = 0;
  const want = files.map((f) => { const o = off; off += 30 + enc.encode(f.name).length + size(f); return o; }), cenAt = want.map((_, k) => dirAt + want.slice(0, k).reduce((a, o, j) => a + 46 + enc.encode(files[j].name).length, 0));
  one('5b 中央目录：四条，每条记着对应的文件在包里的哪个位置；UTF-8 的中文文件名原样在里面', at === eocd && names.join('|') === files.map((f) => f.name).join('|') && heads.join() === want.join() && off === dirAt, [names, heads, want]);
  const back = files.map((f, k) => { const d = f.data instanceof Uint8Array ? f.data : enc.encode(f.data), n = u16(heads[k] + 26), body = zip.subarray(heads[k] + 30 + n, heads[k] + 30 + n + d.length), c = cenAt[k]; return { same: body.length === d.length && body.every((b, i) => b === d[i]), name: dec.decode(zip.subarray(heads[k] + 30, heads[k] + 30 + n)), size: u32(heads[k] + 18), crc: u32(heads[k] + 14), cenSize: u32(c + 20), cenCrc: u32(c + 16), cenPos: u32(c + 42), flags: u16(c + 8) }; });
  one('5c 文件内容一个字节不差地放进去（中文文案是 UTF-8），文件名、大小对得上；压缩前后的 size 是同一个数（只存不压）', back.every((b, k) => b.same && b.name === files[k].name && b.size === size(files[k]) && b.cenSize === b.size && b.cenCrc === b.crc && b.cenPos === heads[k] && b.flags === 0x0800), back);
  one('5d CRC-32 用标准例子核一遍（"123456789" → 0xCBF43926）', Export.crc32(enc.encode('123456789')) === 0xcbf43926, Export.crc32(enc.encode('123456789')).toString(16));
  let big = null;
  const huge = new Uint8Array(4); // 不真去分 4 GB：造一个「说自己有 4 GB 那么长」的字节数组
  Object.defineProperty(huge, 'length', { get: () => 0x100000000 });
  try { Export.zipParts([{ name: 'x', data: new Uint8Array(0) }, { name: 'y', data: huge }]); } catch (e) { big = e; }
  one('5e 超过 4 GB：老实说放不下（tooBig），调用方改成一个个下载', !!big && big.tooBig === true, big && big.message);
  // 交给别的工具再读一遍（python3 的 zipfile，没有就用 unzip；都没有就如实标成没验）
  const dir = mkdtempSync(join(tmpdir(), 'cosmodog-zip-')), path = join(dir, '发布包测试.zip');
  writeFileSync(path, zip);
  const py = spawnSync('python3', ['-I', '-c', 'import json,sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps([z.testzip() is None, [[i.filename,i.file_size] for i in z.infolist()], [z.read(i).hex() for i in z.infolist()]],ensure_ascii=False))', path], { encoding: 'utf8' });
  if (py.status === 0 && py.stdout.trim()) {
    const [okZip, info, hexes] = JSON.parse(py.stdout.trim());
    one('5f 拿 python3 的 zipfile 再读一遍：校验全过，四个文件、名字和大小都对，内容一样', okZip && info.map((x) => x[0]).join('|') === files.map((f) => f.name).join('|') && hexes[0].endsWith('ffd9') && hexes[3] === 'ffd8ffe0010203' && hexes[2] === '', [info, hexes]);
  } else {
    const uz = spawnSync('unzip', ['-t', path], { encoding: 'utf8' });
    if (uz.status === 0) one('5f 拿 unzip -t 再读一遍：没有坏的地方', /No errors detected/.test(uz.stdout), uz.stdout.slice(-200)); else skipOne('5f 拿别的工具把 zip 再读一遍', '这台机器上没有 python3 的 zipfile，也没有 unzip');
  }
  rmSync(dir, { recursive: true, force: true });
}

/* ---------- 6. 出片前的质量关、数字核对 ---------- */
{
  const paper = { title: 'P', abstract: 'We train a model for 3.5 days on 8 GPUs. Accuracy rises from 18.5% to 38.6%.', text: '' };
  const ep = { title_zh: 'T', motivation: '', method: '', result: '', conclusion: '', scenes: [{ t: 'hook', n: '准确率从 18.5% 涨到了 38.6%。' }, { t: 'bullets', n: '他们用 8 块 GPU 训练了 3.5 天，把准确率从 18.5% 提到了 38.6%，这一行很长很长很长很长很长肯定超过十四个字了。' }, { t: 'outro', n: '上滑，继续刷下一篇。' }] };
  const tl = Composer.timeline([{ sc: ep.scenes[0], audio: { duration: 3 } }, { sc: ep.scenes[1], audio: null }, { sc: ep.scenes[2], audio: null }]), rows = Composer.rows(tl);
  const r = Export.check({ ep, paper, tl, rows, seconds: 0, real: false });
  const by = (x, id) => x.items.find((i) => i.id === id);
  one('6a 四项检查都在：时长、字幕、配音、数字出处', r.items.map((i) => i.id).join() === 'duration,subtitle,voice,numbers' && ['时长', '字幕', '配音', '数字出处'].every((n) => r.items.some((i) => i.name === n)), r.items.map((i) => [i.id, i.level]));
  const epGood = { title_zh: 'T', scenes: [{ t: 'hook', n: '一句话总结：省钱靠想清楚。' }] }, good = (sec, p = paper) => Export.check({ ep: epGood, paper: p, tl: null, rows: [], seconds: sec, real: true }); // 一条干干净净的讲解：四项都该过
  one('6b 时长不在 60～100 秒里：只提醒（warn），说明是估的；在范围里就过', by(r, 'duration').level === 'warn' && /估/.test(by(r, 'duration').note || '') && by(good(75), 'duration').level === 'ok' && by(good(130), 'duration').level === 'warn' && by(good(59), 'duration').level === 'warn' && !good(75).need, by(r, 'duration'));
  one('6c 字幕：按字数估，一行超过 14 个字就说太满，指出是第几镜', by(r, 'subtitle').level === 'warn' && by(r, 'subtitle').detail.length === 2 && /^第 1 镜：1 行/.test(by(r, 'subtitle').detail[0]) && /^第 2 镜：2 行/.test(by(r, 'subtitle').detail[1]) && by(good(75), 'subtitle').level === 'ok', by(r, 'subtitle'));
  one('6d 配音：有一镜讲了话却没有声音 → 当心（bad），指出是第几镜；都有声音就过；还没成片没法查（skip）', by(r, 'voice').level === 'bad' && by(r, 'voice').detail.join() === '第 2 镜,第 3 镜' && by(Export.check({ ep: { scenes: [ep.scenes[0]] }, paper, tl: Composer.timeline([{ sc: ep.scenes[0], audio: { duration: 3 } }]), rows: [], seconds: 0, real: false }), 'voice').level === 'ok' && by(Export.check({ ep, paper, tl: null, rows, seconds: 0, real: false }), 'voice').level === 'skip', by(r, 'voice'));
  one('6e 数字出处：讲解里的数字在论文里找得到就过；找不到（编的）就当心，并指出在哪', by(r, 'numbers').level === 'ok' && (() => { const x = Export.check({ ep: Object.assign({}, ep, { scenes: [{ t: 'hook', n: '准确率提高了 99.7%，只花了 12 万美元。' }] }), paper, tl: null, rows: [], seconds: 0, real: false }); return by(x, 'numbers').level === 'bad' && by(x, 'numbers').detail.length >= 1 && /第 1 镜/.test(by(x, 'numbers').detail[0]); })(), by(r, 'numbers'));
  one('6f 手头没有论文原文：没法核对（skip），不算当心', by(Export.check({ ep: epGood, paper: {}, tl: null, rows: [], seconds: 0, real: false }), 'numbers').level === 'skip' && !good(75, {}).need && good(75, {}).items.filter((x) => x.level !== 'ok' && x.level !== 'skip').length === 0);
  one('6g 文案都是大白话，不带开发者词；need = 有当心或者有提醒', !DEV.test(JSON.stringify(r.items.map((i) => [i.name, i.text, i.note]))) && Export.check({ ep: Object.assign({}, ep, { scenes: [{ t: 'hook', n: '准确率提高了 99.7%。' }] }), paper, tl: null, rows: [], seconds: 75, real: true }).need === true && !r.need === false && r.need === true, r.items.map((i) => i.text));
  // 数字核对：和 tools/lib/numcheck.py 是同一套规则，拿一段固定的稿子两边各跑一遍，逐项对比
  const lines = [
    '阿拉伯数字 1,500 / 38.6% / 175B / 70M / 2M / 5× / 256×256 / 1e-3 / 70 万', '汉字数字 三十二 / 一千 / 两百万 / 十八万亿 / 零点八三八 / 六十三点四 / 百分之四十', '分数比例 三分之一 / 一半 / 四成 / 四成多 / 十五倍 / 翻了一番',
    '约数 约 335 / 将近十万 / 不到 50 / 超过三成 / 7000 多个 / 左右', '时间 两天 / 三小时 / 一分钟 / 六年之后 / 3 天半 / 一小时半', '模糊数量词 几十 / 几百 / 数千 / 几遍 / 几帧 / 十几个 / 两三倍',
    '一步一步思考，进一步，一致，唯一，第一，两方面，独一无二，一模一样，一系列，从零开始，一口气', '准确率提高了 28.4%，训练了 3.5 天，用了 8 块 GPU，一共 1000 万条数据。', '比以前快了 2 倍，参数只有 1.1 亿，差不多 十万次迭代，高达 99%，百分之九十九点五',
    '一半以上的人赞成，多数通过，四分之一的人反对，剩下的不到三成', '二零二二年发表，2024 年，GPT-4、LLaMA-7B、Qwen2-72B、Llama 2、Gemini 1.5、RTX 3090', '成本 334.8 美元，约 5 万美元，只要 3 美元，花了两千块，大概 1,000 tokens',
    '九成七的人都同意，七成多觉得可以，至少 3 个，最多 10 个，约 335 个参数，将近十万', '十有八九会成功，万无一失，一五一十地说，三三两两地走了，七上八下', '从 18.5% 涨到 38.6%，也就是十三倍，翻了不止一番，提升了一倍多',
    '十年前，五年之后，两周以后，三秒钟，半小时，九十年代', '这个模型有 175B 参数，在 128 块 TPU 上训了 2.3 天，速度是别人的 5.7 倍，价钱只要三分之一。', '先说结论：它把错误率砍到了 1.8%，比 GPT-4 还低 40%，只花了 334.8 美元。',
  ];
  const text = 'We study how small teams can build complete systems without large budgets. Hack rate rises from 18.5% to 38.6% on one benchmark and by more than 13 times on another (1% to 15%). The whole pipeline costs $334.8 in total. Training took 3.5 days on 8 GPUs with 1000万 examples, roughly a factor of two, and 99,800 H200 hours. The model has 1.1B parameters and 175B tokens, 70M images, 2M clips, 5× faster, 256×256 resolution, 1e-3 learning rate. Half of the data was in Chinese; accuracy doubled and improved by 100%. three orders of magnitude, twice as fast, 60K hours, 50 GPU-hours, one hundred epochs, twenty-two layers, 2-3X speedup, 600-1000% gains, 25% / 1/4 split, ten thousand steps, dozens of ablations, thousands of runs. Published in 2026. The Transformer (2017) used 6 layers and 8 heads; Llama 2 has 70B; GPT-4; RTX 3090; ViT-B/16. Error rate is 1.8% and 40% lower; trained on 128 TPUs for 2.3 days at 5.7x speed; one third of the cost; 2 minutes; 72 h; three hours; 10x cheaper; 50% of the time.';
  const epN = { title_zh: '数字背后是一笔账', evidence: '每个数字都要回论文里找出处', motivation: '小团队也能做大系统', method: '把每一步压到最省', result: '指标从 18.5% 涨到 38.6%', conclusion: '先找浪费再堆资源', year: 2026, lyrics: null, scenes: [] };
  for (let i = 0; i < lines.length; i += 6) epN.scenes.push({ t: 'bullets', n: lines.slice(i, i + 6).join(' '), v: { items: [{ icon: 'a', title: '8 块 GPU', desc: '99.9% 的把握' }] } });
  const g = (v) => (v == null ? null : Number(v.toPrecision(10)));
  const mine = lines.map((t) => Num.mentions(t).map((m) => [m.raw, g(m.value), m.kind, m.mod])), whole = Num.checkEpisode(epN, text, { year: 2026 });
  one('6h 数字核对自己先过一遍：该认出来的都认出来了（千分位、百分号、参数量、汉字数字、分数、约数）', mine[0][0][0] === '1,500' && mine[0].some((m) => m[0] === '38.6%' && m[1] === 38.6) && mine[0].some((m) => m[0] === '175B') && mine[1].some((m) => m[0] === '两百万' && m[1] === 2000000) && mine[1].some((m) => m[0] === '百分之四十' && m[1] === 40) && mine[2].some((m) => m[0] === '三分之一') && mine[7].some((m) => m[0] === '3.5 天' || m[0] === '3.5'), [mine[0], mine[1]]);
  one('6i 整集核对：论文里有出处的算过（或者约等于），编出来的数字报出来；歌词不核', whole.rows.length > 40 && whole.rows.some((x) => x.status === 'unsupported') && whole.rows.some((x) => x.status === 'exact') && whole.rows.every((x) => x.where && x.text), { n: whole.rows.length, bad: whole.rows.filter((x) => x.status === 'unsupported').map((x) => x.where + ' ' + x.text).slice(0, 8), statuses: [...new Set(whole.rows.map((x) => x.status))] });
  const gm = Num.mentions('一半以上的人赞成，过半数通过，剩下的不到三成');
  one('6l 「过半」就是「五成多」：它后面的数字说法，原话照样取得对（不会因为多换了一个字，后面的全错一位）', gm.length === 3 && gm[1].raw === '五成多' && gm[1].value === 50 && gm[2].raw === '三成' && gm[2].value === 30, gm.map((m) => [m.raw, m.value]));
  const py = spawnSync('python3', ['-I', '-c', [
    'import json, sys',
    "sys.path.insert(0, sys.argv[1] + '/tools/lib')",
    'import numcheck',
    'c = json.load(sys.stdin)',
    'out = {"m": {t: [[m.raw, None if m.value is None else float("%.10g" % m.value), m.kind, m.mod] for m in numcheck.mentions(t)] for t in c["lines"]}, "src": None, "ep": None}',
    'src = numcheck.Source(c["text"], [c["year"]])',
    'out["src"] = sorted(n.value for n in src.plain)',
    'errors, warns, rows = numcheck.check_episode_numbers(c["ep"], src)',
    'out["ep"] = [errors, warns, [[r["where"], r["text"], r["status"]] for r in rows]]',
    'json.dump(out, sys.stdout, ensure_ascii=False)',
  ].join('\n'), ROOT], { input: JSON.stringify({ lines, text, year: 2026, ep: epN }), encoding: 'utf8' });
  if (py.status === 0 && py.stdout.trim()) {
    const P = JSON.parse(py.stdout.trim()), J = { m: lines.map((t, i) => mine[i]), ep: [whole.errors, whole.warns, whole.rows.map((x) => [x.where, x.text, x.status])] };
    const diffM = lines.filter((t, i) => JSON.stringify(P.m[t]) !== JSON.stringify(J.m[i]));
    const srcJS = new Num.Source(text, [2026]).plain.map((n) => n.value).sort((a, b) => a - b);
    one('6j 和 Python 版（tools/lib/numcheck.py）逐项对比：18 行解说里的每一个数字说法都一样', diffM.length === 0, diffM.map((t) => [t, P.m[t], J.m[lines.indexOf(t)]]));
    const epDiff = [0, 1, 2].flatMap((k) => { const a = k === 2 ? J.ep[k] : J.ep[k], b = P.ep[k], out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) out.push([k, i, a[i], b[i]]); return out; }); // 哪一行不一样（最多列 8 条）
    one('6k 论文原文里能找的数字两边一样；整集核对的结果（报错、提醒、每一行的归类）也一样', srcJS.length === P.src.length && srcJS.every((v, i) => Math.abs(v - P.src[i]) <= 1e-9 * Math.max(1, Math.abs(v))) && epDiff.length === 0, { src: [srcJS.length, P.src.length], lens: [J.ep.map((x) => x.length), P.ep.map((x) => x.length)], diff: epDiff.slice(0, 8) });
  } else skipOne('6j/6k 和 Python 版数字核对逐项对比', '这台机器上 python3 跑不起来 tools/lib/numcheck.py（' + String(py.error || py.stderr || '').slice(0, 80) + '）');
}

/* ---------- 7. 成片里的配乐、音量统一、能录哪种格式、画面比例 ---------- */
{
  const at = (pts, t) => { let g = pts[0].g; for (const p of pts) { if (p.t <= t + 1e-9) g = p.g; else break; } if (t >= pts[pts.length - 1].t) return pts[pts.length - 1].g; const i = pts.findIndex((p) => p.t > t), a = pts[i - 1], b = pts[i]; return a.g + (b.g - a.g) * (t - a.t) / (b.t - a.t); };
  const duck14 = Math.pow(10, -14 / 20), duck16 = Math.pow(10, -16 / 20);
  const c1 = Composer.duckCurve([{ start: 2.2, end: 5.6 }, { start: 7, end: 9.1 }], 12);
  one('7a 人声说话时配乐压低 14 dB（约到两成），说完回升到原来', c1[0].t === 0 && c1[0].g === 1 && Math.abs(at(c1, 1.9) - 1) < 1e-6 && Math.abs(at(c1, 2.2) - duck14) < 1e-6 && Math.abs(at(c1, 4) - duck14) < 1e-6 && Math.abs(at(c1, 9.8) - 1) < 1e-6, c1);
  one('7b 开口前就先往下压（留 0.12 秒提前量，0.18 秒压到位），说完用 0.45 秒回升', at(c1, 2.2 - .12 - .18) === 1 && at(c1, 2.2 - .12) === duck14 && Math.abs(at(c1, 2.2 - .12 - .09) - (1 + duck14) / 2) < 1e-6 && Math.abs(at(c1, 5.6 + .225) - (1 + duck14) / 2) < 1e-6, c1);
  one('7c 两段人声隔得近（不到 0.25 秒）当一段：不压了又压、来回抖；隔得远就先回升多少算多少', Composer.duckCurve([{ start: 1, end: 2 }, { start: 2.1, end: 3 }], 5).filter((p) => p.t >= 1 && p.t <= 3).every((p) => p.g === duck14) && at(c1, 5.6 + (7 - .12 - .18 - 5.6) * .999) > duck14 && at(c1, 6.9) < 1, Composer.duckCurve([{ start: 1, end: 2 }, { start: 2.1, end: 3 }], 5));
  one('7d 压多少可以定：16 dB；没人说话就没有压低这回事', Math.abs(at(Composer.duckCurve([{ start: 1, end: 2 }], 4, { db: 16 }), 1.5) - duck16) < 1e-6 && Composer.duckCurve([], 10).length === 1 && Composer.duckCurve(null, 10)[0].g === 1 && at(Composer.duckCurve([{ start: 1, end: 2 }], 4, { db: 16 }), 3.5) === 1);
  one('7e 时间点从小到大、音量在 0～1 之间；人声超出成片的地方夹回来', [Composer.duckCurve([{ start: -5, end: 30 }], 12), c1].every((pts) => pts.every((p, k) => p.g >= 0 && p.g <= 1 && (k === 0 || p.t > pts[k - 1].t))) && Math.abs(at(Composer.duckCurve([{ start: -5, end: 30 }], 12), 6) - duck14) < 1e-6);
  const buf = (chans, f) => ({ numberOfChannels: chans.length, length: chans[0].length, getChannelData: (c) => chans[c] });
  const tone = (amp, n = 1000) => new Float32Array(n).map((_, i) => amp * Math.sin(i / 7)), rest = new Float32Array(1000), L = (b) => Composer.level(b);
  one('7f 一段声音的平均音量和峰值：两个声道都算；正负都算峰值', Math.abs(L(buf([tone(.5), rest])).rms - .25) < 1e-3 && Math.abs(L(buf([tone(.5), rest])).peak - .5) < 1e-6 && Math.abs(L(buf([tone(.5)])).rms - Math.sqrt(.125)) < 1e-3 && L(buf([rest, rest])).rms === 0 && Math.abs(L(buf([Float32Array.from([0, -.8, .1]), rest])).peak - .8) < 1e-6 && L(null).rms === 0 && L({}).rms === 0, L(buf([tone(.5), rest])));
  const gains = Composer.loudGains([{ rms: .1, peak: .9 }, { rms: .05, peak: .3 }, { rms: .000001, peak: .001 }, null, { rms: 0, peak: 0 }, { rms: .05, peak: 2 }]);
  one('7g 音量统一：轻的抬、响的收，每一镜一样响；峰值不许顶到头；几乎没声音的那镜不动', Math.abs(gains[0] - 1) < 1e-9 && Math.abs(gains[1] - 2) < 1e-9 && gains[2] === 1 && gains[3] === 1 && gains[4] === 1 && Math.abs(gains[5] - .95 / 2) < 1e-9 && gains.every((x) => x > 0), gains);
  const types = (style) => [...new Set(Composer.bedNotes(style, 88, 20).map((e) => e.type))].sort().join();
  one('7h 配乐的音符表：四种曲风各用各的乐器，都在成片时长之内，音量、音高都有数', types('lofi') === 'bass,hat,kick,pad,pluck,rim' && types('house') === 'bass,clap,hat,kick,stab' && types('trap') === 'bass808,hat,kick,snare,stab' && types('rap') === 'bass808,hat,kick,snare,stab' && ['lofi', 'rap', 'trap', 'house'].every((s) => Composer.bedNotes(s, 88, 20).every((e) => e.t >= 0 && e.t < 20 && e.v > 0 && (e.type !== 'bass' && e.type !== 'bass808' && e.type !== 'stab' && e.type !== 'pad' && e.type !== 'pluck' || Number.isFinite(e.midi)))) && types('不认识的') === types('lofi'), [types('lofi'), types('house'), types('trap'), types('rap')]);
  one('7i 同一个位置每次算出来都一样（录出来的配乐是确定的）；不认识的曲风按轻柔垫乐算；快慢离谱的按 80 算', JSON.stringify(Composer.bedNotes('house', 100, 9)) === JSON.stringify(Composer.bedNotes('house', 100, 9)) && Composer.bedNotes('x', 999, 9).length === Composer.bedNotes('lofi', 80, 9).length && Composer.bedNotes('lofi', 60, 4.8).filter((e) => e.type === 'pad').length === 8 && Composer.bedNotes('lofi', 120, 4.8).filter((e) => e.type === 'pad').length === 12, [Composer.bedNotes('lofi', 60, 4.8).length, Composer.bedNotes('lofi', 120, 4.8).length]);
  const ok = (list) => (m) => list.includes(m);
  one('7j 能录 MP4 就默认 MP4：先问 avc1.42E01E，再问别的写法，最后问光秃秃的 video/mp4', Composer.pickType(ok([])).kind === '' && Composer.pickType(ok([])).why === 'none' && Composer.pickType(ok(['video/mp4;codecs=avc1.42E01E,mp4a.40.2'])).mime === 'video/mp4;codecs=avc1.42E01E,mp4a.40.2' && Composer.pickType(ok(['video/mp4'])).mime === 'video/mp4' && Composer.pickType(ok(['video/mp4;codecs=avc1,mp4a.40.2'])).why === 'ok');
  one('7k 浏览器录不了 MP4：退回 WebM（先 VP9 后 VP8），why 说清是浏览器不行；人不要 MP4 也是 WebM，但 why 是 off；什么都录不了就空', Composer.pickType(ok(['video/webm;codecs=vp9,opus'])).kind === 'webm' && Composer.pickType(ok(['video/webm;codecs=vp9,opus'])).why === 'browser' && Composer.pickType(ok(['video/webm;codecs=vp8,opus']), { mp4: false }).mime === 'video/webm;codecs=vp8,opus' && Composer.pickType(ok(Composer.WEBM), { mp4: false }).why === 'off' && Composer.pickType(ok(['video/webm'])).why === 'browser' && Composer.pickType((m) => { throw new Error('x'); }).kind === '');
  const L1 = Composer.layout('1:1'), L16 = Composer.layout('16:9'), L9 = Composer.layout('9:16');
  one('7l 画面比例：方形 960×960、横屏 1280×720 里，竖屏的舞台整个缩小放到正中间（两边垫底）；竖屏原样、不垫', L1.W === 960 && L1.H === 960 && L1.k === .75 && L1.x === 210 && L1.y === 0 && L1.bar === true && Math.abs(L16.k - .5625) < 1e-9 && L16.H === 720 && Math.abs(L16.x - 437.5) < 1e-9 && L16.y === 0 && L9.k === 1 && L9.bar === false && L9.W === 720 && Composer.layout('4:3').ratio === '9:16' && Composer.layout(undefined).ratio === '9:16', [L1, L16]);
}

/* ---------- 8. 创作舱的界面（js/studio.js）：页面、网络、本机存储都用假的顶替 ---------- */
{
  class El {
    constructor(tag) { this.tagName = String(tag || 'div').toUpperCase(); this.innerHTML = ''; this.textContent = ''; this.className = ''; this.value = ''; this.checked = false; this.disabled = false; this.hidden = false; this.type = ''; this.id = ''; this.dataset = {}; this.style = { setProperty() {} }; this.children = []; this.parentNode = null; this.firstElementChild = null; this.scrollWidth = 0; this.clientWidth = 0;
      this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
    get parentElement() { return this._p || (this._p = new El('div')); } // 「上一层」也给一个假的：代码量它的宽、挪滚动条都不会报错
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; }
    replaceWith() {} remove() {} focus() {} blur() {} click() {} scrollTo() {} scrollIntoView() {} load() {} removeAttribute() {} setAttribute() {} hasAttribute() { return false; } getAttribute() { return null; } querySelector() { return null; } querySelectorAll() { return []; } contains() { return false; } getAnimations() { return []; } addEventListener() {} removeEventListener() {} select() {} setSelectionRange() {} matches() { return false; }
  }
  const els = new Map(), $ = (sel) => { if (!els.has(sel)) els.set(sel, new El('div')); return els.get(sel); }, $$ = () => [];
  const mem = new Map(), store = { get: (k, d) => (mem.has(k) ? JSON.parse(mem.get(k)) : d), set: (k, v) => { mem.set(k, JSON.stringify(v)); return true; } };
  const toasts = [];
  const said = [];
  globalThis.fetch = async (url, init = {}) => { // 假的百炼：提交给一个任务号，查任务说做好了，取短片给一段假数据
    const u = String(url);
    if (init.signal && init.signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
    if (init.method === 'POST') { said.push('submit'); return { ok: true, status: 200, json: async () => ({ output: { task_id: 'T' + said.length } }), headers: { get: () => null } }; }
    if (/\/api\/v1\/tasks\//.test(u)) { said.push('poll'); return { ok: true, status: 200, json: async () => ({ output: { task_status: 'SUCCEEDED', video_url: 'https://oss.example/' + u.slice(-3) + '.mp4' } }), headers: { get: () => null } }; }
    said.push('grab'); return { ok: true, status: 200, blob: async () => new Blob([new Uint8Array(50)], { type: 'video/mp4' }) };
  };
  const doc = Object.assign(new El('html'), { title: '宇宙狗', hidden: false, activeElement: null, body: new El('body'), createElement: (t) => new El(t), getElementById: (id) => $('#' + id), fullscreenEnabled: false });
  const win = { AudioContext: class { async decodeAudioData(b) { return { duration: b.byteLength / 8000 }; } close() { return Promise.resolve(); } }, innerWidth: 1440, innerHeight: 900, open() {} };
  let support = (m) => /mp4|webm/.test(m); // 假的浏览器先两种都能录；要「录不了 MP4」的浏览器，把 support 换掉就行
  const args = {
    document: doc, window: win, store, $, $$, sleep: () => Promise.resolve(), Composer, Export,
    MediaRecorder: class { static isTypeSupported(m) { return support(m); } }, HTMLCanvasElement: class {}, HTMLVideoElement: class {},
    extractJSON: (t) => JSON.parse(String(t).match(/\{[\s\S]*\}/)[0]), clamp: (v, a, b) => Math.min(b, Math.max(a, v)), Voice: undefined,
    esc: (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])), icon: () => '<i class="ic"></i>', LOGO: '<svg></svg>',
    S: (t, n, v = {}) => ({ t, n, v }), toast: (m) => toasts.push(m), fmtDur: (sec) => Math.floor(sec / 60) + ':' + String(Math.round(sec % 60)).padStart(2, '0'),
    Data: { list: [], estSeconds: () => 62, episodesOf: () => [], byId: () => null, setWorks() {} }, App: { view: 'studio', refreshEpisodes() {}, openEpisode() {} },
    Player: { buildSlide: () => new El('div'), setProgress() {} }, buildScene: () => ({ el: new El('div'), start() {} }), orb: () => '', keySiteLink: () => '',
  };
  args.HTMLCanvasElement.prototype.captureStream = () => {};
  args.location = { href: 'http://localhost/' };
  const D = load('js/creator.js', Object.assign({}, args), '({ Video, Prep, AI, IDB, Works, Music, diagnoseFail, packVideo, keySiteLink, LLM_PRESETS, VIDEO_PRESETS, MUSIC_PRESETS, MINE_ALBUM, Profile, VIDEO_AGENT_URL })');
  Object.assign(args, { Video: D.Video, Prep: D.Prep, AI: D.AI, Works: D.Works, Music: D.Music, IDB: D.IDB, packVideo: D.packVideo, LLM_PRESETS: D.LLM_PRESETS, VIDEO_PRESETS: D.VIDEO_PRESETS, MUSIC_PRESETS: D.MUSIC_PRESETS, MINE_ALBUM: D.MINE_ALBUM, Profile: D.Profile, VIDEO_AGENT_URL: D.VIDEO_AGENT_URL });
  const idb = new Map();
  Object.assign(D.IDB, { set: async (k, v) => { idb.set(k, v); }, get: async (k) => idb.get(k), del: async (k) => { idb.delete(k); }, run: async () => [...idb.keys()] });
  Object.assign(args, { sayErr: (e, fb = '网络不通') => (e && e.message) || fb, settleAnims: () => {} }); // settleAnims 在 util.js 里（定帧的小工具），这里用不上
  const Studio = load('js/studio.js', args, 'Studio');
  const St = Studio, scene = (t, n, v = {}) => ({ t, n, v });
  const net = () => said.filter((x) => x === 'submit').length, keys = () => [...idb.keys()].filter((k) => k.indexOf('prep:') === 0).sort();
  /** 一个 zip 里有哪些文件名（照结尾记录找中央目录） */
  const zipNames = (u8) => { const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), e = u8.length - 22, out = []; let at = dv.getUint32(e + 16, true); for (let k = 0, n = dv.getUint16(e + 10, true); k < n && k < 20; k++) { const l = dv.getUint16(at + 28, true), ex = dv.getUint16(at + 30, true), co = dv.getUint16(at + 32, true); out.push(new TextDecoder().decode(u8.subarray(at + 46, at + 46 + l))); at += 46 + l + ex + co; } return out; };
  const jobs = (id) => (idb.get('prep:' + id) || {}).jobs || [];
  // 假的文本模型、配音、合成：只记下被叫了几次，不走网
  let tts = [], prompts = 0, runs = [], chats = [];
  D.AI.ready = () => true;
  D.AI.cfg = { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', apiKey: 'k' };
  D.Video.cfg = { provider: 'dashscope', baseUrl: 'https://dashscope.aliyuncs.com', model: 'wan2.7-t2v', apiKey: 'k' };
  D.AI.chat = async () => { chats.push(1); return ''; };
  D.Video.shotPrompts = async (ep, style) => { prompts++; return ep.scenes.map((s, i) => style + '第' + i + '镜'); };
  D.Video.narration = async (text, signal, voice) => { tts.push(voice || '默认'); return new Blob([new Uint8Array(800)]); };
  Composer.run = async (o) => { runs.push(o); return new Blob([new Uint8Array(8)], { type: o && o.mp4 === false ? 'video/webm' : 'video/mp4' }); };
  Composer.supported = () => true;
  St.draft = St.blank();
  const d0 = St.draft;
  Object.assign(d0.paper, { title: 'Attention Is All You Need', abstract: 'We train a model for 3.5 days on 8 GPUs. Accuracy rises from 18.5% to 38.6%.' });
  Object.assign(d0.ep, { title_zh: '样片测试', motivation: '循环网络太慢了，序列算不完', method: '只用注意力，不用循环', result: '准确率从 18.5% 涨到 38.6%', conclusion: '一句话记住它：注意力就是一切', tags: ['注意力'] });
  const SC = () => [{ t: 'hook', n: '你敢信吗，训练这样一个模型的电费，比一栋楼一年用的还多。', v: { lines: ['电费', '比楼还高'] } }, { t: 'counter', n: '成本压到了 334.8 美元，只要原来的一半。', v: { value: 334.8, decimals: 1, unit: '$', label: '成本' } }, { t: 'bullets', n: '训练了 3.5 天，用了 8 块 GPU。', v: { items: [{ icon: 'a', title: '3.5 天', desc: '8 块 GPU' }] } }, { t: 'takeaway', n: '省钱不是靠省料。', v: { text: '省在每一步' } }, scene('outro', '上滑，继续刷下一篇。', { teaser: null })];
  d0.ep.scenes = SC();
  Object.assign(d0, { videoStyle: '水彩手绘，留白多', videoStyleId: 'custom', stamps: { script: St.stampScript() } });

  // 8.1 新稿子的设置、存盘、什么时候该重录
  const b = St.blank();
  one('8.1a 新稿子默认：竖屏、轻柔垫乐、音量统一开着、优先 MP4；声音、封面、文案、样片关的记录都还没有', b.ratio === '9:16' && b.bgm === 'soft' && b.loud === true && b.wantMp4 === true && b.voice === '' && b.coverShot === null && b.pub === null && b.gate === null && b.qa === null, [b.ratio, b.bgm, b.loud, b.wantMp4]);
  Object.assign(d0, { ratio: '1:1', bgm: 'style', loud: false, wantMp4: false, voice: 'Cherry', coverShot: 2, pub: { titles: ['甲'], desc: '乙', tags: ['丙'] }, gate: { ok: 'x' }, qa: { save: 'y' }, musicStyleId: 'lofi' });
  const snap = St.snapshot();
  one('8.1b 存盘时这些都带上：画面比例、配乐、音量统一、MP4、声音、封面取哪一镜、文案', snap.ratio === '1:1' && snap.bgm === 'style' && snap.loud === false && snap.wantMp4 === false && snap.voice === 'Cherry' && snap.coverShot === 2 && snap.pub.titles[0] === '甲' && snap.gate.ok === 'x' && snap.qa.save === 'y', snap);
  const bed = St.bedOf(d0);
  one('8.1c 配乐跟着选的曲风来：「跟着音乐风格」用选中的曲风和快慢；「轻柔垫乐」用慢速的 lofi；不配乐就是没有', bed.style === 'rap' && bed.bpm === 88 && St.bedOf(Object.assign({}, d0, { bgm: 'soft' })).style === 'lofi' && St.bedOf(Object.assign({}, d0, { bgm: 'soft', musicStyleId: 'house' })).bpm === 80 && St.bedOf(Object.assign({}, d0, { bgm: '' })) === null, bed);
  Object.assign(d0, { ratio: '9:16', bgm: 'soft', loud: true, wantMp4: true, voice: '', coverShot: null, pub: null, gate: null, qa: null, musicStyleId: 'auto' });
  const vOld = { local: false, url: 'https://x/v.mp4', mime: 'video/mp4', seconds: 70, at: 1 }, vRec = Object.assign({}, vOld, { rec: St.recStamp(d0) });
  d0.video = vRec; d0.stamps.video = St.stampVideo();
  one('8.1d 成片在、录制设置没变：什么都不用做；换了比例、配乐、关了音量统一、不要 MP4：都是「只重录」，不用重新出画面', St.plan(false).remake === false && !St.plan(false).video && [d0, Object.assign({}, d0, { ratio: '1:1' }), Object.assign({}, d0, { bgm: '' }), Object.assign({}, d0, { loud: false }), Object.assign({}, d0, { wantMp4: false })].slice(1).every((x) => { const p = St.plan.call(Object.assign(Object.create(St), { draft: x }), false); return p.remake === true && p.video === false && p.script === false && /录制/.test(p.why.video); }), St.plan(false));
  one('8.1e 老作品没有这些设置：按它那条成片当时录出来的样子算（没配乐、没统一音量、是 MP4 就当要 MP4），不会被当成「设置变了」要重录', ['video/mp4', 'video/webm'].every((mime) => { const x = Object.assign({}, d0, { bgm: undefined, loud: undefined, wantMp4: undefined, video: Object.assign({}, vOld, { mime }), rec: undefined }); x.video.rec = undefined; return St.recStamp(x) === St.recOf(x.video); }) && St.recOf(null) === JSON.stringify(['9:16', '', false, false]) && St.mp4Of(St.blank()) === true, [St.recOf(vOld), St.recStamp(Object.assign({}, d0, { bgm: undefined, loud: undefined, wantMp4: undefined }))]);
  d0.ratio = '1:1'; // 换个比例：该重录了
  St.prepSaved = 2;
  const auto = St.autoHTML();
  one('8.1f 「一键生成」上：设置变了、上次的料还在 → 按钮是「按新设置重录一遍」，写着不花钱、一两分钟', St.ctaLabel() === '按新设置重录一遍' && auto.includes('按新设置重录一遍') && auto.includes('不花钱') && auto.includes('重录成片') && auto.includes('data-act="gate-on"') === false, auto.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200));
  St.prepSaved = 1;
  const auto2 = St.autoHTML();
  one('8.1g 上次的料不在了：老实说重录要重新生成画面（按价目计费），按钮不再说「只重录」', St.ctaLabel() === '重新出片' && /不在本机了/.test(auto2.replace(/<[^>]+>/g, '')) && /要重新生成/.test(auto2.replace(/<[^>]+>/g, '')), auto2.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 260));
  St.prepSaved = 0;
  const opts = St.optsHTML();
  one('8.1h 出片的设置：画面比例（竖屏、方形、横屏）、成片配乐（不加、轻柔垫乐、跟着音乐风格）、音量统一、优先用 MP4；说的都是大白话', ['data-f="ratio"', 'data-f="bgm"', 'data-f="loud"', 'data-f="wantMp4"', '方形 1:1', '横屏 16:9', '自动压低'].every((k) => opts.includes(k)) && !DEV.test(opts.replace(/data-f="[^"]*"/g, '')), opts.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
  const notes = [St.fmtNote(d0), St.fmtNote(Object.assign({}, d0, { wantMp4: false })), (support = (m) => /webm/.test(m), St.fmtNote(d0))];
  support = (m) => /mp4|webm/.test(m);
  one('8.1i 一句人话：能录 MP4 就说抖音、B 站能直接传；浏览器录不了就说成片是 WebM、换个浏览器；自己关了就说把它勾上', /MP4/.test(notes[0]) && /WebM/.test(notes[1]) && /勾上/.test(notes[1]) && /录不了 MP4/.test(notes[2]) && /Chrome/.test(notes[2]) && notes.every((t) => !DEV.test(t)), notes);
  d0.video = null; d0.stamps = { script: St.stampScript() }; d0.ratio = '9:16';

  // 8.2 样片关：第一次出画面之前先停下
  store.set('studio:gate', null); mem.delete('studio:gate');
  one('8.2a 没设过的：做过成片的老用户默认不看样片，新用户默认看；设过就照设的来', St.gateWanted() === true && (() => { D.Works.list.push({ id: 'w9', video: vOld, ep: { scenes: [] } }); const r = St.gateWanted(); D.Works.list.length = 0; return r === false; })() && (store.set('studio:gate', 'off'), St.gateWanted() === false) && (store.set('studio:gate', 'on'), St.gateWanted() === true), mem.get('studio:gate'));
  const st0 = St.gateStamp(d0);
  one('8.2b 「看过了」的记号跟着开场白、画面风格、声音走；该不该挡：要出画面、直连视频模型、没看过才挡', st0 !== St.gateStamp(Object.assign({}, d0, { videoStyle: 'x' })) && st0 !== St.gateStamp(Object.assign({}, d0, { voice: 'Cherry' })) && st0 !== St.gateStamp(Object.assign({}, d0, { ep: Object.assign({}, d0.ep, { scenes: [Object.assign({}, d0.ep.scenes[0], { n: '换了一句开场白' })] }) })) && St.needGate(d0, { video: true }) === true && St.needGate(d0, { video: false }) === false && (store.set('studio:gate', 'off'), St.needGate(d0, { video: true }) === false) && (store.set('studio:gate', 'on'), true) && (d0.gate = { ok: st0 }, St.needGate(d0, { video: true }) === false) && (d0.gate = { skip: st0 }, St.needGate(d0, { video: true }) === false) && (d0.gate = { ok: '旧记号' }, St.needGate(d0, { video: true }) === true), st0);
  d0.gate = null;
  await St.autoAll(false);
  await new Promise((r) => setTimeout(r, 20));
  one('8.2c 一条龙走到出画面这一步：先停下来开样片面板（样片做的是有大数字的那一镜），一条画面都没提交', St.gate === 'sample' && St.auto === null && St.autoRun === null && St.sample && St.sample.i === 1 && net() === 0 && tts.length === 0 && St.sample.hooks.length >= 3, { gate: St.gate, i: St.sample && St.sample.i, hooks: St.sample && St.sample.hooks.length, net: net() });
  const panel = St.sampleHTML();
  one('8.2d 样片面板：①挑开场（现在这版 + 备选）②选声音（能试听）③看样片（现在选的风格一段、另一种风格一段对比），底下是「就这样，全部生成」和「不用看样片，直接全部生成」', ['① 挑开场', '② 选声音', '③ 看样片', 'gate-hooks', 'gate-hear', 'gate-sample', 'gate-go', '就这样，全部生成', 'gate-skip', '不用看样片，直接全部生成', 'gate-never', '不重复花钱'].every((k) => panel.includes(k)) && (panel.match(/data-sample="voice"/g) || []).length === 4 && ['Cherry', 'Serena', 'Ethan', 'Chelsie'].every((v) => panel.includes(v)) && !DEV.test(panel.replace(/<[^>]+>/g, '')), panel.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
  St.sample.alt = St.altChoices()[1].prompt;
  St.sample.voice = 'Ethan';
  await St.runSample(false);
  const smp = St.sample, n0 = net(), t0 = tts.length, p0 = prompts;
  one('8.2e 做样片：只提交 2 段画面（现在选的风格一段、对比的一段），只配了这一镜的音，别的镜一条都没提交', net() === 2 && smp.clip && smp.other && smp.clip.url !== smp.other.url && tts.length === 1 && tts[0] === 'Ethan' && jobs(d0.id).length === 5 && jobs(d0.id).filter((j) => j.id).length === 1 && idb.has('prep:' + d0.id + ':c1') && idb.has('prep:' + d0.id + ':v1'), { net: net(), tts: tts.slice(), jobs: jobs(d0.id).map((j) => j.id || '-') });
  St.sample.style = 'alt'; St.sample.hook = 1;
  const hookN = smp.hooks[1].n;
  await St.gateGo(false);
  await new Promise((r) => setTimeout(r, 30));
  one('8.2f 点「就这样」：挑的开场、声音、对比的那种风格都用上了，记下「看过了」，接着全部生成；样片那一镜没有重新提交（只多提交了 4 段）', d0.ep.scenes[0].n === hookN && d0.voice === 'Ethan' && d0.videoStyle === St.altChoices.call(Object.assign(Object.create(St), { draft: Object.assign({}, d0, { videoStyle: '水彩手绘，留白多' }) }))[1].prompt && d0.gate.ok === St.gateStamp(d0) && St.gate === 'qa' && net() === n0 + 4 && !!d0.video, { net: net() - n0, voice: d0.voice, gate: d0.gate, video: !!d0.video, why: St.status });
  one('8.2g 这一镜的画面用的是对比的那一段；开场换了 → 开场那一镜的画面提示词重写；声音换了 → 配音重配（样片那段已经是新声音，不用再配）', d0.video && jobs(d0.id)[1].prompt === smp.other.prompt && prompts === p0 + 1 && tts.length === t0 + 4 && !tts.slice(t0).includes('默认') && runs.length === 1 && runs[0].ratio === '9:16' && runs[0].mp4 === true && runs[0].loud === true && !!runs[0].bed, { prompts: prompts - p0, tts: tts.slice(t0), run: runs[0] && [runs[0].ratio, runs[0].mp4, runs[0].loud, !!runs[0].bed] });
  one('8.2h 成片上留下了每一镜的时间表、画面比例、录制的设置（之后导字幕、取封面、只重录都要用）', d0.video.timeline && d0.video.timeline.shots.length === 5 && d0.video.ratio === '9:16' && d0.video.rec === St.recStamp(d0) && keys().length === 11, { timeline: d0.video.timeline, rec: d0.video.rec, keys: keys().length });
  one('8.2i 做到「存进星球」之前被质量关挡了一下：有「要当心」的（讲解里的数字在论文里找不到出处）才挡，面板上四项都列着、有时长的提醒；有「没问题，存进星球」和「先停在这儿」', St.gate === 'qa' && St.qaMode === 'save' && !!St.qaAuto && St.qaRun('save').items.some((x) => x.id === 'numbers' && x.level === 'bad') && St.qaHTML().includes('qa-go') && St.qaHTML().includes('qa-stop') && /时长/.test(St.qaHTML().replace(/<[^>]+>/g, '')) && !D.Works.get(d0.id), { gate: St.gate, mode: St.qaMode });
  await St.qaGo();
  await new Promise((r) => setTimeout(r, 20));
  one('8.2j 点「没问题，存进星球」：存进去了，记下「这一版看过了」，面板关上', !!D.Works.get(d0.id) && d0.qa && d0.qa.numbers === St.qaStamp('numbers') && St.gate === null && St.qaAuto === null && /做好了/.test(St.status.auto), St.status);

  // 8.3 只重录不花钱
  const realMake = D.Video.make, makes = [];
  D.Video.make = async (o) => { makes.push(Object.assign({ kept: idb.has('prep:' + d0.id) }, o)); return realMake.call(D.Video, o); }; // kept：动手之前，上次的料还在不在
  d0.ratio = '1:1'; d0.bgm = ''; d0.loud = false; d0.wantMp4 = false;
  await St.checkPrep();
  await new Promise((r) => setTimeout(r, 10));
  const rec1 = d0.video.rec, n1 = net(), t1 = tts.length, p1 = prompts, k1 = keys().length;
  await St.genVideo();
  one('8.3a 设置变了、上次的料还在：点一下只重录——一次网都不走（没有提交、没有配音、没有写提示词），料也没被清掉', makes.length === 1 && makes[0].freeze === true && makes[0].reuse == null && makes[0].kept === true && net() === n1 && tts.length === t1 && prompts === p1 && keys().length === k1 && d0.video.rec !== rec1 && /重录好了/.test(St.status.video) && /没有重新生成/.test(St.status.video), { freeze: makes[0] && makes[0].freeze, net: net() - n1, tts: tts.length - t1, keys: keys().length - k1, status: St.status.video });
  one('8.3b 重录出来的成片是新的设置：方形、不加配乐、不统一音量、WebM；录完就不再说要重录', runs.length === 2 && runs[1].ratio === '1:1' && runs[1].bed === null && runs[1].loud === false && runs[1].mp4 === false && d0.video.ratio === '1:1' && d0.video.rec === St.recStamp(d0) && d0.video.timeline.shots.length === 5 && St.plan(false).remake === false && !St.plan(false).video, runs[1] && [runs[1].ratio, runs[1].bed, runs[1].loud, runs[1].mp4]);
  // 任务单还在、画面和配音的文件却没了（浏览器把地方清了）：只重录会老实说「没法只重录」，不偷偷去提交画面
  [...idb.keys()].filter((k) => k.indexOf('prep:' + d0.id + ':') === 0).forEach((k) => idb.delete(k));
  d0.ratio = '16:9';
  const rec2 = d0.video.rec, n2 = net(), t2 = tts.length;
  await St.genVideo();
  one('8.3c 任务单在、画面文件却没了：老实说没法只重录，一条画面都没偷偷提交', makes.length === 2 && makes[1].freeze === true && makes[1].reuse == null && net() === n2 && tts.length === t2 && /不在这台设备上/.test(St.status.video) && St.statusType.video === 'err' && d0.video.rec === rec2 && d0.video.rec !== St.recStamp(d0) && !/配音没出来/.test(St.status.video), { freeze: makes[1] && makes[1].freeze, net: net() - n2, status: St.status.video });
  // 料全没了：页面上老实说要重新生成（按价目计费），不再说「只重录」；人点了才去做
  await D.Prep.clear(d0.id); await St.checkPrep();
  await new Promise((r) => setTimeout(r, 10));
  one('8.3d 料全没了：不说「只重录」，老实说画面要重新生成、按价目计费', St.prepSaved === 1 && St.ctaLabel() === '重新出片' && /不在本机了/.test(St.autoHTML().replace(/<[^>]+>/g, '')) && St.plan(false).remake === true, [St.ctaLabel(), St.prepSaved]);
  St.prepSaved = 2; idb.set('prep:' + d0.id, { stamp: '旧', at: Date.now(), jobs: [] });
  makes.length = 0;
  const realRun = Composer.run; Composer.run = async (o) => new Blob([new Uint8Array(8)], { type: 'video/mp4' });
  const n4 = net();
  await St.makeVideo();
  one('8.3e 已经有成片了、点的是「重新生成」（不是只重录）：上次的料先清掉，画面真的重新生成', makes.length === 1 && makes[0].freeze === false && makes[0].kept === false && !makes[0].reuse && net() === n4 + 5, makes[0] && [makes[0].freeze, makes[0].kept, net() - n4]);
  idb.set('prep:' + d0.id, { stamp: '旧', at: Date.now(), jobs: [] });
  St.keepPrep = true; makes.length = 0;
  await St.makeVideo();
  one('8.3f 刚看完样片、点的「就这样」：样片那一镜的料不清，全量生成时直接用上', makes.length === 1 && makes[0].kept === true && St.keepPrep === false, makes[0] && makes[0].kept);
  // 点下去马上就是「正在做」——要先把旧料清掉的那几毫秒也算；这时候再点一下，不会重复做（重复提交画面、重复花钱）
  {
    const realClear = D.Prep.clear; let clears = 0;
    D.Prep.clear = async (id) => { clears++; await new Promise((r) => setTimeout(r, 60)); return realClear.call(D.Prep, id); };
    makes.length = 0;
    const first = St.genVideo(true);
    const busyAtOnce = St.busy.video === true;
    const second = St.genVideo(true);
    await Promise.all([first, second]);
    await new Promise((r) => setTimeout(r, 30));
    D.Prep.clear = realClear;
    one('8.3g 点下去马上是「正在做」（清旧料的那几毫秒里也是）；连点两下只做一次', busyAtOnce && makes.length === 1 && clears === 1 && St.busy.video === false, { busyAtOnce, makes: makes.length, clears, busy: St.busy.video });
  }
  Composer.run = realRun;

  // 8.4 字幕、封面、发布包、文案
  const saved = [];
  Export.save = (blob, name) => saved.push([blob, name]); Export.saveText = (text, name) => saved.push([text, name]);
  saved.length = 0;
  St.subDL('srt');
  const srtTxt = saved[0][0];
  one('8.4a 「字幕 SRT」：文件名用作品标题，时间轴是成片留下的每一镜真实时长', saved.length === 1 && saved[0][1] === '样片测试.srt' && srtTxt.charCodeAt(0) === 0xfeff && srtTxt.includes('00:00:0') && new RegExp('\n' + Export.cueRows(St.timeRows(d0).rows).length + '\n').test(srtTxt), saved.map((x) => x[1]));
  saved.length = 0; St.subDL('vtt');
  one('8.4b 「字幕 VTT」也一样', saved.length === 1 && saved[0][1] === '样片测试.vtt' && /^WEBVTT/.test(saved[0][0]), saved.map((x) => x[1]));
  const realFrame = Export.frame; let frameAt = null;
  Export.frame = async (src, at) => { frameAt = at; return new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }); }; // 假的「取一帧」：只记下取的是第几秒
  saved.length = 0;
  await St.coverDL();
  one('8.4c 「封面图」：默认取标了「划重点」的那一镜（第 4 镜），时间是那一镜开始后 0.9 秒', saved.length === 1 && saved[0][1] === '样片测试-封面.jpg' && frameAt === Export.coverAt(St.timeRows(d0).rows, 3) && frameAt === Composer.rows(d0.video.timeline)[3].start + .9, [saved.map((x) => x[1]), frameAt]);
  d0.coverShot = 1; frameAt = null; saved.length = 0;
  await St.coverDL();
  one('8.4c2 人在预览里挑过的那一镜优先（挑了第 2 镜：大数字要等它滚完，取 1.5 秒）', saved.length === 1 && frameAt === Composer.rows(d0.video.timeline)[1].start + 1.5, frameAt);
  d0.coverShot = null; St.sel = 1;
  one('8.4d 预览下面那一行：没挑过就是「封面用这一镜」', St.coverPickHTML().includes('data-act="cover-mark"') && St.coverPickHTML().includes('封面用这一镜') && !St.coverPickHTML().includes('cover-unmark') && !St.coverPickHTML().includes('就用这一镜'), St.coverPickHTML());
  St.sel = 3;
  await St.markCover(false);
  one('8.4e 点「封面用这一镜」：记下是第几镜，顺手先取一张给页面留着看', d0.coverShot === 3 && St.cover && St.cover.for === d0.id && /^blob:/.test(St.cover.url) && St.coverPickHTML().includes('封面就用这一镜') && !St.coverPickHTML().includes('cover-unmark'), [d0.coverShot, St.cover && St.cover.for, St.coverPickHTML()]);
  St.sel = 1;
  one('8.4e2 翻到别的镜：提示可以「封面改回自动」', St.coverPickHTML().includes('cover-unmark') && St.coverPickHTML().includes('封面用这一镜') && !St.coverPickHTML().includes('就用这一镜'), St.coverPickHTML());
  await St.markCover(true);
  one('8.4f 「改回自动」：没有挑过的了，回到「划重点」那一镜', d0.coverShot === null && !/就用这一镜|改回自动/.test(St.coverPickHTML()), d0.coverShot);
  const names = () => saved.map((x) => x[1]).join('|');
  St.videoBlob = async () => new Blob([new Uint8Array(16)], { type: 'video/mp4' });
  saved.length = 0;
  await St.packZip();
  const zipBlob = saved[0][0];
  const u8 = new Uint8Array(await zipBlob.arrayBuffer());
  const znames = zipNames(u8);
  one('8.4g 「打包发布包」：一个 zip，里面是视频 + 字幕（SRT）+ 封面 + 文案，文件名都是作品标题', saved.length === 1 && names() === '样片测试-发布包.zip' && zipBlob.type === 'application/zip' && znames.join('|') === '样片测试.mp4|样片测试.srt|样片测试-封面.jpg|样片测试-文案.txt', [names(), znames, St.status.video]);
  one('8.4h 打包时顺手取的封面给页面留着看；状态说的是人话', St.cover && St.cover.for === d0.id && /发布包好了/.test(St.status.video) && !DEV.test(St.status.video), St.status.video);
  const realParts = Export.zipParts;
  Export.zipParts = () => { throw Object.assign(new Error('文件太大了'), { tooBig: true }); };
  saved.length = 0;
  await St.packZip();
  one('8.4i 太大打不成一个包：改成一个个下载（四个文件），明说一声', saved.length === 4 && /打不成一个包/.test(St.status.video) && /4 个/.test(St.status.video), [saved.map((x) => x[1]), St.status.video]);
  Export.zipParts = realParts;
  Export.frame = async () => { throw new Error('视频接口不允许网页读取画面'); };
  saved.length = 0;
  await St.packZip();
  const nm2 = zipNames(new Uint8Array(await saved[0][0].arrayBuffer()));
  one('8.4j 封面取不到（视频接口不让网页读画面）：别的照给，明说只是封面没取出来', saved.length === 1 && nm2.length === 3 && !nm2.some((n) => /封面/.test(n)) && /封面没取出来/.test(St.status.video), [nm2, St.status.video]);
  Export.frame = realFrame;
  saved.length = 0;
  St.copyDL();
  one('8.4k 「单独下载文案」：三个备选标题、简介、话题标签', saved.length === 1 && saved[0][1] === '样片测试-文案.txt' && /【标题（三选一）】/.test(saved[0][0]) && /【简介】/.test(saved[0][0]) && /【话题标签】/.test(saved[0][0]), saved[0] && [saved[0][1], String(saved[0][0]).slice(0, 60)]);
  St.copyLocal();
  const local = d0.pub;
  one('8.4l 「按讲解重写」：拿这一集的标题、一句话、四格内容写一份，记下是按哪一版讲解写的', local.titles.length === 3 && local.stamp === St.pubStamp(d0) && local.by === 'local', local);
  St.onInput({ target: { closest: (sel) => (sel === '[data-pub]' ? { dataset: { pub: 'titles' }, value: '甲\n\n乙', tagName: 'TEXTAREA', style: {} } : null) } });
  St.onInput({ target: { closest: (sel) => (sel === '[data-pub]' ? { dataset: { pub: 'tags' }, value: '#论文 AI、大模型', tagName: 'INPUT', style: {} } : null) } });
  St.onInput({ target: { closest: (sel) => (sel === '[data-pub]' ? { dataset: { pub: 'desc' }, value: '自己写的简介', tagName: 'TEXTAREA', style: {} } : null) } });
  one('8.4m 文案框里改了字：存下来（标题一行一个、空行不算；标签按空格和逗号拆、去掉 #），不打断打字', d0.pub.titles.join('|') === '甲|乙' && d0.pub.tags.join('|') === '论文|AI|大模型' && d0.pub.desc === '自己写的简介' && d0.pub.stamp === local.stamp, d0.pub);
  const chat = D.AI.chat;
  D.AI.chat = async () => '{"titles":["模型写的甲","模型写的乙","模型写的丙"],"desc":"模型写的简介","tags":["自写","#论文"]}';
  await St.copyAI();
  one('8.4n 「让模型写文案」：用模型写的那份，记下是模型写的', d0.pub.by === 'model' && d0.pub.titles[0] === '模型写的甲' && d0.pub.tags.includes('自写') && /模型写好了/.test(St.status.pub), d0.pub);
  D.AI.chat = async () => '模型不知道在说什么';
  await St.copyAI();
  one('8.4o 模型没写出能用的文案：说一声，原来那份还在', d0.pub.by === 'model' && d0.pub.titles[0] === '模型写的甲' && /没写出能用/.test(St.status.pub) && St.statusType.pub === 'err', St.status.pub);
  D.AI.chat = chat;
  d0.ep = Object.assign({}, d0.ep, { result: d0.ep.result + '（改过了）' });
  one('8.4p 讲解改过了：提醒这份文案是旧的', St.pubOf(d0).stamp !== St.pubStamp(d0) && /旧的/.test(St.pubHTML(d0.video)), St.pubStamp(d0));

  // 8.5 质量关：讲解里有编出来的数字
  const d1 = St.blank();
  Object.assign(d1.paper, d0.paper);
  Object.assign(d1.ep, { title_zh: '质量关测试', motivation: '', method: '', conclusion: '', scenes: [{ t: 'hook', n: '准确率提高了 99.7%，只花了 12 万美元。', v: {} }, { t: 'bullets', n: '训练了 3.5 天，用了 8 块 GPU。', v: { items: [] } }, scene('outro', '上滑，继续刷下一篇。', { teaser: null })] });
  d1.stamps = { script: St.stampScript() };
  St.draft = d1; St.status = {}; St.statusType = {}; St.gate = null; St.qaAuto = null; St.autoRun = null; mem.delete('studio-draft');
  const rv = St.qaRun('video');
  one('8.5a 出画面之前只看数字出处：论文里找不到的报出来（在哪、是哪个数）', rv.items.length === 1 && rv.items[0].id === 'numbers' && rv.need === true && rv.items[0].detail.length >= 2 && rv.items[0].detail.some((x) => /第 1 镜/.test(x) && /99\.7/.test(x)), rv.items[0]);
  const rs = St.qaRun('save');
  one('8.5b 存进星球之前四项都看：数字这一项照样当心，所以要先问一句', rs.items.length === 4 && rs.need === true && rs.items.map((x) => x.level).join() === 'warn,warn,skip,bad', rs.items.map((x) => [x.id, x.level]));
  await St.autoAll(false);
  await new Promise((r) => setTimeout(r, 30));
  const n3 = net();
  one('8.5b2 新的一集：样片关先挡（样片在前，质量关在后）', St.gate === 'sample' && net() === n3, [St.gate, net() - n3]);
  await St.gateGo(true); // 不用看样片，直接全部生成
  await new Promise((r) => setTimeout(r, 30));
  const qaText = St.qaHTML().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  one('8.5c 讲解里有编的数字：出画面之前先停下（这一步要花钱），面板上有「重写讲解（不花钱）」和「继续出画面」', St.gate === 'qa' && St.qaMode === 'video' && net() === n3 && St.qaHTML().includes('data-act="qa-rewrite"') && /继续出画面/.test(qaText) && /99\.7/.test(qaText) && !DEV.test(qaText), qaText.slice(0, 260));
  St.qaStop();
  one('8.5d 「先停在这儿」：面板关上，一条画面都没提交，点「开始生成」能接着做', St.gate === null && net() === n3 && !d1.qa && /先停在这里/.test(St.status.auto) && St.auto === null, St.status.auto);
  await St.autoAll(false);
  await new Promise((r) => setTimeout(r, 30));
  one('8.5d2 再点「开始生成」：样片那一关已经跳过、不再挡；数字有问题，还是先问一句', St.gate === 'qa' && St.qaMode === 'video' && net() === n3, [St.gate, St.qaMode, net() - n3]);
  St.qaGo();
  await new Promise((r) => setTimeout(r, 30));
  one('8.5e 「没问题，继续出画面」：记下这一版的数字看过了，画面才开始提交；做完直接存进星球，不再为同一版讲解问第二遍', d1.qa && d1.qa.numbers === St.qaStamp('numbers') && !d1.qa.voice && net() === n3 + 3 && !!d1.video && St.gate === null && !!D.Works.get(d1.id), { qa: Object.keys(d1.qa || {}), net: net() - n3, gate: St.gate, saved: !!D.Works.get(d1.id) });
  one('8.5f 走到最后存进了星球', !!D.Works.get(d1.id) && St.gate === null && /做好了/.test(St.status.auto), [St.gate, St.status.auto]);
  // 配音那一项单独记：成片重录了一遍、讲解没动，不用重看；哪一镜的声音没了才再问一句
  {
    const shot = d1.video.timeline.shots[0], v0 = shot.voice, at = d1.video.at, realPersist = St.persist;
    d1.video.at = at + 1; d1.video.seconds = 70;
    const a = [St.qaRun('save').need, St.qaRun('video').need];
    shot.voice = '';
    const b = [St.qaRun('save').need, St.qaRun('video').need];
    St.qaMode = 'save'; St.gate = null; St.qaAuto = null; St.persist = () => true;
    St.qaGo(); // 为配音点一次「没问题」
    const c = [d1.qa.voice === St.qaStamp('voice'), St.qaRun('save').need];
    shot.voice = v0; d1.video.at = at;
    St.persist = realPersist;
    one('8.5f2 成片重录了一遍（讲解没动）：数字不用再看；只有哪一镜的声音没了才再问一句，点过「没问题」也只记配音这一项', a.join() === 'false,false' && b.join() === 'true,false' && c.join() === 'true,false', { a, b, c, keys: Object.keys(d1.qa) });
  }
  // 存进星球时会把分镜整理一遍：本机的料、几个「看过了」的记号要跟着换过去，不然之后只重录也认不出上次的画面，得重新生成（多花钱）
  {
    const dp = St.blank();
    Object.assign(dp.paper, d0.paper);
    Object.assign(dp.ep, { title_zh: '整理分镜', scenes: [{ t: 'hook', n: '准确率提高了 99.7%，只花了 12 万美元。', v: { lines: ['', '第二行'], badges: [42] } }, { t: 'bullets', n: '训练了 3.5 天，用了 8 块 GPU。', v: { items: [] } }, scene('outro', '上滑，继续刷下一篇。', { teaser: null })] });
    dp.stamps = { script: St.stampScript() };
    St.draft = dp; St.gate = null; St.qaAuto = null; St.auto = null; St.autoRun = null; mem.delete('studio-draft');
    const s0 = St.prepStamp(dp);
    idb.set('prep:' + dp.id, { stamp: s0, at: Date.now(), jobs: dp.ep.scenes.map((_, i) => ({ id: 'job' + i, prompt: 'p', want: 3, state: 'done', url: 'u' })) });
    // 浏览器里从本机读回来的都是复印件：这边也照这样读（不然查料的那一步读到的是已经换好记号的那一份，测不出先后顺序）
    const realGet = D.IDB.get;
    D.IDB.get = async (k) => { const v = await realGet(k); return v && typeof v === 'object' && /^prep:[^:]+$/.test(String(k)) ? JSON.parse(JSON.stringify(v)) : v; };
    await St.checkPrep(); await new Promise((r) => setTimeout(r, 10));
    const pre = St.prepSaved;
    dp.qa = { numbers: St.qaStamp('numbers') }; dp.gate = { ok: St.gateStamp(dp) };
    await St.persist(false);
    await new Promise((r) => setTimeout(r, 20));
    await St.checkPrep(); await new Promise((r) => setTimeout(r, 10));
    const kept = await D.Prep.has(dp.id, St.prepStamp(dp));
    one('8.5k 存进星球时分镜被整理过了：本机的料还认得出来（之后只重录，不花钱），「看过了」的记号也跟着换过去', pre === 2 && s0 !== St.prepStamp(dp) && kept === true && St.prepSaved === 2 && dp.qa.numbers === St.qaStamp('numbers') && dp.gate.ok === St.gateStamp(dp) && St.qaRun('save').need === false, { pre, now: St.prepSaved, kept, moved: s0 !== St.prepStamp(dp) });
    // 整理前就对不上号的料（讲解早改过了）：不乱认，照旧当它不在
    idb.set('prep:' + dp.id, { stamp: '别的版本', at: Date.now(), jobs: [{ id: 'x' }] });
    dp.ep.scenes[1].n += ' 又补了一句。';
    await St.persist(false);
    await new Promise((r) => setTimeout(r, 20));
    D.IDB.get = realGet;
    one('8.5k2 整理前就对不上号的料（讲解早改过了）：不乱认，照旧当它不在', (await D.Prep.has(dp.id, St.prepStamp(dp))) === false && !idb.has('prep:' + dp.id), idb.get('prep:' + dp.id));
    St.draft = d1;
  }
  // 样片关看过了（点过「就这样」）→ 出画面前的质量关不再多问一遍
  store.set('studio:gate', 'on');
  const dq = St.blank();
  Object.assign(dq.paper, d0.paper);
  Object.assign(dq.ep, { title_zh: '不重复问', scenes: [{ t: 'hook', n: '准确率提高了 99.7%。', v: {} }, scene('outro', '上滑，继续刷下一篇。', { teaser: null })] });
  dq.stamps = { script: St.stampScript() }; dq.gate = { ok: St.gateStamp(dq) };
  St.draft = dq;
  one('8.5g 样片那一关已经点过「就这样」：出画面前的质量关不再问第二遍（那块面板上本来就带着数字的检查）', St.qaPause('video') === false && St.gate === null, [St.gate, St.qaRun('video').need]);
  // 自己点的「保存到我的星球」也过质量关
  St.draft = d1; St.gate = null; St.qaAuto = null; d1.qa = null;
  St.saveAsk();
  one('8.5h 自己点「保存到我的星球」：有要当心的先给看一眼，没点「没问题」就不存', St.gate === 'qa' && St.qaMode === 'save' && St.qaAuto === null, [St.gate, St.qaMode]);
  St.qaStop();
  d1.qa = { numbers: St.qaStamp('numbers', d1) };
  St.persist = () => { saved.push(['persisted', '']); return true; };
  saved.length = 0;
  St.saveAsk();
  one('8.5i 这一版已经点过「没问题」：再保存就直接存，不再问', St.gate === null && saved.some((x) => x[0] === 'persisted'), [St.gate, saved.length]);
  // 时长、字幕只是提醒：存进自己的星球不挡（只有「要当心」的才挡）；提醒写在「拿去发布」那一块里，发布的时候看得到
  {
    const keep = Export.check;
    Export.check = () => ({ items: [{ id: 'duration', name: '时长', level: 'warn', text: '成片 19 秒，比 60 秒短' }, { id: 'subtitle', name: '字幕', level: 'warn', text: '有 2 处字幕行太满' }, { id: 'voice', name: '配音', level: 'ok', text: '每一镜的解说都有声音' }, { id: 'numbers', name: '数字出处', level: 'ok', text: '都能找到出处' }], bad: 0, warn: 2, need: true });
    const r = St.qaRun('save'), pub = St.pubHTML({}).replace(/<[^>]+>/g, ' ');
    // 数字这一项只是「提醒」（warn）：存进星球之前不挡；出画面之前要花钱，没看过的照样先问一句
    const qa0 = d1.qa;
    d1.qa = null;
    Export.check = () => ({ items: [{ id: 'duration', name: '时长', level: 'warn', text: '成片 19 秒，比 60 秒短' }, { id: 'subtitle', name: '字幕', level: 'warn', text: '有 2 处字幕行太满' }, { id: 'voice', name: '配音', level: 'ok', text: '每一镜的解说都有声音' }, { id: 'numbers', name: '数字出处', level: 'warn', text: '另有 2 处「最强、首次」这类绝对化的说法' }], bad: 0, warn: 3, need: true });
    const rv = St.qaRun('video'), rw = St.qaRun('save');
    d1.qa = qa0;
    Export.check = keep;
    one('8.5i2 只有提醒（时长短、字幕太满）：存进星球之前不挡；两条提醒写在「拿去发布」那一块里', r.need === false && r.items.filter((x) => x.level === 'warn').length === 2 && /发布前看一眼/.test(pub) && /时长，成片 19 秒/.test(pub) && /字幕，有 2 处字幕行太满/.test(pub), { need: r.need, pub: pub.replace(/\s+/g, ' ').slice(0, 200) });
    one('8.5i3 出画面之前（要花钱）照样严：数字这一项有提醒也要先问一句；同样的提醒在存进星球之前不挡', rv.need === true && rv.items.length === 1 && rw.need === false, { video: rv.need, save: rw.need, n: rv.items.length });
  }
  one('8.5i4 为同一版讲解的数字点过「没问题」：存进星球、出画面都不再问（一项一个记号，不是一道关一个）', St.qaRun('video').need === false && St.qaRun('save').need === false, [St.qaRun('video').need, St.qaRun('save').need]);

  // 单独点「生成视频」（不走「一键生成」）也过这两道关；问完接着把视频做完，不顺带配歌、不自动存进星球
  {
    store.set('studio:gate', 'on');
    const dv = St.blank();
    Object.assign(dv.paper, d0.paper);
    Object.assign(dv.ep, { title_zh: '单独出画面', scenes: [{ t: 'hook', n: '这是一句开场。', v: {} }, scene('body', '准确率提高了 99.7%。', {}), scene('outro', '上滑，继续刷下一篇。', { teaser: null })] });
    St.draft = dv; St.gate = null; St.sample = null; St.auto = null; St.autoRun = null; St.qaAuto = null; St.gateResume = null;
    dv.stamps = { script: St.stampScript() }; // 印记要等稿子换成这一份再算
    const n0 = net(), works0 = D.Works.list.length;
    const settle = async (done) => { for (let k = 0; k < 80 && !done(); k++) await new Promise((r) => setTimeout(r, 25)); };
    await St.genVideo();
    await settle(() => St.gate === 'sample');
    one('8.5j 单独点「生成视频」：第一次出画面也先停下来看样片，一条画面都没提交', St.gate === 'sample' && net() === n0 && !dv.video && typeof St.gateResume === 'function', { gate: St.gate, net: net() - n0 });
    const go = St.gateResume;
    await St.gateGo(true);
    await settle(() => St.gate === 'qa' || !!dv.video);
    one('8.5j2 不看样片：接着做视频；讲解里有数字在论文里找不到出处，还是先问一句', St.gate === 'qa' && St.qaMode === 'video' && !dv.video && net() === n0, { gate: St.gate, mode: St.qaMode, net: net() - n0 });
    await St.qaGo();
    await settle(() => !!dv.video || St.gate === 'sample' || St.gate === 'qa');
    one('8.5j3 问完接着把视频做完：不顺带配歌、不自动存进星球，也不再问第二遍', !!dv.video && St.gate === null && St.gateResume === null && St.auto === null && D.Works.list.length === works0 && dv.gate && dv.gate.skip === St.gateStamp(dv), { video: !!dv.video, gate: St.gate, resume: typeof St.gateResume, works: D.Works.list.length - works0 });
    St.draft = dq;
  }
  // 8.6 页面：整页画出来不报错（几种状态各画一遍）
  St.draft = d0; St.gate = null; St.sample = null; St.qaAuto = null; St.showVideo = true; St.cover = null; St.status = {}; St.statusType = {};
  const page = () => { try { St.renderAll(); return $('#studioBody').innerHTML; } catch (e) { return 'ERROR: ' + (e && e.stack || e); } };
  d0.video.ratio = '1:1';
  const html1 = page();
  one('8.6a 整页画出来不报错：有方形成片的那一份', !/^ERROR/.test(html1) && html1.includes('st-vwrap st-ar-11 st-showv') && html1.includes('拿去发布') && ['pack-zip', 'sub-dl', 'cover-dl', 'copy-local', 'copy-ai', 'copy-dl', 'data-pub="titles"', 'data-pub="desc"', 'data-pub="tags"'].every((k) => html1.includes(k)) && html1.includes('封面用这一镜') === false || html1.includes('cover-mark'), html1.slice(0, 300));
  d0.video.ratio = '16:9';
  const html2 = page();
  one('8.6b 横屏的成片：框是横的；发布那一块的大白话里没有开发者词', !/^ERROR/.test(html2) && html2.includes('st-vwrap st-ar-169 st-showv') && !html2.includes('st-ar-11') && !DEV.test(html2.slice(html2.indexOf('拿去发布'), html2.indexOf('拿去发布') + 1400).replace(/data-[a-z]+="[^"]*"/g, '')), html2.slice(0, 200));
  d0.video.ratio = '9:16'; St.showVideo = false;
  const html3 = page();
  one('8.6c 看讲解版预览时：预览还是竖屏的手机，下面有「封面用这一镜」', !/^ERROR/.test(html3) && html3.includes('<div class="st-vwrap">') && html3.includes('data-act="cover-mark"') && html3.includes('data-act="video-view"'), html3.slice(0, 200));
  St.showVideo = true; St.gate = 'sample'; St.sample = { i: 1, hook: 0, voice: 'Cherry', alt: '', style: 'cur', hooks: [{ n: '现在的开场白，够长了够长了', lines: ['大字'] }], hooksBy: 'local', clip: null, other: null, stampVoice: '', clipHook: 0, heard: {}, hearErr: {}, stage: '', err: '', stale: false, loading: false };
  const html4 = page();
  one('8.6d 样片面板开着的页面不报错，面板在「一键生成」那一块里', !/^ERROR/.test(html4) && html4.includes('id="stGate"') && html4.includes('先看一眼样片') && html4.includes('gate-on') === false, html4.slice(0, 200));
  St.gate = 'qa'; St.qaMode = 'video';
  const html5 = page();
  one('8.6e 质量关面板开着的页面不报错', !/^ERROR/.test(html5) && html5.includes('出片前的检查') && html5.includes('qa-go'), html5.slice(0, 200));
  St.gate = null; St.qaMode = 'save'; St.prepSaved = 1;
  D.Works.list = [d0];
  const html6 = page();
  one('8.6f 「我的作品」里有成片的，多一个「发布包」', !/^ERROR/.test(html6) && html6.includes('data-act="work-pack"') && html6.includes('发布包'), html6.slice(0, 200));
  St.pubBusy = true; const html7 = page(); St.pubBusy = false;
  one('8.6g 正在打包时按钮先灰掉', !/^ERROR/.test(html7) && /data-act="work-pack"[^>]*disabled/.test(html7) && /data-act="pack-zip" disabled/.test(html7), '');
  D.Works.list = [];
  St.draft = St.blank(); St.sel = 2; // 一份连讲解都还没有的新稿子
  const html8 = page();
  one('8.6h 没有成片的页面、正在打包的页面都不报错', !/^ERROR/.test(html8) && html8.includes('拿去发布') === false, html8.slice(0, 200));

  // 8.7 Key 体检的提示
  St.keyBuf = { llm: Object.assign({}, D.AI.cfg), video: Object.assign({}, D.Video.cfg), music: {} };
  const realCheck = D.AI.check;
  D.AI.check = async () => ({ ok: false, kind: 'key', text: 'Key 不对（或者过期了、被停用了）（Incorrect API key provided）', hint: '去服务商的控制台把 Key 重新复制一遍' });
  await St.testKeys();
  const kh = $('#keySheetBody').innerHTML;
  one('8.7a 「测试连接」说不过：哪一项不对（Key 不对）+ 怎么办，都写在面板上', St.testRes.type === 'err' && /Key 不对/.test(St.testRes.text) && St.testRes.hint && kh.includes('ks-hint') && kh.includes('怎么办') && kh.includes('重新复制'), St.testRes);
  D.AI.check = async () => ({ ok: false, kind: 'balance', text: '余额不够', hint: '去充点值' });
  await St.testKeys();
  one('8.7b 余额不够、模型不存在这些也是各说各的', St.testRes.type === 'err' && /余额/.test(St.testRes.text) && /充/.test(St.testRes.hint), St.testRes);
  D.AI.check = async () => ({ ok: true, kind: 'ok', text: '连接成功 · 模型 qwen-plus 回话了 · 320 ms', hint: '' });
  await St.testKeys();
  const kh2 = $('#keySheetBody').innerHTML;
  one('8.7c 通过了：绿字，没有「怎么办」', St.testRes.type === 'ok' && !St.testRes.hint && !kh2.includes('ks-hint') && /连接成功/.test(kh2), St.testRes);
  D.AI.check = async () => { throw new TypeError('Failed to fetch'); };
  await St.testKeys();
  one('8.7d 体检自己出了岔子（断网）：也说成一句人话', St.testRes.type === 'err' && /连不上/.test(St.testRes.text), St.testRes);
  D.AI.check = realCheck;
  one('8.7e 这一路上的提示都是大白话', toasts.concat([St.status.auto, St.status.video, St.status.pub]).filter(Boolean).every((t) => !DEV.test(t)), toasts);
  St.stopAutoClock(); St.stopClock(); clearTimeout(St.saveTimer); clearTimeout(St.autoT);
}

console.log(`\n出片自测${bad ? `有 ${bad} 项没通过` : '全部通过'}${skip ? `（另有 ${skip} 项这台机器上没法验，已如实标出）` : ''}。`);
process.exit(bad ? 1 : 0);
