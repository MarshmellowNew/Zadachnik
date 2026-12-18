'use strict';
// Данные: progress.json пишет ученик (его репозиторий), feedback.json пишет наставник (репозиторий приложения).
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('z_' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('z_' + k, JSON.stringify(v)); } catch {} }
};
let cfg = store.get('cfg', null), course, tab = 'main', openLesson = null;
let progress = { studied: {}, submissions: {}, done: {} }, feedback = { reviews: {} };

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 8000); }

// ---------- иконки (SVG) ----------
const PATHS = {
  now: '<circle cx="12" cy="12" r="8.5"/><path d="M10.2 8.8l5 3.2-5 3.2z"/>',
  map: '<rect x="3.5" y="4" width="17" height="6" rx="3"/><rect x="3.5" y="14" width="17" height="6" rx="3"/>',
  results: '<path d="M12 3.8l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.8 5.4-.7z"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.5 2.5 4.9-5.2"/>',
  tasks: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  setup: '<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.6"/><circle cx="8" cy="16" r="2.6"/>',
  lock: '<rect x="6" y="10.5" width="12" height="9" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  wait: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  rework: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M17.5 3.5V7.2h-3.7"/>',
  road: '<circle cx="6" cy="18" r="2.4"/><circle cx="18" cy="6" r="2.4"/><path d="M8.4 18H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h5.6"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  g0: '<path d="M4 18l5-9 4 6 3-4 4 7z"/>', g1: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 12h6M12 9v6"/>',
  g2: '<path d="M12 4l7 4v8l-7 4-7-4V8z"/><path d="M5 8l7 4 7-4M12 12v8"/>', g3: '<path d="M5 12h4l2-5 2 10 2-5h4"/>',
  g4: '<path d="M6 7h12M6 12h12M6 17h7"/>', g5: '<path d="M12 4l2.2 4.8 5.3.6-3.9 3.6 1.1 5.2L12 15.6 7.3 18.2l1.1-5.2L4.5 9.4l5.3-.6z"/>'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;


// ---------- словарик ----------
const GLOSS = [
  [/узл\p{L}*|node\p{L}*/iu, 'Узел (Node)', 'Кирпичик игры в Godot с одной задачей: показать картинку, играть звук, двигаться. Из узлов собирают дерево.'],
  [/сцен\p{L}*/iu, 'Сцена', 'Сохранённое дерево узлов: герой, враг, уровень. Файл с расширением .tscn.'],
  [/скрипт\p{L}*/iu, 'Скрипт', 'Файл с кодом, который оживляет узел.'],
  [/метод\p{L}*/iu, 'Метод', 'Именованный блок команд. Написал один раз, вызываешь по имени сколько угодно раз.'],
  [/класс\p{L}*/iu, 'Класс', 'Чертёж объекта: что он умеет (методы) и что знает (поля).'],
  [/переменн\p{L}*/iu, 'Переменная', 'Коробка с именем, в которой лежит значение, например число очков.'],
  [/\bvoid\b/, 'void', 'Слово значит: метод что-то делает, но ответа не возвращает.'],
  [/\bdelta\b/, 'delta', 'Сколько секунд прошло с прошлого кадра. С ней скорость не зависит от мощности компьютера.'],
  [/Build/, 'Build', 'Кнопка-молоток в Godot. Она собирает твой код. Нажимай после каждого изменения в C#.'],
  [/Inspector/, 'Inspector', 'Панель справа с настройками выбранного узла: позиция, поворот, цвет.'],
  [/Output/, 'Output', 'Панель внизу Godot. Сюда приходят надписи из GD.Print и ошибки.'],
  [/Viewport/, 'Viewport', 'Большое окно по центру редактора, где ты видишь и двигаешь свою сцену.'],
  [/FileSystem/, 'FileSystem', 'Панель с файлами проекта в левом нижнем углу.'],
  [/Commit/i, 'Commit', 'Сохранение изменений в истории проекта в GitHub Desktop. Как «точка сохранения» в игре.'],
  [/Push origin|Push/, 'Push', 'Отправка сохранённых изменений на GitHub, чтобы их увидел наставник.'],
  [/репозитори\p{L}*/iu, 'Репозиторий', 'Папка проекта на GitHub вместе с историей изменений.'],
  [/GD\.Print/, 'GD.Print', 'Команда, которая пишет надпись в панель Output. Удобно, чтобы проверить, что код работает.'],
  [/Position/, 'Position', 'Положение узла: x вправо, y вниз.'],
  [/Modulate/, 'Modulate', 'Цвет, которым «закрашивается» узел.'],
  [/Instantiate/i, 'Instantiate', 'Поставить копию готовой сцены внутрь другой сцены.'],
  [/\bawait\b/, 'await', 'Подожди, пока дело закончится, но не замораживай игру.'],
  [/\bF5\b/, 'F5', 'Клавиша запуска игры в Godot.'],
];
function gl(html) {
  const used = new Set();
  return html.replace(/(<[^>]*>)|([^<]+)/g, (m, tag, text) => tag ? tag : text.replace(/\p{L}[\p{L}\d._]*/gu, w => {
    const i = GLOSS.findIndex(g => g[0].test(w) && new RegExp('^(?:' + g[0].source + ')$', g[0].flags).test(w));
    if (i < 0 || used.has(i)) return w; used.add(i);
    return `<span class="gl" data-gl="${i}">${w}</span>`; }));
}
function showGloss(i) { const g = GLOSS[i]; toast(g[1] + ': ' + g[2]); }

// ---------- GitHub ----------
const FILE = { progress: () => [cfg.progressRepo, 'progress.json'], feedback: () => [cfg.appRepo, 'feedback.json'] };
const toB64 = s => btoa(Array.from(new TextEncoder().encode(s), b => String.fromCharCode(b)).join(''));
const fromB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function api(repo, path, opts = {}) {
  return fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    ...opts, cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token }
  });
}
async function readRemote(kind) {
  const [repo, path] = FILE[kind]();
  const r = await api(repo, path);
  if (r.status === 404) return { data: {}, sha: undefined };
  if (!r.ok) throw new Error(r.status === 401 ? 'Ключ не подходит или истёк' : 'Ошибка GitHub ' + r.status);
  const j = await r.json();
  return { data: JSON.parse(fromB64(j.content)), sha: j.sha };
}
const normalize = () => {
  progress = { studied: {}, submissions: {}, done: {}, ...progress };
  feedback = { reviews: {}, ...feedback };
};
async function load() {
  if (cfg.role === 'demo') {
    progress = store.get('demo_progress', {}); feedback = store.get('demo_feedback', {});
  } else {
    progress = store.get('cache_progress', {}); feedback = store.get('cache_feedback', {});
    try {
      const [p, f] = await Promise.all([readRemote('progress'), readRemote('feedback')]);
      progress = p.data; feedback = f.data;
      store.set('cache_progress', progress); store.set('cache_feedback', feedback);
    } catch (e) { toast('Показаны сохранённые данные. ' + e.message); }
  }
  normalize();
}
async function wipe(id) {
  const l = course.lessons.find(x => x.id === id); if (!l) return;
  await save('progress', p => { for (const k of ['submissions', 'steps', 'help']) if (p[k]) delete p[k][id];
    for (const tid of l.topics) { delete (p.done || {})[tid]; } });
  if (cfg.role !== 'student') await save('feedback', f => { if (f.reviews) delete f.reviews[id]; if (f.help) delete f.help[id]; });
}
async function wipeAll() {
  const clear = o => { for (const k of Object.keys(o)) delete o[k]; };
  await save('progress', clear); await save('feedback', clear);
  if (cfg.role === 'demo') { store.set('demo_progress', {}); store.set('demo_feedback', {}); }
  progress = {}; feedback = {}; normalize();
}
let queue = Promise.resolve();
// «Зашёл в приложение»: не чаще раза в 30 минут
function ping() {
  if (!cfg || cfg.role === 'mentor') return;
  const a = (progress.activity || []).slice(-1)[0];
  if (a && Date.now() - new Date(a.t) < 30 * 60 * 1000) return;
  save('progress', () => {}, ['open']);
}
// Берём свежий файл, меняем и записываем обратно. Записи идут строго по очереди.
const today = () => new Date().toLocaleDateString('sv');
function save(kind, change, ev) {
  if (kind === 'progress' && cfg.role !== 'mentor') { const c = change; change = p => { c(p); const d = today(); p.days ||= []; if (!p.days.includes(d)) p.days.push(d);
    if (ev) { const L = p.log ||= {}, c = { open: 'v', step: 's', topic: 't', done: 'e', submit: 'u', help: 'h', repeat: 't' }[ev[0]]; if (c && !(L[d] || '').includes(c)) L[d] = (L[d] || '') + c; }
    if (ev) { const a = p.activity ||= []; a.push({ t: new Date().toISOString(), k: ev[0], id: ev[1] || '' }); if (a.length > 60) a.splice(0, a.length - 60); } }; }
  const job = queue.then(async () => {
    if (cfg.role === 'demo') {
      const data = kind === 'progress' ? progress : feedback;
      change(data); store.set('demo_' + kind, data); return;
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const { data, sha } = await readRemote(kind);
      const full = kind === 'progress' ? { studied: {}, submissions: {}, done: {}, ...data } : { reviews: {}, ...data };
      change(full);
      const [repo, path] = FILE[kind]();
      const r = await api(repo, path, { method: 'PUT', body: JSON.stringify({ message: 'Задачник: ' + path, content: toB64(JSON.stringify(full, null, 1)), sha }) });
      if (r.ok) { if (kind === 'progress') progress = full; else feedback = full; store.set('cache_' + kind, full); return; }
      if (r.status !== 409 && r.status !== 422) throw new Error('Не удалось записать (' + r.status + '). Проверь ключ и имя репозитория.');
    }
    throw new Error('Не удалось записать, попробуй ещё раз.');
  });
  queue = job.catch(() => {});
  return job.then(() => true, e => { toast(e.message || 'Нет связи'); return false; });
}

// ---------- логика курса ----------
const topic = id => course.topics[id];
const isStudied = id => id in progress.studied ? !!progress.studied[id] : course.passed.includes(id);
const missing = l => l.topics.filter(id => !isStudied(id));
function state(l) {
  const s = progress.submissions[l.id], r = feedback.reviews[l.id];
  if (s && (!r || s.date > r.submissionDate)) return 'wait';
  if (r) return r.status === 'accepted' ? 'done' : 'rework';
  return 'new';
}
const badge = (n, text) => `<span class="badge ${n}">${icon(n)}${text}</span>`;
const LABEL = { wait: badge('wait', 'На проверке'), done: badge('check', 'Принято'), rework: badge('rework', 'Доработать'), new: '' };
// Темы, которые наставник попросил повторить и которые ещё не отмечены заново.
function toRepeat() {
  const out = new Set();
  for (const r of Object.values(feedback.reviews))
    for (const id of r.repeat || [])
      if (topic(id) && !(progress.studied[id] > r.date)) out.add(id);
  return [...out];
}
const linkify = s => esc(s).replace(/https:\/\/[^\s<]+[^\s<.,]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
const link = id => `<a href="${esc(topic(id).url)}" target="_blank" rel="noopener">${esc(topic(id).title)}</a>`;
const academy = id => course.passed.includes(id) && !(id in progress.studied);
const topicRow = (id, canMark) => `<div class="row">
  <input type="checkbox" data-topic="${esc(id)}" aria-label="Изучено" ${isStudied(id) ? 'checked' : ''} ${canMark ? '' : 'disabled'}><span class="grow">${link(id)}</span>${academy(id) ? '<span class="badge">в академии</span>' : ''}</div>`;
const isStudent = () => cfg.role !== 'mentor';
const openTasks = new Set();
const taskDone = id => !!progress.done[id];
function taskHtml(id) {
  const t = topic(id);
  if (!t.task || !isStudied(id)) return '';
  const steps = t.steps ? `<h5>Шаги</h5><ol>${t.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '';
  const task = t.steps ? `<p><b>Цель.</b> ${esc(t.task)}</p>` : `<p><b>Задание.</b> ${esc(t.task)}</p>`;
  const mistakes = t.mistakes ? `<h5>Частые ошибки</h5><ul>${t.mistakes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  return `<details class="task" data-task="${esc(id)}" ${openTasks.has(id) ? 'open' : ''}>
    <summary><span>${esc(t.title)}</span>${taskDone(id) ? badge('check', 'Сделано') : ''}</summary>
    ${t.explain ? `<p>${esc(t.explain)}</p>` : ''}
    <h5>Главное</h5><ul>${t.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
    ${t.code ? `<h5>Пример</h5><pre><code>${esc(t.code)}</code></pre>` : ''}
    ${task}${steps}${mistakes}
    <p class="muted">Готово, когда: ${esc(t.check)}</p>
    ${isStudent() ? `<label class="row"><input type="checkbox" data-done="${esc(id)}" ${taskDone(id) ? 'checked' : ''}>Упражнение сделано</label>` : ''}</details>`;
}
const topicBlock = (id, canMark) => topicRow(id, canMark) + taskHtml(id);
function viewTasks() {
  const ids = Object.keys(course.topics).filter(id => course.topics[id].task && isStudied(id));
  // порядок как в учебнике: по урокам
  const ordered = course.lessons.flatMap(l => l.topics).filter(id => ids.includes(id));
  const n = ordered.filter(taskDone).length;
  return `<div class="card"><div class="split"><span>Упражнений сделано</span><b>${n} из ${ordered.length}</b></div><progress value="${n}" max="${ordered.length || 1}"></progress></div>`
    + ordered.map(id => `<div class="card">${link(id)}${taskHtml(id)}</div>`).join('');
}
const number = l => course.lessons.indexOf(l) + 1;
// Следующий урок открывается после предыдущего. "unlock" в curriculum.json: "sent" или "accepted".
function unlocked(l) {
  const prev = course.lessons[number(l) - 2];
  if (!isStudent() || !prev || state(l) !== 'new') return true;
  return course.unlock === 'accepted' ? state(prev) === 'done' : state(prev) !== 'new';
}
const lessonRow = l => `<button class="row item" data-open="${l.id}" ${unlocked(l) ? '' : 'disabled'}><span class="num ${state(l)}">${number(l)}</span>
  <span class="grow">${esc(l.title)}</span>${unlocked(l) ? LABEL[state(l)] : icon('lock')}</button>`;

function reviewHtml(l) {
  const r = feedback.reviews[l.id];
  if (!r) return '';
  return `<div class="card"><h3>Ответ наставника: ${r.status === 'accepted' ? 'принято' : 'доработать'}, оценка ${esc(r.grade)}</h3>
    <div class="quote">${esc(r.comment || 'Без комментария')}</div></div>`;
}

// ---------- экраны ----------
const CAL = { s: ['#4aa3ff', 'шаг урока'], t: ['#bf7bff', 'тема изучена'], e: ['#30d158', 'упражнение'], u: ['#ffb340', 'урок сдан'] };
function calendar() {
  const log = progress.log || {}, days = new Set(progress.days || []);
  const now = new Date(); now.setHours(12, 0, 0, 0);
  const start = new Date(now); start.setDate(start.getDate() - ((now.getDay() + 6) % 7) - 28);
  let cells = '';
  for (let i = 0; i < 35; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = d.toLocaleDateString('sv'), future = d > now, kinds = Object.keys(CAL).filter(k => (log[key] || '').includes(k));
    let st = '', cls = 'cal';
    if (kinds.length) { const w = 100 / kinds.length; st = ` style="background:linear-gradient(135deg,${kinds.map((k, j) => `${CAL[k][0]} ${j * w}% ${(j + 1) * w}%`).join(',')})"`; cls += ' on'; }
    else if (days.has(key) || (log[key] || '')) cls += ' seen';
    if (future) cls += ' fut';
    if (key === today()) cls += ' now';
    cells += `<i class="${cls}"${st} title="${key}"></i>`;
  }
  return `<div class="calgrid">${cells}</div><div class="callegend">${Object.values(CAL).map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`;
}
function streak() {
  const days = new Set(progress.days || []); let n = 0; const d = new Date();
  if (!days.has(d.toLocaleDateString('sv'))) d.setDate(d.getDate() - 1);
  while (days.has(d.toLocaleDateString('sv'))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function awards() {
  const L = course.lessons, done = L.filter(l => state(l) === 'done').length;
  const steps = Object.values(progress.steps || {}).reduce((a, x) => a + x.length, 0);
  const blocks = [...new Set(L.map(l => l.block))].filter(b => L.filter(l => l.block === b).every(l => state(l) === 'done')).length;
  const st = streak();
  return [[done >= 1, 'Первый принятый урок'], [done >= 5, '5 уроков принято'], [blocks >= 1, 'Блок пройден'],
    [steps >= 50, '50 шагов сделано'], [st >= 3, '3 дня подряд'], [st >= 7, 'Неделя подряд'], [done >= 20, '20 уроков принято']];
}
function viewNext() {
  const all = course.lessons, repeat = toRepeat();
  const rework = all.filter(l => state(l) === 'rework');
  const next = all.find(l => state(l) === 'new');
  const done = all.filter(l => state(l) === 'done').length;
  let h = `<div class="card" data-tour="progress"><div class="split"><span>Принято уроков</span><b>${done} из ${all.length}</b></div><progress value="${done}" max="${all.length}"></progress></div>`;
  const st = streak(), aw = awards();
  h += `<div class="card" data-tour="streak"><div class="split"><span>Дни занятий</span><b>${st ? 'подряд: ' + st : ''}</b></div>${calendar()}
    <div class="chips" style="margin:8px 0 0">${aw.map(([ok, t]) => `<span class="chip ${ok ? 'on award' : ''}">${ok ? '' : icon('lock')}${esc(t)}</span>`).join('')}</div></div>`;
  if (!done) h += `<p class="muted">Твоя игра - ${esc(course.game)}</p>`;
  if (rework.length) h += `<h2>Нужно доработать</h2><div class="card list">${rework.map(lessonRow).join('')}</div>`;
  if (repeat.length) h += `<h2>Повтори</h2><div class="card list">${repeat.map(id =>
    `<div class="row"><span class="grow">${link(id)}</span><button class="btn alt" data-repeat="${esc(id)}">Повторил</button></div>`).join('')}</div>`;
  if (next) {
    const open = unlocked(next);
    h += `<h2>Следующий урок</h2><div class="card" data-tour="next"><div class="muted">${esc(next.block)} · урок ${number(next)}</div><h3>${esc(next.title)}</h3>
      <div class="muted">${esc(next.adds)}</div>
      ${open ? `<button class="btn" data-open="${next.id}">Открыть</button>` : '<div class="muted">Откроется, когда наставник примет прошлый урок.</div>'}</div>`;
  } else if (!rework.length) h += '<div class="card">Все уроки отправлены. Отличная работа!</div>';
  return h;
}
function viewMap() {
  const blocks = [...new Set(course.lessons.map(l => l.block))];
  const current = course.lessons.find(l => state(l) === 'new')?.block;
  return blocks.map(b => {
    const list = course.lessons.filter(l => l.block === b);
    const n = list.filter(l => state(l) === 'done').length;
    const open = openBlocks.has(b) ? openBlocks.get(b) : b === current;
    return `<div class="card" data-tour="blk"><details data-block="${esc(b)}" ${open ? 'open' : ''}><summary><span>${esc(b)}</span><span class="muted">${n}/${list.length}</span></summary>
      <div class="list">${list.map(lessonRow).join('')}</div></details></div>`;
  }).join('');
}
const openBlocks = new Map();
function media(m) {
  const v = /\.(mp4|webm)$/i.test(m.src);
  const el = v ? `<video src="${esc(m.src)}" controls muted loop playsinline preload="metadata"></video>`
    : `<img src="${esc(m.src)}" alt="${esc(m.caption || '')}" loading="lazy">`;
  return `<figure class="media" onerror="this.classList.add('missing')">${el}${m.caption ? `<figcaption>${esc(m.caption)}</figcaption>` : ''}</figure>`;
}
function helpHtml(l) {
  const q = (progress.help || {})[l.id], a = (feedback.help || {})[l.id];
  const sd = new Set((progress.steps || {})[l.id] || []);
  const first = Math.max(0, l.steps.findIndex((_, i) => !sd.has(i)));
  const answer = q && a && a.forDate === q.date ? `<div class="quote"><b>Ответ наставника:</b> ${esc(a.answer)}</div>` : '';
  const wait = q && !answer ? `<p class="muted">Вопрос отправлен: «${esc(q.text)}». Наставник ответит здесь.</p>` : '';
  return `<details class="card" data-tour="stuck"><summary><span>Я застрял</span></summary>${answer}${wait}
    <label>На каком шаге<select id="hstep">${l.steps.map((t, i) => `<option value="${i}" ${i === first ? 'selected' : ''}>${i + 1}. ${esc(t.slice(0, 50))}…</option>`).join('')}</select></label>
    <label>Что не получается<textarea id="htext" rows="3" placeholder="Напиши, что видишь на экране и что пошло не так"></textarea></label>
    <button class="btn" data-help="${l.id}">Спросить наставника</button></details>`;
}
function viewLesson(l) {
  const sub = progress.submissions[l.id], left = missing(l);
  const ready = !isStudent() || !left.length || state(l) !== 'new';
  const ex = l.topics.filter(id => topic(id).task && isStudied(id));
  const med = l.media || [];
  const hasAcad = l.topics.some(academy);
  let n = 1;
  let h = `<button class="btn alt" data-back>${icon('back')}Назад</button>
    <h2>${number(l)}. ${esc(l.title)}</h2><p>${gl(linkify(l.about))}</p>
    <div class="card" data-tour="adds"><div class="muted">Результат урока: в твоей игре появится</div>${esc(l.adds)}</div>
    <h4>Шаг ${n++}. Прочитай теорию</h4><div class="card list" data-tour="theory">${l.topics.map(id => topicRow(id, isStudent())).join('')}</div>
    ${hasAcad ? '<p class="muted">Метка «в академии» значит, что ты уже проходил эту тему на курсе, поэтому галочка стоит сама. Если забыл - сними её и перечитай.</p>' : ''}`;
  if (!ready) return h + `<div class="card row" data-tour="locked">${icon('lock')}<span class="grow">Задание для игры откроется, когда отметишь всю теорию. Осталось: ${left.length}</span></div>`;
  const sd = new Set((progress.steps || {})[l.id] || []);
  const stepLi = (t, i) => `<li class="st${sd.has(i) ? ' ok' : ''}">${isStudent() ? `<input type="checkbox" data-step="${l.id}|${i}" aria-label="Шаг сделан" ${sd.has(i) ? 'checked' : ''}>` : ''}<div class="grow">${gl(esc(t))}${med.filter(m => m.step === i + 1).map(media).join('')}</div></li>`;
  h += `<h4>Шаг ${n++}. Добавь это в игру</h4>${med.filter(m => !m.step).map(media).join('')}${isStudent() ? `<div class="split muted" style="margin:0 8px 4px"><span>Сделано шагов</span><b>${sd.size} из ${l.steps.length}</b></div>` : ''}<div class="card" data-tour="steps"><ol class="steps">${l.steps.map(stepLi).join('')}</ol></div>`;
  if (l.code) h += `<div class="card" data-tour="code"><div class="split"><h5>Код для вставки</h5><button class="btn alt sm" data-copy>Копировать</button></div><pre><code>${esc(l.code)}</code></pre>
    <h5>Что делает этот код</h5><p class="note">${gl(esc(l.codeNote || 'Строки после // объясняют, что делает каждая часть кода. Прочитай их по порядку.'))}</p>
    <div class="muted">${l.intro ? '' : 'Это кусок кода, а не весь файл. Вставь его внутрь своего класса.'}</div></div>`;
  if (isStudent()) h += helpHtml(l);
  if (ex.length) h += `<h4>Шаг ${n++}. Закрепи: упражнения по темам</h4>
    <p class="muted">Короткие задания, чтобы понять тему на деле. Сдавать их не нужно, только отметь.</p>
    <div class="card list" data-tour="exercises">${ex.map(id => taskHtml(id)).join('')}</div>`;
  h += `<h4>Шаг ${n++}. Проверь и сдай</h4><div class="card list" data-tour="checks">${[...l.checks, 'Всё из прошлых уроков по-прежнему работает'].map(c => `<label class="row"><input type="checkbox">${esc(c)}</label>`).join('')}</div>
    <div class="card" data-tour="howto">${HOWTO}</div>${reviewHtml(l)}`;
  if (sub) h += `<p class="muted">Отправлено: <a href="${esc(sub.link)}" target="_blank" rel="noopener">${esc(sub.link)}</a> ${LABEL[state(l)]}</p>`;
  if (isStudent()) h += `<div class="card" data-tour="submit"><h3>Сдать работу</h3>
       <label>Ссылка на GitHub<input type="text" id="link" placeholder="https://github.com/имя/CrystalHunter"></label>
       <label>Что получилось или нет<textarea id="note" rows="3"></textarea></label>
       <button class="btn" data-submit="${l.id}">Отправить на проверку</button></div>`;
  return h;
}
const HOWTO = `<details><summary>Как загрузить на GitHub</summary>
<p><b>GitHub Desktop (проще)</b></p>
<ol><li>Первый раз: File → Add local repository → папка игры → create a repository → Publish repository. Галочку «Keep this code private» сними.</li>
<li>После урока: напиши внизу слева, что сделал, нажми Commit to main.</li>
<li>Нажми Push origin.</li>
<li>Repository → View on GitHub, скопируй адрес.</li></ol>
<p><b>Командная строка</b></p>
<pre>git add .
git commit -m "Урок: что сделано"
git push</pre></details>`;
function viewResults() {
  const list = course.lessons.filter(l => feedback.reviews[l.id] || progress.submissions[l.id]).reverse();
  if (!list.length) return '<div class="card muted">Пока нет отправленных работ.</div>';
  return list.map(l => `<div class="card list">${lessonRow(l)}</div>${reviewHtml(l)}`).join('');
}
const AK = { open: 'зашёл в приложение', step: 'отметил шаг', topic: 'отметил тему изученной', done: 'сделал упражнение', submit: 'сдал урок на проверку', help: 'задал вопрос', repeat: 'повторил тему' };
const when = t => new Date(t).toLocaleString('ru', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function whatIs(e) {
  const id = String(e.id || '').split('|')[0];
  const l = course.lessons.find(x => x.id === id);
  if (l) return `${number(l)}. ${l.title}`;
  return course.topics[id] ? course.topics[id].title : '';
}
function activityCard() {
  const act = progress.activity || [], days = progress.days || [], td = today();
  const was = days.includes(td), last = act.slice(-1)[0] || (days.length ? { t: days[days.length - 1] } : null);
  const nToday = act.filter(e => new Date(e.t).toLocaleDateString('sv') === td && e.k !== 'open').length;
  const head = `<div class="card split"><span>Сегодня занимался</span><b>${was ? 'да' + (nToday ? ', действий: ' + nToday : '') : 'нет'}</b></div>
    <div class="card split"><span>Последний раз</span><b>${last ? (last.t.length > 10 ? when(last.t) : last.t) : 'ещё не заходил'}</b></div>
    <div class="card"><div class="split"><span>Дни занятий</span><b>${streak() ? 'подряд: ' + streak() : ''}</b></div>${calendar()}</div>`;
  const list = act.slice(-15).reverse();
  return head + (list.length ? `<div class="card"><details><summary><span>Что делал недавно</span></summary>${list.map(e => `<p class="muted"><b>${when(e.t)}</b> - ${AK[e.k] || e.k}${whatIs(e) ? ': ' + esc(whatIs(e)) : ''}</p>`).join('')}</details></div>` : '');
}
function viewCheck() {
  const waiting = course.lessons.filter(l => state(l) === 'wait');
  const ids = Object.keys(course.topics), n = ids.filter(isStudied).length;
  let h = activityCard() + `<div class="card"><div class="split"><span>Изучено тем</span><b>${n} из ${ids.length}</b></div><progress value="${n}" max="${ids.length}"></progress></div><div class="card split"><span>Упражнений сделано</span><b>${Object.keys(progress.done).length}</b></div><h2>Ждут проверки: ${waiting.length}</h2>`;
  const qs = course.lessons.filter(l => { const q = (progress.help || {})[l.id], a = (feedback.help || {})[l.id]; return q && !(a && a.forDate === q.date); });
  if (qs.length) h += `<h2>Вопросы ученика: ${qs.length}</h2>` + qs.map(l => { const q = progress.help[l.id];
    return `<form class="card" data-answer="${l.id}"><h3>${number(l)}. ${esc(l.title)}</h3><div class="muted">Шаг ${q.step + 1}: ${esc(l.steps[q.step] || '')}</div><div class="quote">${esc(q.text)}</div>
      <label>Ответ<textarea name="answer" rows="3"></textarea></label><button class="btn">Ответить</button></form>`; }).join('');
  for (const l of waiting) {
    const s = progress.submissions[l.id];
    h += `<form class="card" data-review="${l.id}"><h3>${number(l)}. ${esc(l.title)}</h3>
      <p><a href="${esc(s.link)}" target="_blank" rel="noopener">Открыть работу</a></p>
      ${s.note ? `<div class="quote">${esc(s.note)}</div>` : ''}
      <ul class="muted">${l.checks.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
      <label>Решение<select name="status"><option value="accepted">Принято</option><option value="rework">На доработку</option></select></label>
      <label>Оценка<select name="grade"><option>5</option><option>4</option><option>3</option><option>2</option></select></label>
      <label>Комментарий<textarea name="comment" rows="3"></textarea></label>
      <details><summary><span>Что повторить</span></summary>${l.topics.map(id => `<label class="row"><input type="checkbox" name="repeat" value="${esc(id)}">${esc(topic(id).title)}</label>`).join('')}</details>
      <button class="btn">Отправить ответ</button> <button type="button" class="btn alt sm" data-wipe="${l.id}">Удалить сдачу (тест)</button></form>`;
  }
  return h;
}
function testCard() {
  const L = course.lessons.filter(l => progress.submissions[l.id] || (feedback.reviews || {})[l.id] || (progress.steps || {})[l.id]?.length || (progress.help || {})[l.id]);
  const demo = cfg.role === 'demo';
  return `<div class="card"><h3>Тестовые данные</h3>
    <p class="muted">${demo ? 'Пробный режим хранит всё только в этом браузере.' : 'Удаляет записи в репозиториях GitHub. Если ты проверяешь приложение на другом аккаунте - подключи его к отдельному репозиторию прогресса, чтобы не трогать данные ученика.'}</p>
    ${L.length ? L.map(l => `<div class="row"><span class="grow">${number(l)}. ${esc(l.title)}</span><button class="btn alt sm" data-wipe="${l.id}">Удалить</button></div>`).join('') : '<p class="muted">Пока нет работ, проверок и отметок по урокам.</p>'}
    <button class="btn alt" data-wipeall>${demo ? 'Стереть все пробные данные' : 'Стереть весь прогресс и проверки'}</button></div>`;
}
function viewSetup() {
  const c = cfg || {};
  const owner = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';
  const guess = owner ? `${owner}/${location.pathname.split('/')[1] || location.hostname}` : '';
  return `<form class="card" id="setup"><h3>Подключение</h3>
    <label>Кто ты<select name="role">
      <option value="demo" ${c.role === 'demo' ? 'selected' : ''}>Проба без подключения</option>
      <option value="student" ${c.role === 'student' ? 'selected' : ''}>Ученик</option>
      <option value="mentor" ${c.role === 'mentor' ? 'selected' : ''}>Наставник</option></select></label>
    <label>Репозиторий приложения (наставника)<input type="text" name="appRepo" autocapitalize="off" value="${esc(c.appRepo || guess)}" placeholder="имя/zadachnik"></label>
    <label>Репозиторий прогресса (ученика)<input type="text" name="progressRepo" autocapitalize="off" value="${esc(c.progressRepo || '')}" placeholder="имя-ученика/zadachnik-progress"></label>
    <label>Секретный ключ GitHub (token)<input type="password" name="token" value="${esc(c.token || '')}"></label>
    <button class="btn">Сохранить</button>
    <p class="muted">Ключ хранится только на этом устройстве. Не отправляй его никому и не добавляй в репозиторий.</p></form>
    ${cfg && cfg.role !== 'student' ? testCard() : ''}
    <div class="card"><details><summary><span>Словарик</span></summary>${GLOSS.map(g => `<p><b>${esc(g[1])}.</b> ${esc(g[2])}</p>`).join('')}</details></div>`;
}

function render() {
  const mentor = cfg?.role === 'mentor', demo = cfg?.role === 'demo';
  const tabs = !cfg ? [] : [
    ...(mentor ? [['check', 'Проверка']] : [['main', 'Сейчас']]),
    ['road', 'Карта'], ['map', 'Уроки'], ['results', 'Оценки'],
    ...(demo ? [['check', 'Проверка']] : []), ['setup', 'Настройки']];
  $('#nav').innerHTML = tabs.map(([id, t]) => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}">${icon(id === 'main' ? 'now' : id)}<span>${t}</span></button>`).join('');
  $('#view').innerHTML = !cfg || tab === 'setup' ? viewSetup()
    : openLesson ? viewLesson(course.lessons.find(l => l.id === openLesson))
    : { main: viewNext, road: viewRoad, map: viewMap, tasks: viewTasks, results: viewResults, check: viewCheck }[tab]();
  const isRoad = cfg && tab === 'road' && !openLesson;
  document.body.classList.toggle('roadmode', !!isRoad);
  $('#hint').style.display = cfg ? '' : 'none';
  if (isRoad) { if (!cam.set) { camCenter(); cam.set = true; } else applyCam(); }
}

// ---------- карта-роадмап ----------
const GL = ['g0', 'g1', 'g2', 'g3', 'g4', 'g5'];
const cam = { x: 0, y: 0, s: 1, set: false };
const nodeCls = l => {
  const st = state(l);
  if (st !== 'new') return st;
  if (!unlocked(l)) return 'lock';
  return l === course.lessons.find(x => state(x) === 'new') ? 'cur' : 'new';
};
function viewRoad() {
  const blocks = [...new Set(course.lessons.map(l => l.block))];
  const COLS = 4, DX = 113, DY = 96;
  const body = blocks.map((b, bi) => {
    const list = course.lessons.filter(l => l.block === b);
    const done = list.filter(l => state(l) === 'done').length;
    const pos = list.map((l, i) => { const r = Math.floor(i / COLS), c = i % COLS; return { x: 60 + (r % 2 ? COLS - 1 - c : c) * DX, y: 38 + r * DY }; });
    const lines = pos.slice(1).map((q, i) => { const p = pos[i];
      return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" class="${state(list[i]) === 'done' ? 'ln on' : 'ln'}"/>`; }).join('');
    const nodes = list.map((l, i) => { const c = nodeCls(l);
      return `<button class="node ${c}" data-node="${l.id}" style="left:${pos[i].x - 28}px;top:${pos[i].y - 28}px" aria-label="${esc(l.title)}">${c === 'done' ? icon('check') : c === 'lock' ? icon('lock') : c === 'wait' ? icon('wait') : c === 'rework' ? icon('rework') : number(l)}<i>${esc(l.title)}</i></button>`; }).join('');
    const rows = Math.ceil(list.length / COLS);
    const tids = [...new Set(list.flatMap(l => l.topics))];
    return `<section class="blk"><div class="bh"><span class="bg">${icon(GL[bi % GL.length])}</span><div class="grow"><b>${esc(b)}</b><div class="muted">${done} из ${list.length} уроков</div></div></div>
      <div class="grid" style="height:${rows * DY}px"><svg width="460" height="${rows * DY}">${lines}</svg>${nodes}</div>
      <div class="chips">${tids.map(t => `<a class="chip ${isStudied(t) ? 'on' : ''}" href="${esc(topic(t).url)}" target="_blank" rel="noopener">${esc(topic(t).title)}</a>`).join('')}</div></section>`;
  }).join('<div class="down"></div>');
  const total = course.lessons.length, d = course.lessons.filter(l => state(l) === 'done').length;
  return `<div id="road" data-tour="road"><div id="plane"><div class="goal"><div class="bg big">${icon('g5')}</div><b>${esc(course.game)}</b><div class="muted">Твоя игра. Принято ${d} из ${total}</div></div><div class="down"></div>${body}<div class="down"></div><div class="goal fin"><b>Релиз</b><div class="muted">Игра готова</div></div></div>
    <div class="zoom" data-tour="zoom"><button data-zoom="in" aria-label="Приблизить">+</button><button data-zoom="out" aria-label="Отдалить">−</button><button data-zoom="center" aria-label="К текущему уроку">${icon('now')}</button></div>
    <div class="legend muted">Тяни и щипай карту. Нажми на кружок, чтобы увидеть урок.</div></div>`;
}
function camCenter() {
  const node = $('.node.cur') || $('.node.rework') || $('.node.new') || $('.node');
  cam.s = Math.min(1.1, innerWidth / 480); cam.x = 0; cam.y = 0; applyCam();
  if (!node) return;
  const rn = node.getBoundingClientRect(), rp = $('#plane').getBoundingClientRect();
  cam.x = (innerWidth - 460 * cam.s) / 2;
  cam.y = innerHeight * 0.42 - ((rn.top - rp.top) + rn.height / 2) * cam.s;
  applyCam();
}
function applyCam() { const p = $('#plane'); if (p) p.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.s})`; }
function zoomAt(f, cx, cy) {
  const ns = Math.max(0.35, Math.min(2.2, cam.s * f)), k = ns / cam.s;
  cam.x = cx - (cx - cam.x) * k; cam.y = cy - (cy - cam.y) * k; cam.s = ns; applyCam();
}
const ptrs = new Map(); let moved = false, pinch = 0;
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#road') || e.target.closest('.zoom')) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
});
document.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (ptrs.size === 1) { if (Math.abs(dx) + Math.abs(dy) > 0) { if (moved || Math.abs(dx) + Math.abs(dy) > 3) { moved = true; cam.x += dx; cam.y += dy; applyCam(); p.x = e.clientX; p.y = e.clientY; } } }
  else if (ptrs.size === 2) {
    p.x = e.clientX; p.y = e.clientY; moved = true;
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) zoomAt(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
    pinch = d;
  }
});
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, e => { ptrs.delete(e.pointerId); pinch = 0; }));
document.addEventListener('wheel', e => { if (!e.target.closest('#road')) return; e.preventDefault();
  if (e.ctrlKey || Math.abs(e.deltaY) > 0 && !e.shiftKey) zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
}, { passive: false });
document.addEventListener('click', e => { if (moved && e.target.closest('#road')) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);

function showSheet(id) {
  const l = course.lessons.find(x => x.id === id), c = nodeCls(l);
  const st = { done: 'Принято', wait: 'На проверке', rework: 'Нужно доработать', lock: 'Откроется после прошлого урока', cur: 'Сейчас твой урок', new: 'Ещё не начат' }[c];
  $('#sheet').innerHTML = `<div class="back" data-sheetclose></div><div class="panel"><div class="grab"></div>
    <div class="muted">${esc(l.block)} · урок ${number(l)} · ${st}</div><h3>${esc(l.title)}</h3><p>${linkify(l.about)}</p>
    <h5>Результат в игре</h5><p>${esc(l.adds)}</p><h5>Темы</h5>
    <div class="chips">${l.topics.map(t => `<a class="chip ${isStudied(t) ? 'on' : ''}" href="${esc(topic(t).url)}" target="_blank" rel="noopener">${esc(topic(t).title)}</a>`).join('')}</div>
    <div class="split2"><button class="btn alt" data-sheetclose>Закрыть</button><button class="btn" data-open="${l.id}" ${c === 'lock' ? 'disabled' : ''}>Открыть урок</button></div></div>`;
  $('#sheet').classList.add('show');
}
const closeSheet = () => $('#sheet').classList.remove('show');

// ---------- подсказки (лампочка) ----------
const openD = sel => () => document.querySelectorAll(sel).forEach(d => d.open = true);
function tourSteps() {
  if (!cfg) return [{ t: 'Это экран подключения. Выбери роль «Проба без подключения», чтобы просто посмотреть приложение.', sel: '#setup' }];
  if (tab === 'setup') return [
    { sel: '#setup select', t: 'Здесь выбираешь, кто ты: ученик или наставник. «Проба» работает без интернета.' },
    { sel: '#setup input[name=token]', t: 'Секретный ключ GitHub хранится только на этом устройстве. Никому его не показывай.' }];
  if (openLesson) return [
    { sel: '[data-tour=adds]', t: 'Здесь написано, что появится в твоей игре после этого урока.' },
    { sel: '[data-tour=theory]', t: 'Сначала теория. Нажми на название темы, откроется сайт с объяснением. Прочитал - поставь галочку. Метка «в академии» значит, что тема уже пройдена.' },
    { sel: '[data-tour=locked]', t: 'Пока теория не отмечена, дальше урок закрыт. Отметь темы, и откроются шаги.' },
    { sel: '[data-tour=steps]', t: 'Шаги для игры. Делай их по порядку и ставь галочку у выполненного: прогресс сохранится, и после перерыва ты увидишь, где остановился. Картинки и видео показывают, что должно получиться.' },
    { sel: '[data-tour=stuck]', t: 'Не получается шаг? Раскрой это окошко, выбери шаг, напиши, что видишь, и наставник ответит здесь.', before: openD('[data-tour=stuck]') },
    { sel: '[data-tour=code]', t: 'Код для вставки и пояснение под ним: что именно он делает. Строки после // тоже подсказки.' },
    { sel: '[data-tour=exercises]', t: 'Упражнения по темам. Нажми на тему, чтобы раскрыть задание. Сдавать их не нужно.', before: () => { const d = document.querySelector('[data-tour=exercises] details'); if (d) d.open = true; } },
    { sel: '[data-tour=checks]', t: 'Перед сдачей отметь всё, что проверил.' },
    { sel: '[data-tour=howto]', t: 'Здесь подробная инструкция, как загрузить работу на GitHub.', before: openD('[data-tour=howto] details') },
    { sel: '[data-tour=submit]', t: 'Вставь ссылку на свой репозиторий, коротко напиши, что вышло, и отправь наставнику.' }];
  return { main: [
    { sel: '[data-tour=progress]', t: 'Сколько уроков принято наставником.' },
    { sel: '[data-tour=streak]', t: 'Сколько дней подряд ты занимался. Яркие значки - награды, которые ты уже получил. Остальные ещё впереди.' },
    { sel: '[data-tour=next]', t: 'Твой следующий урок. Нажми «Открыть», чтобы начать.' },
    { sel: 'nav', t: 'Внизу вкладки. «Карта» показывает весь путь, «Уроки» - список, «Оценки» - ответы наставника.' }],
  road: [
    { sel: '[data-tour=road]', t: 'Это карта пути до готовой игры. Двигай её пальцем в любую сторону, а двумя пальцами приближай и отдаляй.' },
    { sel: '.node', t: 'Кружок - это урок. Зелёный - принят, мигающий - твой текущий, с замочком - пока закрыт. Нажми на кружок, чтобы увидеть описание.' },
    { sel: '.chip', t: 'Под каждым блоком ссылки на темы с сайта Metanit. Нажми, чтобы прочитать.' },
    { sel: '[data-tour=zoom]', t: 'Кнопки масштаба. Значок справа возвращает карту к твоему уроку.' }],
  map: [
    { sel: '[data-tour=blk] summary', t: 'Блок уроков. Нажми, чтобы раскрыть список.', before: openD('[data-tour=blk] details') },
    { sel: '.item', t: 'Урок. Закрытые уроки с замочком откроются, когда отправишь предыдущий.' }],
  results: [{ sel: '#view', t: 'Здесь твои сданные работы и ответы наставника: оценка и комментарий.' }],
  check: [{ sel: '#view', t: 'Здесь работы, которые ждут проверки. Открой ссылку, выбери решение, поставь оценку и напиши комментарий.' }] }[tab] || [];
}
let tour = null;
function tourStart() {
  const steps = tourSteps(); tour = { steps: [], i: 0 };
  for (const st of steps) { st.before && st.before(); if (document.querySelector(st.sel)) tour.steps.push(st); }
  if (!tour.steps.length) return toast('Для этого экрана подсказок нет');
  $('#tour').classList.add('show'); tourShow();
}
function tourShow() {
  const st = tour.steps[tour.i]; st.before && st.before();
  const el = document.querySelector(st.sel);
  if (!el.closest('#road')) el.scrollIntoView({ block: 'center', behavior: 'instant' });
  setTimeout(() => {
    const r = el.getBoundingClientRect(), sp = $('#tour .spot'), tip = $('#tour .tip');
    const pad = 6;
    Object.assign(sp.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: Math.min(r.height, innerHeight * 0.7) + pad * 2 + 'px' });
    const last = tour.i === tour.steps.length - 1;
    tip.innerHTML = `<div class="muted">Подсказка ${tour.i + 1} из ${tour.steps.length}</div><p>${esc(st.t)}</p>
      <div class="split2"><button class="btn alt" data-tour-prev ${tour.i ? '' : 'disabled'}>Назад</button><button class="btn" data-tour-next>${last ? 'Готово' : 'Далее'}</button></div>`;
    const below = r.bottom + 12 + tip.offsetHeight < innerHeight - 10;
    tip.style.top = below ? Math.min(r.bottom + 12, innerHeight - tip.offsetHeight - 10) + 'px' : Math.max(70, r.top - tip.offsetHeight - 12) + 'px';
  }, 60);
}
const tourEnd = () => { tour = null; $('#tour').classList.remove('show'); };

// ---------- действия ----------
document.addEventListener('click', async e => {
  const g = e.target.closest('.gl'); if (g) return showGloss(+g.dataset.gl);
  if (e.target.closest('[data-sheetclose]') && !e.target.closest('button')) return closeSheet();
  if (e.target.closest('#tour') && !e.target.closest('button')) return tourEnd();
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (b.id === 'refresh') { if (cfg) { await load(); render(); toast('Обновлено'); } }
  else if (b.id === 'hint') tourStart();
  else if ('tourNext' in d) { if (tour.i >= tour.steps.length - 1) tourEnd(); else { tour.i++; tourShow(); } }
  else if ('tourPrev' in d) { tour.i--; tourShow(); }
  else if ('copy' in d) {
    const text = b.closest('.card').querySelector('code').textContent;
    try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    b.textContent = 'Скопировано'; setTimeout(() => b.textContent = 'Копировать', 1800);
  }
  else if (d.help) {
    const text = $('#htext').value.trim(), step = +$('#hstep').value;
    if (!text) return toast('Напиши, что не получается');
    b.disabled = true;
    const ok = await save('progress', p => { (p.help ||= {})[d.help] = { step, text, date: new Date().toISOString() }; }, ['help', d.help]);
    if (ok) { render(); toast('Вопрос отправлен наставнику'); } else b.disabled = false;
  }
  else if (d.wipe) {
    if (!confirm('Удалить сдачу, отметки, вопрос и проверку по этому уроку? Это нельзя отменить.')) return;
    b.disabled = true; await wipe(d.wipe); render(); toast('Удалено');
  }
  else if ('wipeall' in d) {
    const demo = cfg.role === 'demo';
    if (!demo && prompt('Будет стёрт ВЕСЬ прогресс и все проверки в GitHub. Если это данные ученика - они пропадут. Для подтверждения напиши: УДАЛИТЬ') !== 'УДАЛИТЬ') return;
    if (demo && !confirm('Стереть все пробные данные?')) return;
    b.disabled = true; await wipeAll(); render(); toast('Всё стёрто');
  }
  else if (d.zoom) { if (d.zoom === 'center') camCenter(); else zoomAt(d.zoom === 'in' ? 1.3 : 1 / 1.3, innerWidth / 2, innerHeight / 2); }
  else if (d.node) showSheet(d.node);
  else if ('sheetclose' in d) closeSheet();
  else if (d.tab) { tab = d.tab; openLesson = null; render(); scrollTo(0, 0); }
  else if (d.open) { closeSheet(); openLesson = d.open; render(); scrollTo(0, 0); }
  else if ('back' in d) { openLesson = null; render(); }
  else if (d.repeat) { b.disabled = true; await save('progress', p => p.studied[d.repeat] = new Date().toISOString(), ['repeat', d.repeat]); render(); }
  else if (d.submit) {
    const link = $('#link').value.trim(), note = $('#note').value.trim();
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+/.test(link)) return toast('Нужна ссылка вида https://github.com/имя/репозиторий');
    b.disabled = true;
    const ok = await save('progress', p => p.submissions[d.submit] = { link, note, date: new Date().toISOString() }, ['submit', d.submit]);
    if (ok) { render(); toast('Отправлено на проверку'); } else b.disabled = false;
  }
});
document.addEventListener('change', async e => {
  const done = e.target.dataset?.done;
  if (done) {
    const value = e.target.checked;
    await save('progress', p => { if (value) p.done[done] = new Date().toISOString(); else delete p.done[done]; }, value ? ['done', done] : null);
    return render();
  }
  const st = e.target.dataset?.step;
  if (st) {
    const [lid, i] = st.split('|'), on = e.target.checked, idx = +i;
    const cur = new Set((progress.steps ||= {})[lid] || []); on ? cur.add(idx) : cur.delete(idx); progress.steps[lid] = [...cur];
    e.target.closest('li').classList.toggle('ok', on);
    const cnt = document.querySelector('.split.muted b'); if (cnt) cnt.textContent = cnt.textContent.replace(/^\d+/, progress.steps[lid].length);
    await save('progress', p => { const set = new Set((p.steps ||= {})[lid] || []); on ? set.add(idx) : set.delete(idx); p.steps[lid] = [...set]; }, on ? ['step', lid] : null);
    return;
  }
  const id = e.target.dataset?.topic; if (!id) return;
  const on = e.target.checked;
  await save('progress', p => { if (on) p.studied[id] = new Date().toISOString(); else p.studied[id] = false; }, on ? ['topic', id] : null);
  render();
});
document.addEventListener('toggle', e => {
  const task = e.target.dataset?.task; if (task) e.target.open ? openTasks.add(task) : openTasks.delete(task);
  const id = e.target.dataset?.block; if (id) openBlocks.set(id, e.target.open);
}, true);
document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, f = new FormData(form), btn = form.querySelector('button');
  if (form.id === 'setup') {
    const next = Object.fromEntries([...f].map(([k, v]) => [k, v.trim()]));
    if (next.role !== 'demo' && !(next.token && next.appRepo.includes('/') && next.progressRepo.includes('/')))
      return toast('Заполни оба репозитория (имя/название) и ключ');
    cfg = next; store.set('cfg', cfg); store.set('cache_progress', {}); store.set('cache_feedback', {});
    tab = cfg.role === 'mentor' ? 'check' : 'main'; openLesson = null;
    await load(); render();
  } else if (form.dataset.answer) {
    const id = form.dataset.answer, answer = f.get('answer').trim(); if (!answer) return toast('Напиши ответ');
    const forDate = progress.help[id].date; btn.disabled = true;
    if (await save('feedback', d => { (d.help ||= {})[id] = { answer, forDate, date: new Date().toISOString() }; })) { render(); toast('Ответ отправлен ученику'); } else btn.disabled = false;
  } else if (form.dataset.review) {
    const id = form.dataset.review;
    const review = { status: f.get('status'), grade: f.get('grade'), comment: f.get('comment').trim(), repeat: f.getAll('repeat'),
      date: new Date().toISOString(), submissionDate: progress.submissions[id].date };
    btn.disabled = true;
    if (await save('feedback', d => d.reviews[id] = review)) { render(); toast('Ответ отправлен ученику'); } else btn.disabled = false;
  }
});
// При возвращении в приложение подтягиваем новые оценки (не стирая набранный текст).
document.addEventListener('visibilitychange', async () => {
  const typing = [...document.querySelectorAll('#view textarea, #link')].some(x => x.value);
  if (!document.hidden && cfg && tab !== 'setup' && !typing) { await load(); render(); }
});

(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  try {
    course = await (await fetch('curriculum.json')).json();
    if (cfg) { tab = cfg.role === 'mentor' ? 'check' : 'main'; await load(); ping(); }
    render();
  } catch { $('#view').textContent = 'Не удалось загрузить программу курса. Проверь интернет и обнови страницу.'; }
})();
