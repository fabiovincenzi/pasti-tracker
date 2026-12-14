'use strict';

(() => {
  const STORAGE_KEY = 'pasti-tracker:v1';
  const MEALS = ['pranzo', 'cena'];
  const VALUES = ['carne', 'nocarne'];

  // ---------- date ----------
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
  const daysBetween = (a, b) => Math.round((b - a) / 86400000);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const fmtWeekday = new Intl.DateTimeFormat('it-IT', { weekday: 'long' });
  const fmtDayMonth = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long' });
  const fmtDayMonthYear = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  const fmtMonth = new Intl.DateTimeFormat('it-IT', { month: 'long' });
  const WD_LETTER = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];

  // ---------- dati ----------
  const emptyData = () => ({ version: 1, days: {} });

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyData();
      const parsed = JSON.parse(raw);
      return sanitize(parsed) ?? emptyData();
    } catch {
      return emptyData();
    }
  }

  // Restituisce dati validi o null. Usata anche per l'import.
  function sanitize(obj) {
    if (!obj || typeof obj !== 'object' || !obj.days || typeof obj.days !== 'object') return null;
    const days = {};
    for (const [k, v] of Object.entries(obj.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
      const day = {};
      for (const m of MEALS) if (VALUES.includes(v[m])) day[m] = v[m];
      if (Object.keys(day).length) days[k] = day;
    }
    return { version: 1, days };
  }

  let data = load();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      toast('Errore nel salvataggio');
    }
  }

  const getMeal = (key, meal) => data.days[key]?.[meal] ?? null;

  function setMeal(key, meal, value) {
    const day = { ...(data.days[key] ?? {}) };
    if (value) day[meal] = value; else delete day[meal];
    if (Object.keys(day).length) data.days[key] = day; else delete data.days[key];
    save();
  }

  // Conta i pasti tra due chiavi data (incluse).
  function countRange(fromKey, toKey, meals = MEALS) {
    const c = { carne: 0, nocarne: 0 };
    for (const [k, day] of Object.entries(data.days)) {
      if (k < fromKey || k > toKey) continue;
      for (const m of meals) if (day[m]) c[day[m]]++;
    }
    return c;
  }

  const pct = (c) => {
    const tot = c.carne + c.nocarne;
    return tot ? Math.round((c.nocarne / tot) * 100) : null;
  };

  // ---------- stato UI ----------
  const state = {
    view: 'day',
    day: today(),
    month: new Date(today().getFullYear(), today().getMonth(), 1),
    todayKey: keyOf(today()),
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ---------- toast ----------
  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  // ---------- vista: giorno ----------
  function renderDay() {
    const t = today();
    const d = state.day;
    const key = keyOf(d);
    const diff = daysBetween(d, t);
    const sameYear = d.getFullYear() === t.getFullYear();
    const fullDate = sameYear ? fmtDayMonth.format(d) : fmtDayMonthYear.format(d);
    const weekday = cap(fmtWeekday.format(d));

    if (diff === 0) {
      $('#day-title').textContent = 'Oggi';
      $('#day-subtitle').textContent = `${weekday} ${fullDate}`;
    } else if (diff === 1) {
      $('#day-title').textContent = 'Ieri';
      $('#day-subtitle').textContent = `${weekday} ${fullDate}`;
    } else {
      $('#day-title').textContent = weekday;
      $('#day-subtitle').textContent = fullDate;
    }

    $('#day-next').disabled = diff <= 0;
    $('#back-today').hidden = diff === 0;

    for (const mealEl of $$('.meal')) {
      const meal = mealEl.dataset.meal;
      const current = getMeal(key, meal);
      for (const btn of mealEl.querySelectorAll('.choice')) {
        const on = btn.dataset.value === current;
        btn.classList.toggle('selected', on);
        btn.setAttribute('aria-pressed', String(on));
      }
    }

    renderWeekStrip();
  }

  function renderWeekStrip() {
    const t = today();
    const tKey = keyOf(t);
    const mon = mondayOf(state.day);
    const sun = addDays(mon, 6);
    const weeksAgo = daysBetween(mon, mondayOf(t)) / 7;

    $('#week-title').textContent =
      weeksAgo === 0 ? 'Questa settimana'
      : weeksAgo === 1 ? 'Settimana scorsa'
      : `Settimana del ${fmtDayMonth.format(mon)}`;

    const c = countRange(keyOf(mon), keyOf(sun));
    const tot = c.carne + c.nocarne;
    $('#week-summary').textContent = tot ? `${c.nocarne}/${tot} senza carne` : 'nessun pasto segnato';

    const selKey = keyOf(state.day);
    const strip = $('#week-strip');
    strip.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i);
      const k = keyOf(d);
      const btn = document.createElement('button');
      btn.className = 'week-day';
      if (k === selKey) btn.classList.add('current');
      if (k > tKey) { btn.classList.add('future'); btn.disabled = true; }
      btn.setAttribute('aria-label', cap(fmtWeekday.format(d)) + ' ' + fmtDayMonth.format(d));
      btn.innerHTML = `
        <span class="wd">${WD_LETTER[d.getDay()]}</span>
        <span class="num">${d.getDate()}</span>
        <span class="pair">${MEALS.map((m) => `<i class="${getMeal(k, m) ?? ''}"></i>`).join('')}</span>`;
      btn.addEventListener('click', () => { state.day = d; renderDay(); });
      strip.appendChild(btn);
    }
  }

  function goDay(delta) {
    const next = addDays(state.day, delta);
    if (keyOf(next) > keyOf(today())) return;
    state.day = next;
    renderDay();
  }

  // ---------- vista: calendario ----------
  function renderCalendar() {
    const t = today();
    const tKey = keyOf(t);
    const first = state.month;
    const y = first.getFullYear();
    const m = first.getMonth();
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    $('#cal-title').textContent = cap(fmtMonth.format(first));
    const c = countRange(keyOf(first), keyOf(new Date(y, m, daysInMonth)));
    const tot = c.carne + c.nocarne;
    $('#cal-subtitle').textContent = tot ? `${y} · ${c.nocarne}/${tot} senza carne` : String(y);

    const isCurrentMonth = y === t.getFullYear() && m === t.getMonth();
    $('#cal-next').disabled = isCurrentMonth || first > t;

    const grid = $('#cal-grid');
    grid.innerHTML = '';
    const lead = (first.getDay() + 6) % 7;
    for (let i = 0; i < lead; i++) {
      const blank = document.createElement('div');
      blank.className = 'cal-cell blank';
      grid.appendChild(blank);
    }
    for (let dn = 1; dn <= daysInMonth; dn++) {
      const d = new Date(y, m, dn);
      const k = keyOf(d);
      const cell = document.createElement('button');
      cell.className = 'cal-cell';
      if (k === tKey) cell.classList.add('today');
      if (k > tKey) { cell.classList.add('future'); cell.disabled = true; }
      const p = getMeal(k, 'pranzo');
      const ce = getMeal(k, 'cena');
      const label = (v) => (v === 'carne' ? 'carne' : v === 'nocarne' ? 'senza carne' : 'non segnato');
      cell.setAttribute('aria-label', `${dn} ${fmtMonth.format(d)}: pranzo ${label(p)}, cena ${label(ce)}`);
      cell.innerHTML = `
        <span class="num">${dn}</span>
        <span class="pair"><i class="${p ?? ''}"></i><i class="${ce ?? ''}"></i></span>`;
      cell.addEventListener('click', () => { state.day = d; switchView('day'); });
      grid.appendChild(cell);
    }
  }

  function goMonth(delta) {
    const next = new Date(state.month.getFullYear(), state.month.getMonth() + delta, 1);
    if (next > today()) return;
    state.month = next;
    renderCalendar();
  }

  // ---------- vista: statistiche ----------
  function meterHtml(c) {
    const tot = c.carne + c.nocarne;
    if (!tot) return '';
    return `<i class="nocarne" style="width:${(c.nocarne / tot) * 100}%"></i><i class="carne" style="width:${(c.carne / tot) * 100}%"></i>`;
  }

  function renderStats() {
    const t = today();
    const tKey = keyOf(t);
    const allKeys = Object.keys(data.days).sort();

    const periods = [
      ['Questa settimana', keyOf(mondayOf(t))],
      ['Questo mese', keyOf(new Date(t.getFullYear(), t.getMonth(), 1))],
      ["Quest'anno", keyOf(new Date(t.getFullYear(), 0, 1))],
      ['Da sempre', allKeys[0] ?? tKey],
    ];

    $('#stat-periods').innerHTML = periods.map(([label, from]) => {
      const c = countRange(from, '9999-12-31');
      const p = pct(c);
      const tot = c.carne + c.nocarne;
      return `
        <div class="stat">
          <div class="label">${label}</div>
          <div class="pct ${p === null ? 'na' : ''}">${p === null ? '—' : p + '%'}</div>
          <div class="sub">${tot ? `${c.nocarne} su ${tot} pasti senza carne` : 'nessun pasto'}</div>
          <div class="meter">${meterHtml(c)}</div>
        </div>`;
    }).join('');

    // Serie: pasti segnati in ordine cronologico (quelli non segnati non interrompono la serie).
    let run = 0;
    let best = 0;
    for (const k of allKeys) {
      for (const m of MEALS) {
        const v = data.days[k][m];
        if (!v) continue;
        if (v === 'nocarne') { run++; best = Math.max(best, run); } else { run = 0; }
      }
    }
    $('#streak-current').textContent = run;
    $('#streak-best').textContent = best;

    // Ultime 8 settimane
    const thisMon = mondayOf(t);
    const bars = [];
    for (let i = 7; i >= 0; i--) {
      const mon = addDays(thisMon, -7 * i);
      const c = countRange(keyOf(mon), keyOf(addDays(mon, 6)));
      const h = (n) => (n / 14) * 100;
      const parts = [];
      if (c.carne) parts.push(`<i class="carne" style="height:${h(c.carne)}%"></i>`);
      if (c.nocarne) parts.push(`<i class="nocarne" style="height:${h(c.nocarne)}%"></i>`);
      bars.push(`
        <div class="bar" aria-label="Settimana del ${fmtDayMonth.format(mon)}: ${c.nocarne} senza carne, ${c.carne} con carne">
          <span class="val">${c.carne + c.nocarne ? c.nocarne : ''}</span>
          <div class="col">${parts.join('')}</div>
          <span class="lbl">${mon.getDate()}/${mon.getMonth() + 1}</span>
        </div>`);
    }
    $('#week-bars').innerHTML = bars.join('');

    // Pranzo vs cena, ultimi 30 giorni
    const from30 = keyOf(addDays(t, -29));
    $('#meal-split').innerHTML = MEALS.map((m) => {
      const c = countRange(from30, tKey, [m]);
      const p = pct(c);
      return `
        <div class="split-row">
          <span>${cap(m)}</span>
          <div class="meter">${meterHtml(c)}</div>
          <span class="v">${p === null ? '—' : p + '%'}</span>
        </div>`;
    }).join('') + '<p class="hint" style="margin-top:6px">Percentuale di pasti senza carne.</p>';
  }

  // ---------- backup ----------
  async function exportData() {
    const payload = JSON.stringify(
      { app: 'pasti-tracker', version: 1, exportedAt: new Date().toISOString(), days: data.days },
      null, 2,
    );
    const name = `pasti-backup-${keyOf(today())}.json`;
    const file = new File([payload], name, { type: 'application/json' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Backup pasti' });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importData(file) {
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      toast('File non valido');
      return;
    }
    const clean = sanitize(parsed);
    if (!clean) { toast('File non valido'); return; }
    const n = Object.values(clean.days).reduce((s, d) => s + Object.keys(d).length, 0);
    if (!confirm(`Importare ${n} pasti dal backup?\nI dati attuali verranno sostituiti.`)) return;
    data = clean;
    save();
    renderAll();
    toast(`Importati ${n} pasti`);
  }

  function resetData() {
    if (!confirm('Cancellare tutti i pasti segnati?\nL’operazione non si può annullare.')) return;
    data = emptyData();
    save();
    renderAll();
    toast('Dati cancellati');
  }

  // ---------- navigazione ----------
  const VIEWS = { day: renderDay, calendar: renderCalendar, stats: renderStats };

  function switchView(name) {
    state.view = name;
    for (const v of Object.keys(VIEWS)) $(`#view-${v}`).hidden = v !== name;
    for (const tab of $$('.tab')) {
      const on = tab.dataset.view === name;
      tab.classList.toggle('active', on);
      if (on) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
    }
    window.scrollTo(0, 0);
    VIEWS[name]();
  }

  function renderAll() { VIEWS[state.view](); }

  // ---------- eventi ----------
  for (const mealEl of $$('.meal')) {
    const meal = mealEl.dataset.meal;
    for (const btn of mealEl.querySelectorAll('.choice')) {
      btn.addEventListener('click', () => {
        const key = keyOf(state.day);
        const value = btn.dataset.value;
        if (getMeal(key, meal) === value) {
          setMeal(key, meal, null);
          toast(`${cap(meal)}: tolto`);
        } else {
          setMeal(key, meal, value);
        }
        renderDay();
      });
    }
  }

  $('#day-prev').addEventListener('click', () => goDay(-1));
  $('#day-next').addEventListener('click', () => goDay(1));
  $('#back-today').addEventListener('click', () => { state.day = today(); renderDay(); });
  $('#cal-prev').addEventListener('click', () => goMonth(-1));
  $('#cal-next').addEventListener('click', () => goMonth(1));
  for (const tab of $$('.tab')) tab.addEventListener('click', () => switchView(tab.dataset.view));

  $('#export-btn').addEventListener('click', exportData);
  $('#import-btn').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) importData(f);
  });
  $('#reset-btn').addEventListener('click', resetData);

  // Swipe orizzontale sulla vista giorno per cambiare data
  let touch = null;
  const dayView = $('#view-day');
  dayView.addEventListener('touchstart', (e) => {
    const p = e.touches[0];
    touch = { x: p.clientX, y: p.clientY };
  }, { passive: true });
  dayView.addEventListener('touchend', (e) => {
    if (!touch) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - touch.x;
    const dy = p.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) goDay(dx > 0 ? -1 : 1);
  }, { passive: true });

  // Se l'app resta aperta oltre la mezzanotte, passa al nuovo giorno
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const newKey = keyOf(today());
    if (newKey !== state.todayKey) {
      if (keyOf(state.day) === state.todayKey) state.day = today();
      state.todayKey = newKey;
    }
    renderAll();
  });

  // ---------- avvio ----------
  switchView('day');

  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
