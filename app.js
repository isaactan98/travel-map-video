const SHEETS = new Set(["0-0-0", "1-0-0", "1-0-1", "1-1-0", "1-1-1", "2-0-0", "2-0-1", "2-0-2", "2-0-3", "2-1-0", "2-1-1", "2-1-2", "2-1-3", "2-2-0", "2-2-1", "2-2-2", "2-2-3", "2-3-0", "2-3-1", "2-3-2", "2-3-3", "3-0-1", "3-0-2", "3-1-1", "3-1-2", "3-1-3", "3-2-1", "3-2-2", "3-2-3", "3-2-4", "3-2-5", "3-3-1", "3-3-2", "3-3-3", "3-3-4", "3-4-1", "3-4-2", "3-4-3", "3-4-4", "3-5-1", "3-5-2", "3-5-3", "3-5-4", "3-5-5", "3-6-1", "3-6-2", "3-6-3", "3-6-4", "3-6-5", "3-7-1", "3-7-2", "3-7-3", "3-7-4", "3-7-5", "4-12-5", "4-12-6", "4-12-7", "4-12-8", "4-13-5", "4-13-6", "4-13-7", "4-13-8", "4-14-5", "4-14-6", "4-14-8", "4-7-5", "4-7-6", "4-8-5", "4-8-6", "4-9-5", "4-9-6"]);
// Editor. The offline build (window.HD) embeds its files and streams 10 m satellite imagery for close-ups.
{
const HD = window.HD || null, $ = id => document.getElementById(id), KEY = 'route-film-1';
const EMB = HD?.files; // the single-file build carries its data; the hosted build fetches it
const file = n => EMB ? Promise.resolve(HD.files[n]) : fetch(n).then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return n.endsWith('.webp') ? r.blob() : r.text(); });
const image = async n => createImageBitmap(EMB ? await (await fetch(HD.files[n])).blob() : await file(n));

/* ---- interface language: English unless the browser is set to Chinese; the header button overrides it ---- */
const TEXT = {
  title: ['Travel map video', '旅程地图影片'], undo: ['Undo', '撤销'], preview: ['Preview', '预览'], canvas: ['Map animation preview', '地图动画预览'], loading: ['Loading the map…', '正在载入地图…'],
  play: ['Play', '播放'], pause: ['Pause', '暂停'], time: ['Time', '时间'], cancel: ['Cancel', '取消'], close: ['Close', '关闭'], drop: ['Drop the pin here', '把点放在这里'],
  search: ['Search for a place', '搜索地点'], hint: ['Add a country, city or coordinates', '加国家、城市，或贴坐标'], pick: ['Pick on the map', '在地图上点一个地方'], clear: ['Clear route', '清空路线'],
  settings: ['Video settings', '影片设定'], fmt: ['Shape', '画面'], sq: ['Square 1:1', '方形 1:1'], tall: ['Vertical 9:16', '直式 9:16'], wide: ['Wide 16:9', '横式 16:9'],
  speed: ['Pace', '节奏'], fast: ['Fast', '快'], normal: ['Normal', '标准'], slow: ['Slow', '慢'], lang: ['Place names in video', '影片里的地名'], zoom: ['Zoom level', '镜头远近'],
  sign: ['Your name, bottom right', '右下角署名'], signHint: ['Your IG handle, for example', '例如你的 IG 名字，留空就没有'], stats: ['Trip totals', '结尾统计'], km: ['Distance per leg', '每段公里数'],
  auto: ['Auto', '自动'], plane: ['Plane', '飞机'], car: ['Car', '开车'], train: ['Train', '火车'], ship: ['Ship', '坐船'], walk: ['Dotted line, no vehicle', '虚线，无交通工具'],
  autoIs: [m => 'Auto: ' + m.toLowerCase(), m => '自动：' + m], exportN: [n => `Export MP4 (${n} s)`, n => `导出 MP4（${n} 秒）`], addFirst: ['Add a place first', '先加一个地点'],
  modeTo: [p => `Transport to ${p}`, p => `去${p}的交通`], kms: [n => n + ' km', n => n + ' 公里'], country: ['Country', '国家'], place: ['Place', '地点'], label: ['Name shown', '显示名字'],
  up: ['Up', '上移'], down: ['Down', '下移'], again: ['Revisit', '再去'], del: ['Delete', '删除'],
  empty: ['No places yet. Search for a city or country above to set the starting point.', '还没有地点。在上面搜索一个城市或国家，它就是起点。'], pin: ['My place', '自选地点'],
  none: ['Nothing by that name. Use “Pick on the map” below, or paste coordinates from Google Maps.', '资料库没有这个名字。用下面的「在地图上点一个地方」，或贴 Google 地图的坐标。'], cityWait: ['Still loading the city list…', '城市资料还在载入…'],
  online: ['Search online for smaller places (streets, sights)', '上网找更小的地方（街区、景点）'], finding: ['Searching…', '正在找…'], noneOnline: ['Nothing found there either. Pick it on the map instead.', '也没找到。直接在地图上点吧。'], offline: ['Can’t reach OpenStreetMap. Check your connection, or pick it on the map.', '连不上 OpenStreetMap。检查网络，或直接在地图上点。'],
  drag: ['Drag the map. Pinch or scroll to zoom', '拖动地图，双指或滚轮缩放'], exporting: ['Exporting', '正在导出'], keep: ['Keep this page open and in front.', '保持这个页面在前台。'], left: [n => `Keep this page open and in front. About ${n} s left.`, n => `保持这个页面在前台，还要大约 ${n} 秒。`],
  done: ['Your video is ready', '影片好了'], info: [(f, n, m) => `${f}, ${n} s, ${m} MB`, (f, n, m) => `${f}，${n} 秒，${m} MB`], lost: [n => `. ${n} satellite tile${n > 1 ? 's' : ''} didn’t load, so those spots look softer. Export again in a few minutes.`, n => `。有 ${n} 块卫星图没载到，那几处会比较糊，过几分钟再导出一次。`],
  failed: ['Export didn’t work', '导出没成功'], codec: ['This browser can’t encode video. Try a recent Chrome, Edge or Safari.', '这个浏览器不能编码影片。用新版 Chrome、Edge 或 Safari 打开再试。'], broke: ['Encoding stopped partway. Close other tabs and try again, or make the video shorter.', '画面编码中断了。关掉其他分页再试一次，或把影片缩短。'], save: ['Save video', '保存影片'], unsaved: ['Not saved. Press Save again, or press and hold the video above.', '没有保存。再按一次，或长按上面的影片保存。'],
  noteHD: ['Close-ups use Sentinel-2 satellite imagery and need a connection. ', '近景用 Sentinel-2 卫星图，需要上网。'], noteBase: ['Closest view is about 150 km across; anything closer turns blurry. ', '这里最近拉到约 150 公里宽，再近会糊。'], noteMap: ['Map: ', '地图：'], noteRoad: ['. Car and train legs are drawn as simple curves, not real roads.', '。开车和火车画的是示意弧线，不是真实道路。'],
  noGL: ['This browser can’t open the 3D map. Try a recent Chrome or Safari.', '这个浏览器打不开 3D 地图。换新版 Chrome 或 Safari 试试。'], noMap: ['The map didn’t load. Check your connection and open the page again.', '地图没载入。检查网络后重新打开。'],
};
let ui = /^zh/i.test(navigator.language || '') ? 'zh' : 'en', status = 'loading'; try { ui = localStorage.getItem('route-film-ui') || ui; } catch { }
const tr = (k, ...a) => { const v = TEXT[k][ui === 'zh' ? 1 : 0]; return typeof v === 'function' ? v(...a) : v; };
function translate() {
  document.documentElement.lang = ui === 'zh' ? 'zh-Hans' : 'en'; document.title = tr('title');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = tr(e.dataset.t);
  for (const e of document.querySelectorAll('[data-l]')) e.ariaLabel = tr(e.dataset.l);
  for (const e of document.querySelectorAll('[data-p]')) e.placeholder = tr(e.dataset.p);
  $('ui').textContent = ui === 'zh' ? 'English' : '中文'; $('ui').lang = ui === 'zh' ? 'en' : 'zh-Hans'; $('play').ariaLabel = tr(playing ? 'pause' : 'play'); if (status) $('msgt').textContent = tr(status); note();
}
const note = () => { if (paint) $('foot').textContent = tr(HD ? 'noteHD' : 'noteBase') + tr('noteMap') + ['NASA Blue Marble', 'Natural Earth', 'GeoNames', ...(HD ? [HD.credit, '© OpenStreetMap contributors'] : [])].join(ui === 'zh' ? '、' : ', ') + tr('noteRoad'); };
$('ui').onclick = () => { ui = ui === 'zh' ? 'en' : 'zh'; try { localStorage.setItem('route-film-ui', ui); } catch { } translate(); sync(); if (!$('hits').hidden) search(); };

/* demo route; every place can be changed */
const pl = (n, zh, cc, lat, lng, kind = 'city', mode = 'auto') => ({ n, zh, cc, lat, lng, kind, mode });
const START = { stops: [pl('Singapore', '新加坡', 'SG', 1.3521, 103.8198), pl('Bangkok', '曼谷', 'TH', 13.754, 100.5014), pl('Tokyo', '东京', 'JP', 35.6895, 139.6917), pl('Kyoto', '京都', 'JP', 35.0211, 135.7538, 'city', 'train')], fmt: '1080x1080', speed: 'fast', lang: 'en', zoom: 1, sign: '', stats: true, km: true };

let P = structuredClone(START), past = [], open = -1, TL = null, paint = null, t = 0, playing = false, last = 0, dirty = true, free = null, cities = null, busy = false;
const good = o => o && Array.isArray(o.stops) && o.stops.every(s => isFinite(s.lat) && isFinite(s.lng) && s.n);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { } window.claude?.hot?.snapshot(() => P); };
const change = fn => { past.push(JSON.stringify(P)); if (past.length > 60) past.shift(); fn(P); sync(); };
const nameOf = s => s.label || (P.lang === 'zh' ? s.zh || s.n : s.n);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const flagPos = cc => { const c = paint?.db.get(cc); return c ? `background-position:-${c.i % 16 * 28}px -${(c.i / 16 | 0) * 21}px` : 'background-image:none'; };
const say = k => { status = k; $('msg').hidden = !k; $('msgt').textContent = k ? tr(k) : ''; };
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

const MODES = ['auto', 'plane', 'car', 'train', 'ship', 'walk'];
function sync() {
  save(); TL = buildTimeline(P, paint ? paint.db : new Map(), !!HD); if (TL.T && t > TL.T) t = 0; dirty = true;
  $('undo').disabled = !past.length; $('export').disabled = !paint || P.stops.length < 1; $('play').disabled = !P.stops.length;
  for (const k of ['fmt', 'speed', 'lang', 'sign']) if (document.activeElement !== $(k)) $(k).value = P[k]; $('zoom').value = P.zoom * 100; $('stats').checked = P.stats; $('km').checked = P.km;
  $('export').textContent = P.stops.length ? tr('exportN', Math.round(TL.T)) : tr('addFirst');
  $('list').innerHTML = P.stops.map((s, i) => {
    const l = i && TL.legs[i - 1], leg = l ? `<li class="leg"><i style="background:${l.color}"></i><select data-mode="${i}" id="mode${i}" aria-label="${esc(tr('modeTo', nameOf(s)))}">${MODES.map(v => `<option value="${v}"${(s.mode || 'auto') === v ? ' selected' : ''}>${v === 'auto' ? tr('autoIs', tr(l.km > 420 ? 'plane' : 'car')) : tr(v)}</option>`).join('')}</select><span>${tr('kms', Math.round(l.km).toLocaleString('en-US'))}</span></li>` : '';
    return leg + `<li class="stop"><button data-open="${i}" aria-expanded="${open === i}"><span class="flag" style="${flagPos(s.cc)}"></span>${esc(nameOf(s))}<small>${s.kind === 'country' ? tr('country') : s.kind === 'area' ? tr('place') : ''}</small></button>${open === i ? `<div class="edit"><label class="sr" for="nm${i}">${tr('label')}</label><input id="nm${i}" data-name="${i}" value="${esc(nameOf(s))}" maxlength="40"><div><button data-act="up" ${i ? '' : 'disabled'}>${tr('up')}</button><button data-act="down" ${i < P.stops.length - 1 ? '' : 'disabled'}>${tr('down')}</button><button data-act="again">${tr('again')}</button><button data-act="del">${tr('del')}</button></div></div>` : ''}</li>`;
  }).join('') || `<li style="color:var(--dim)">${tr('empty')}</li>`;
}
$('list').addEventListener('click', e => {
  const o = e.target.closest('[data-open]'), a = e.target.closest('[data-act]');
  if (o) { const i = +o.dataset.open; open = open === i ? -1 : i; sync(); if (TL.S[i] && !playing) { t = Math.min(TL.S[i].t0 + .3, TL.T); dirty = true; } $('list').querySelector(`[data-open="${i}"]`)?.focus(); }
  if (a) { const i = open, k = a.dataset.act; change(p => { const s = p.stops; if (k === 'del') { s.splice(i, 1); open = -1; } else if (k === 'again') { s.push({ ...s[i], mode: 'auto' }); open = -1; } else { const j = k === 'up' ? i - 1 : i + 1;[s[i], s[j]] = [s[j], s[i]]; open = j; } }); }
});
$('list').addEventListener('change', e => { const d = e.target.dataset; if (d.mode) change(p => { p.stops[d.mode].mode = e.target.value; }); if (d.name) { const v = e.target.value.trim(); change(p => { p.stops[d.name].label = v || undefined; }); } });
$('undo').onclick = () => { if (past.length) { P = JSON.parse(past.pop()); open = -1; sync(); } };
$('clear').onclick = () => { if (P.stops.length) change(p => { p.stops = []; open = -1; t = 0; }); $('q').focus(); };
for (const k of ['fmt', 'speed', 'lang']) $(k).onchange = e => change(p => { p[k] = e.target.value; if (k === 'fmt') fit(); });
for (const k of ['stats', 'km']) $(k).onchange = e => change(p => { p[k] = e.target.checked; });
$('zoom').onchange = e => change(p => { p.zoom = e.target.value / 100; }); $('sign').onchange = e => change(p => { p.sign = e.target.value.trim(); });

/* ---- search ---- */
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`.-]/g, ' ').trim();
const ALIAS = { kl: 'kuala lumpur', jb: 'johor bahru', melaka: 'malacca', penang: 'george town', 槟城: 'george town', 'pulau pinang': 'george town', hk: 'hong kong', bkk: 'bangkok', nyc: 'new york city', saigon: 'ho chi minh city', 北海道: 'sapporo' };
let hits = [], sel = 0;
async function parseCsv(text) { const rows = text.split('\n').slice(1), out = []; for (let i = 0; i < rows.length; i += 3000) { out.push(...rows.slice(i, i + 3000).map(cityRow)); await new Promise(r => setTimeout(r, 8)); } return out; }
const cityRow = l => { const c = l.includes('"') ? [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]) : l.split(','); return { n: c[0], cc: c[1], lat: +c[2], lng: +c[3], pop: +c[4], reg: c[5], zh: c[6] || '', k: fold(c[0]) }; };
function coords(s) { const m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/(-?\d{1,2}(?:\.\d+)?)\s*[,，\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/); return m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180 ? [+m[1], +m[2]] : null; }
function whichCountry(lat, lng) {
  let best = '', bd = .35;
  for (const c of paint.db.values()) for (const R of (c.ll ||= c.r.map(r => decodeRing(r)))) {
    let inside = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [a, b] = R[i], [d, e] = R[j]; if ((b > lat) !== (e > lat) && lng < (d - a) * (lat - b) / (e - b) + a) inside = !inside; const q = Math.hypot(a - lng, b - lat); if (q < bd) { bd = q; best = c.c; } }
    if (inside) return c.c;
  }
  return best;
}
function search() {
  const raw = $('q').value.trim(), box = $('hits'); if (!raw || !paint) { box.hidden = true; return; }
  const xy = coords(raw); hits = []; sel = 0;
  if (xy) hits = [{ n: tr('pin'), kind: 'area', lat: xy[0], lng: xy[1], cc: whichCountry(...xy), sub: xy.map(v => v.toFixed(4)).join(', '), ask: 1 }];
  else {
    const f = fold(raw), a = ALIAS[f] || f, han = /[\u3400-\u9fff]/.test(raw), out = [];
    for (const c of paint.db.values()) { const k = fold(c.n), r = han ? (c.zh === raw ? 0 : c.zh.startsWith(raw) ? 1 : 9) : k === f ? 0 : k.startsWith(f) ? 1 : k.includes(' ' + f) ? 2 : 9; if (r < 9) out.push([r, 9e9, { n: c.n, zh: c.zh, cc: c.c, lat: c.lat, lng: c.lng, kind: 'country', sub: tr('country') }]); }
    if (cities) for (const c of cities) {
      let r = 9; if (han) { if (c.zh) r = c.zh === raw ? 0 : c.zh.startsWith(raw) ? 1 : c.zh.includes(raw) ? 3 : 9; if (r === 9 && a !== f && c.k === a) r = 0; } else r = c.k === a ? 0 : c.k.startsWith(a) ? 1 : c.k.includes(' ' + a) ? 2 : 9;
      if (r < 9) out.push([r, c.pop, c]);
    }
    out.sort((p, q) => (p[0] > 1) - (q[0] > 1) || (q[1] * (q[0] ? 1 : 12)) - (p[1] * (p[0] ? 1 : 12)));
    hits = out.slice(0, 12).map(o => { const c = o[2]; return c.kind ? c : { n: c.n === 'Malacca' ? 'Melaka' : c.n, zh: c.zh, cc: c.cc, lat: c.lat, lng: c.lng, kind: 'city', sub: [c.reg !== c.n ? c.reg : '', (ui === 'zh' ? paint.db.get(c.cc)?.zh : paint.db.get(c.cc)?.n) || c.cc].filter((v, i, a) => v && a.indexOf(v) === i).join(ui === 'zh' ? '，' : ', ') }; });
  }
  box.hidden = false;
  box.innerHTML = hits.map((h, i) => `<button data-hit="${i}" class="${i === sel ? 'on' : ''}"><span class="flag" style="${flagPos(h.cc)}"></span><span>${esc(ui === 'zh' && h.zh && h.zh !== h.n ? h.n + ' ' + h.zh : h.n)}<small>${esc(h.sub)}</small></span></button>`).join('') + (hits.length ? '' : `<p>${tr(cities ? 'none' : 'cityWait')}</p>`) + (HD && !xy ? `<button data-net="1"><span>${tr('online')}<small>OpenStreetMap</small></span></button>` : '');
}
let lastNet = 0;
async function net() { if (Date.now() - lastNet < 1100) return; lastNet = Date.now(); const box = $('hits'); box.innerHTML = `<p>${tr('finding')}</p>`; try { const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&accept-language=en&q=' + encodeURIComponent($('q').value))).json(); hits = r.map(o => ({ n: o.name || o.display_name.split(',')[0], cc: (o.address?.country_code || '').toUpperCase(), lat: +o.lat, lng: +o.lon, kind: 'area', sub: o.display_name })); box.innerHTML = hits.map((h, i) => `<button data-hit="${i}"><span class="flag" style="${flagPos(h.cc)}"></span><span>${esc(h.n)}<small>${esc(h.sub)}</small></span></button>`).join('') || `<p>${tr('noneOnline')}</p>`; } catch { box.innerHTML = `<p>${tr('offline')}</p>`; } }
function addHit(h) { const { sub, ask, ...s } = h; /* a pin gets its name in the list, straight after it lands */ change(p => { p.stops.push({ ...s, zh: s.zh || '', mode: 'auto' }); open = ask ? p.stops.length - 1 : -1; }); $('q').value = ''; $('hits').hidden = true; const S = TL.S[TL.S.length - 1]; if (!playing) t = S.t0 + .4; dirty = true; if (ask) { const e = $('nm' + open); e.focus(); e.select(); } }
$('q').oninput = search; $('q').onfocus = search;
$('q').onkeydown = e => { if (e.key === 'Escape') $('hits').hidden = true; if (e.key === 'Enter' && hits[sel] && !$('hits').hidden) { e.preventDefault(); addHit(hits[sel]); } if (/^Arrow(Up|Down)$/.test(e.key) && hits.length) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; [...$('hits').children].forEach((b, i) => { b.classList.toggle('on', i === sel); if (i === sel) b.scrollIntoView({ block: 'nearest' }); }); } };
$('hits').onclick = e => { const b = e.target.closest('button'); if (!b) return; b.dataset.net ? net() : addHit(hits[b.dataset.hit]); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#find')) $('hits').hidden = true; });

/* ---- pin on the map ---- */
function picking(on) { free = null; if (on) { stop(); const S = TL.S[TL.S.length - 1]; free = { c: S ? S.v : toVec(103.8, 1.5), w: S ? clamp(S.w * 1.3, 260, 2500) : 2500, p: 0 }; } $('aim').hidden = !on; $('pickbar').hidden = !on; $('pickbar').style.display = on ? 'flex' : 'none'; $('bar').style.display = on ? 'none' : ''; say(on ? 'drag' : ''); dirty = true; }
$('pick').onclick = () => { picking(!free); if (free) $('stage').scrollIntoView({ block: 'nearest' }); }; $('pickno').onclick = () => picking(false);
$('pickok').onclick = () => { const [lng, lat] = toLL(free.c); picking(false); addHit({ n: tr('pin'), kind: 'area', lat, lng, cc: whichCountry(lat, lng), ask: 1 }); };
const cv = $('cv'), ptr = new Map(); let pinch = 0, cam = null;
const zoomBy = k => { free.w = clamp(free.w * k, HD ? 6 : 60, 14000); dirty = true; };
cv.onpointerdown = e => { if (!free) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); pinch = 0; };
cv.onpointermove = e => {
  if (!free || !ptr.has(e.pointerId)) return; const [x, y] = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size > 1) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(pinch / d); pinch = d; return; }
  const s = free.w / KM / Math.min(cv.clientWidth, cv.clientHeight) / RAD, [lng, lat] = toLL(free.c); free.c = toVec(lng - (e.clientX - x) * s / Math.cos(lat * RAD), clamp(lat + (e.clientY - y) * s, -78, 78)); dirty = true;
};
cv.onpointerup = cv.onpointercancel = e => { ptr.delete(e.pointerId); pinch = 0; };
cv.addEventListener('wheel', e => { if (free) { e.preventDefault(); zoomBy(Math.exp(e.deltaY * .0015)); } }, { passive: false });

/* ---- playback ---- */
const x = cv.getContext('2d');
const LITE = matchMedia('(pointer:coarse)').matches, STEPS = [720, 540, 420]; let step = LITE ? 1 : 0, slow = 0, ahead = 0, turns = [];
const gate = size => new Promise(r => turns.push([size > 256 ? 4 : 1, r])), release = all => { let n = all ? 1e9 : 4; while (turns.length && n > 0) { const [c, r] = turns.shift(); n -= c; r(); } };
function lite(on) { if (!LITE || !paint) return; paint.g.lite = on; paint.g.fast = on && playing; paint.soft = on && playing ? 0 : 1; for (const s of Object.values(paint.g.sets)) s.gate = on ? gate : null; if (!on) release(true); }
function fit() { const [w, h] = P.fmt.split('x').map(Number), k = Math.min(1, STEPS[playing ? step : 0] / Math.min(w, h)), W = Math.round(w * k), H = Math.round(h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } dirty = true; }
function stop() { playing = false; $('pic').setAttribute('d', 'M4 2l13 8-13 8z'); $('play').ariaLabel = tr('play'); }
$('play').onclick = () => { if (playing) return stop(); if (t >= TL.T - .05) t = 0; playing = true; last = 0; $('pic').setAttribute('d', 'M4 2h4v16H4zM12 2h4v16h-4z'); $('play').ariaLabel = tr('pause'); };
$('seek').oninput = e => { stop(); t = e.target.value / 1000 * TL.T; dirty = true; };
const fit2 = () => { const d = dirty, w = cv.width; fit(); dirty = d || cv.width !== w; };
function pace(ms) { if (!LITE) return; if (ms > 38) { if (++slow > 10 && step < STEPS.length - 1) { step++; slow = 0; } } else { slow = Math.max(0, slow - .5); } }
function loop(now) {
  requestAnimationFrame(loop); if (busy || !paint) return;
  release(); if (LITE) { lite(true); fit2(); }
  if (playing) { if (last) { t += Math.min(.1, (now - last) / 1000); pace(now - last); } last = now; dirty = true; if (t >= TL.T) { t = TL.T; stop(); } if (now - ahead > 280) { ahead = now; for (const d of [.7, 1.5]) { const v = viewAt(TL, Math.min(t + d, TL.T)); paint.g.needed(camera(v, cv.width, cv.height), v.w < 1800 ? 1 : 0); } } }
  if (!dirty) return; dirty = false;
  const V = free || (TL.S.length ? null : { c: toVec(108, 14), w: 15500, p: 0 });
  cam = paint.frame(x, TL, t, P, cv.width, cv.height, V && { ...V, c: V.c });
  $('seek').value = TL.T ? t / TL.T * 1000 : 0; $('time').textContent = clock(t) + ' / ' + clock(TL.T);
}

/* ---- export ---- */
let film = null, cancel = false;
async function pickCodec(w, h) { if (!('VideoEncoder' in window)) return null; for (const c of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.640032', 'vp09.00.40.08']) for (const extra of [{ hardwareAcceleration: 'prefer-hardware' }, {}]) { const q = { codec: c, width: w, height: h, bitrate: 12e6, framerate: 30, ...extra }; if (c[0] === 'a') q.avc = { format: 'avc' }; try { if ((await VideoEncoder.isConfigSupported(q)).supported) return q; } catch { } } return null; }
async function render(onProgress) { lite(false); return film1(onProgress); }
async function film1(onProgress) {
  const [w, h] = P.fmt.split('x').map(Number), cfg = await pickCodec(w, h); if (!cfg) throw new Error('codec');
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), n = Math.ceil(TL.T * 30), target = new Mp4Muxer.ArrayBufferTarget();
  const mux = new Mp4Muxer.Muxer({ target, video: { codec: cfg.codec[0] === 'a' ? 'avc' : 'vp9', width: w, height: h, frameRate: 30 }, fastStart: 'in-memory' }); let bad = null;
  const enc = new VideoEncoder({ output: (k, m) => mux.addVideoChunk(k, m), error: e => { bad = e; } }); enc.configure(cfg);
  try {
    for (let i = 0; i < n; i++) {
      if (cancel) return null; if (bad) throw bad; const s = i / 30;
      await tilesFor(s, w, h); paint.frame(g, TL, s, P, w, h);
      const f = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / 30), duration: 33333 }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      onProgress((i + 1) / n); while (enc.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 4)); if (i % 2) await new Promise(r => setTimeout(r));
    }
    await enc.flush(); mux.finalize();
  } finally { if (enc.state !== 'closed') enc.close(); }
  return new Blob([target.buffer], { type: 'video/mp4' });
}
async function tilesFor(s, w, h) { const c = camera(viewAt(TL, s), w, h), v = viewAt(TL, s).w, sat = v < 2600 ? 1 : 0; const p = paint.g.needed(c, sat); if (p.length) await Promise.race([Promise.all(p), new Promise(r => setTimeout(r, HD ? 60000 : 12000))]); }
const D = { t: s => $('dt').textContent = s, p: s => $('dp').textContent = s };
$('export').onclick = async () => {
  stop(); if (free) picking(false); busy = true; cancel = false; film = null; lost.clear(); streak = resume = 0; if (HD) { const d = paint.g.sets.sat; d.dead.clear(); d.miss = {}; } $('dlg').showModal(); $('pg').hidden = false; $('pg').value = 0; $('vid').hidden = $('ds').hidden = true; $('dx').textContent = tr('cancel'); D.t(tr('exporting')); D.p(tr('keep'));
  try {
    const t0 = performance.now(); film = await render(v => { $('pg').value = v; if (v > .08) D.p(tr('left', Math.max(1, Math.ceil((performance.now() - t0) / v * (1 - v) / 1000)))); });
    if (film) { D.t(tr('done')); D.p(tr('info', P.fmt.replace('x', ' × '), Math.round(TL.T), (film.size / 1e6).toFixed(1)) + (lost.size ? tr('lost', lost.size) : '')); $('pg').hidden = true; const v = $('vid'); if (v.src) URL.revokeObjectURL(v.src); v.src = URL.createObjectURL(film); v.hidden = false; v.play().catch(() => { }); $('ds').hidden = false; $('dx').textContent = tr('close'); }
  } catch (e) { console.error(e); $('pg').hidden = true; $('dx').textContent = tr('close'); D.t(tr('failed')); D.p(tr(e.message === 'codec' ? 'codec' : 'broke')); }
  busy = false; dirty = true;
};
$('dx').onclick = () => { cancel = true; $('vid').pause(); $('dlg').close(); }; $('dlg').oncancel = () => { cancel = true; };
$('ds').onclick = async () => {
  const filename = 'route-' + P.fmt + '.mp4', dl = window.claude?.use ? await window.claude.use('downloads') : null;
  if (dl) { try { await dl.save({ filename, data: film }); } catch { D.p(tr('unsaved')); } }
  else { const a = document.createElement('a'); a.href = $('vid').src; a.download = filename; document.body.append(a); a.click(); a.remove(); }
};

/* ---- satellite tiles: a free shared server that rate-limits, so queue politely and back off ---- */
const queue = [], lost = new Set(); let active = 0, pauseUntil = 0, streak = 0, resume = 0; // after a run of failures, rest a minute instead of hanging
const slot = () => new Promise(r => { queue.push(r); pump(); }), pump = () => { while (active < 8 && queue.length) { active++; queue.shift()(); } }, wait = ms => new Promise(r => setTimeout(r, ms));
async function satTile(z, a, b) {
  if (z < 4) return null;
  await slot();
  try {
    for (let i = 0; i < 5 && performance.now() > resume; i++) {
      while (performance.now() < pauseUntil) await wait(200);
      try {
        const r = await fetch(HD.tiles.replace('{z}', z).replace('{y}', b).replace('{x}', a));
        if (r.ok && /image/.test(r.headers.get('content-type') || '')) { const b = await createImageBitmap(await r.blob()); streak = 0; return b; }
        if (r.status === 404) return null;
      } catch { }
      if (++streak > 40) { streak = 0; resume = performance.now() + 60000; pauseUntil = 0; break; } const back = 600 * 2 ** i; pauseUntil = Math.max(pauseUntil, performance.now() + back * .5); await wait(back * (.5 + Math.random() * .5));
    }
  } finally { active--; pump(); }
  lost.add(z + '/' + a + '/' + b); return null;
}

/* ---- boot ---- */
async function start(saved) {
  let old = saved; if (!good(old)) try { old = JSON.parse(localStorage.getItem(KEY)); } catch { } if (good(old)) P = { ...START, ...old };
  fit(); translate(); sync();
  try {
    const /* 4096 px sheets are 64 MB each once decoded, so keep only a few and free them when nobody is cropping from them */
      sheets = new Map(), room = matchMedia('(pointer:coarse)').matches ? 3 : 6, crop = async (k, ...a) => {
      let e = sheets.get(k); if (!e) e = { p: image('t/' + k + '.webp'), n: 0 }; sheets.delete(k); sheets.set(k, e); e.n++;
      try { return await createImageBitmap(await e.p, ...a); } catch (x) { sheets.delete(k); throw x; } finally { e.n--; for (const [q, v] of sheets) { if (sheets.size <= room) break; if (!v.n) { sheets.delete(q); v.p.then(b => b.close(), () => { }); } } }
    };
    const ok = (z, a, b) => { const s = Math.max(0, z - 2); return (!EMB || s < 2) && SHEETS.has(`${s}-${a >> (z - s)}-${b >> (z - s)}`); };
    const base = { size: 1024, max: EMB ? 3 : 6, liteMax: HD ? 3 : 5, cap: LITE ? 20 : 26, grade: [.8, 1.13, 1.0, 1], has: ok, load: async (z, a, b) => { const s = Math.max(0, z - 2), k = z - s, n = 4096 >> k, m = 2 ** k; return crop(`${s}-${a >> k}-${b >> k}`, a % m * n, b % m * n, n, n, n === 1024 ? {} : { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' }); } };
    const src = { base };
    if (HD) src.sat = { size: 256, max: 14, cap: LITE ? 260 : 420, grade: [.86, 1.12, 1.1, .5], has: () => true, load: satTile };
    const [cs, fl] = await Promise.all([file('countries.json'), image('flags.webp')]), globe = new Globe(src);
    for (const s of Object.values(globe.sets)) s.onload = () => { dirty = true; };
    paint = new Painter(globe, typeof cs === 'string' ? JSON.parse(cs) : cs, fl); if (HD) { paint.credit = HD.credit; if (EMB) document.head.insertAdjacentHTML('beforeend', `<style>.flag{background-image:url(${HD.files['flags.webp']})}</style>`); }
    sync(); if (TL.S.length) t = Math.min(2.4 * TL.k, TL.T);
    await Promise.race([globe.sets.base.request(0, 0, 0), new Promise(r => setTimeout(r, 9000))]); await Promise.race([Promise.all([600, 700].map(w => document.fonts.load(w + ' 20px Inter'))), new Promise(r => setTimeout(r, 4000))]).catch(() => { }); dirty = true; say('');
    note();
    requestAnimationFrame(loop); window.__film = { get P() { return P; }, set P(v) { P = v; fit(); sync(); }, get TL() { return TL; }, paint, tilesFor, render, busy: v => { busy = v; }, sync };
    file('cities.csv').then(async s => { cities = await parseCsv(s); if ($('q').value) search(); }).catch(() => { cities = []; });
  } catch (e) { console.error(e); say(e.message === 'webgl' ? 'noGL' : 'noMap'); }
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
