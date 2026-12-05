/* ============================================================
   kit.js — templates with slots. Callers pass data; the kit owns
   every tag, class and layout decision. A page is built by filling
   these slots, never by writing layout HTML/CSS by hand.

   Every function returns an HTML string. Text passed in is escaped
   unless the slot name ends in `Html`.
   ============================================================ */
const K = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const attrs = o => Object.entries(o || {}).filter(([, v]) => v != null && v !== false).map(([k, v]) => v === true ? ` ${k}` : ` ${k}="${esc(v)}"`).join('');
  const ja = s => `<span lang="ja">${esc(s)}</span>`;

  /* marker shapes for the nine-day line: one shape per city */
  const SHAPES = {
    circle: '<circle cx="9" cy="9" r="5.5"/>',
    diamond: '<path d="M9 2.2 15.8 9 9 15.8 2.2 9Z"/>',
    triangle: '<path d="M9 2.5 16 14.5H2Z"/>',
    square: '<rect x="3.5" y="3.5" width="11" height="11"/>',
  };
  const ICONS = {
    plane: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 12c0-.8-.7-1.500-1.500-1.500H14.800L9.500 3h-2l2.600 7.500H5.500L4 8.500H2.500l1 3.500-1 3.500H4l1.500-2h4.600L7.500 21h2l5.300-7.500h4.700c.8 0 1.500-.7 1.500-1.500z"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M3 12h17M14 6l6 6-6 6"/></svg>',
    /* transport icons for .steps (the old Google-Maps-style set) */
    walk: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="13.5" cy="4.2" r="2.2"/><path d="M9.8 8.9L7 22h2.2l1.8-7.2 2.1 2v5.2h2v-6.6l-2.1-2 .6-2.7A7.2 7.2 0 0 0 18.8 13v-2a5.2 5.2 0 0 1-4.3-2.4l-1-1.6a2 2 0 0 0-1.7-1c-.3 0-.6.1-.9.2L6 8.3V13h2V9.6l1.8-.7z"/></svg>',
    train: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c-4.4 0-8 .5-8 4v9.5C4 17.4 5.6 19 7.5 19L6 20.5v.5h2.2l2-2h3.6l2 2H18v-.5L16.5 19c1.9 0 3.5-1.6 3.5-3.5V6c0-3.5-3.6-4-8-4zM7.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3.5-6H6V6h5v5zm5.5 6a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm1.5-6h-5V6h5v5z"/></svg>',
    bus: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 16c0 .9.4 1.7 1 2.2V20c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-1h8v1c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-1.8c.6-.5 1-1.3 1-2.2V6c0-3.5-3.6-4-8-4S4 2.5 4 6v10zm3.5 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM18 11H6V6h12v5z"/></svg>',
  };

  /* link/action: { label, href?, onclick?, primary?, ext? } */
  const link = (a, cls = 'link') => `<a class="${cls}"${attrs({ href: a.href || '#', onclick: a.onclick, target: a.ext ? '_blank' : null, rel: a.ext ? 'noopener' : null })}>${esc(a.label)}</a>`;

  /* trip({ days:[{id, n, wd, shape, href?, label?}], current })
     days[].shape: 'circle' | 'diamond' | 'triangle' | 'square'; days[].label: accessible name of the day */
  const trip = ({ days, current, label = '九日路線，選擇日期' }) =>
    `<nav class="trip" style="--n:${days.length}" aria-label="${esc(label)}">${days.map(d =>
      `<a class="trip-d"${attrs({ href: d.href || '#' + d.id, 'data-day': d.id, 'aria-current': d.id === current ? 'date' : null, 'aria-label': d.label })}>` +
      `<span class="trip-m"><svg viewBox="0 0 18 18" aria-hidden="true">${SHAPES[d.shape] || SHAPES.circle}</svg></span>` +
      `<b>${esc(d.n)}</b><small>${esc(d.wd)}</small></a>`).join('')}</nav>`;

  /* hero({ figure, suffix?, label?, labelNow?, sub?, name, nameJa? })
     figure: the one big number on the page; suffix: 発 / 着 (Japanese); sub: a caption after the label
     labelNow: true = the label is in --accent; 'm' = --accent on a phone only, ink on a desktop (A)
     (e.g. the arrival time); name may be '' (then it is not drawn) */
  /* tail: a weekday beside a date (12/21 週一), matched to the digits' visible height. */
  /* wrap (A): a long figure (a date range) may break after its dash when the screen is too narrow for one line */
  const hero = ({ figure, suffix, tail, label, labelNow, sub, name, nameJa, wrap }) =>
    `<div class="hero"><p class="figure${wrap ? ' fig-brk' : ''}">${esc(figure).replace(/[–—]/g, '<span class="fig-sep">$&</span>')}${tail ? `<span class="fig-tail">${esc(tail)}</span>` : ''}${suffix ? `<small lang="ja">${esc(suffix)}</small>` : ''}</p>` +
    `<div class="hero-b">${label || sub ? `<p class="cap">${label ? `<b${labelNow ? ` class="${labelNow === 'm' ? 'now-m' : 'now'}"` : ''}>${esc(label)}</b>` : ''}${label && sub ? '　' : ''}${sub ? `<span class="nb">${esc(sub)}</span>` : ''}</p>` : ''}` +
    `${name ? `<p class="name"${nameJa ? ' lang="ja"' : ''}>${esc(name)}</p>` : ''}</div></div>`;

  // CJK glyphs descend below the baseline; align their visible edges with the digits using the active fonts.
  function alignFigureWeekdays() {
    const figure = document.querySelector('.figure:has(.fig-tail)');
    if (!figure) return;
    const canvas = document.createElement('canvas').getContext('2d');
    if (!canvas) return;
    const measure = (element, sample) => {
      const { fontWeight, fontFamily } = getComputedStyle(element);
      canvas.font = `${fontWeight} 200px ${fontFamily}`;
      return canvas.measureText(sample);
    };
    const digits = measure(figure, '0123456789');
    const weekday = measure(figure.querySelector('.fig-tail'), '週');
    const scale = (digits.actualBoundingBoxAscent + digits.actualBoundingBoxDescent) /
      (weekday.actualBoundingBoxAscent + weekday.actualBoundingBoxDescent);
    if (!Number.isFinite(scale) || scale <= 0) return;
    const lift = (weekday.actualBoundingBoxDescent - digits.actualBoundingBoxDescent / scale) / 200;
    const root = document.documentElement.style;
    root.setProperty('--figure-weekday-scale', scale);
    root.setProperty('--figure-weekday-lift', lift);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      alignFigureWeekdays();
      document.fonts?.ready.then(alignFigureWeekdays);
    });
  }

  /* fields([{ k, v, vHtml? }]) */
  /* fields(list, { cols }) (B): cols = a number (equal columns) or a string of weights ('1.6 .8 1.1 1'): the fields sit
     on a fixed column grid, so tickets side by side or one above another share their column lines; the last field is
     right-aligned. Without cols the fields spread out as before. */
  const fields = (list, o = {}) => `<dl class="fields${o.cols ? ' g' : ''}"${o.cols ? ` style="grid-template-columns:${typeof o.cols === 'number' ? `repeat(${o.cols},minmax(0,1fr))` : String(o.cols).split(/\s+/).map(w => `minmax(0,${+w}fr)`).join(' ')}"` : ''}>${list.filter(Boolean).map(f => `<div><dt class="cap">${esc(f.k)}</dt><dd>${f.vHtml ?? esc(f.v)}</dd></div>`).join('')}</dl>`;

  /* acts([{ label, href?, onclick?, primary?, ext? }]) — first primary one becomes the button; ext (B): opens in a new tab */
  const acts = list => list && list.length ? `<div class="ticket-acts">${list.map(a =>
    a.primary ? link(a, 'btn') : `<a class="act"${attrs({ href: a.href || '#', onclick: a.onclick, target: a.ext ? '_blank' : null, rel: a.ext ? 'noopener' : null })}><span>${esc(a.label)}</span></a>`).join('')}</div>` : '';

  /* ticket({ kind, from, to, mid?, ends?, band?, fields?, stepsHtml?, acts?, small? })
     small:true sets the big line one size down (use for secondary tickets; automatic in the aside column)
     kind 'pass'  : from/to are IATA codes, mid = { icon:'plane', text:'2h 25m' }
     kind 'kippu' : from/to are Japanese station names (set ja:true)
     kind 'eki'   : from = the place name (Japanese), no `to`; band:true draws the name-board band
     ends: [{ big?, cap | capHtml }, …] — left and right, under the big line or under the band
     note: one caption line after the fields (e.g. a booking note)
     only: 'd' | 'm' = this ticket shows on a desktop / a phone only (A)
     thin (C): a plain record under a 1px --rule line instead of the 2px ink rule (e.g. a phrase card) */
  const ticket = t => {
    const j = t.ja ? ' lang="ja"' : '';
    const big = t.to
      ? `<div class="ticket-big"><p class="big"${j}>${esc(t.from)}</p><span class="ticket-mid">${t.mid ? `${ICONS[t.mid.icon] || ''}${esc(t.mid.text || '')}` : ICONS.arrow}</span><p class="big"${j}>${esc(t.to)}</p></div>`
      : `<div class="ticket-big solo"><div class="ticket-name"><p class="big"${j}>${esc(t.from)}</p>${t.sub ? `<p class="cap">${esc(t.sub)}</p>` : ''}</div>${t.sideHtml || ''}</div>`;
    const ends = t.ends ? `<div class="row">${t.ends.map((e, i) => `<div class="${i ? 'r' : ''}">${e.big ? `<p class="name">${esc(e.big)}</p>` : ''}<p class="cap">${e.capHtml ?? esc(e.cap)}</p></div>`).join('')}</div>` : '';
    return `<article class="ticket ticket-${esc(t.kind || 'pass')}${t.small ? ' s' : ''}${t.thin ? ' thin' : ''}${t.only ? ' only-' + esc(t.only) : ''}"${attrs({ 'aria-label': t.label })}>` +
      (t.head ? `<div class="row cap"><span${t.headJa ? ' lang="ja"' : ''}>${esc(t.head)}</span>${t.headRightHtml || ''}</div>` : '') +
      big + (t.band ? '<div class="ticket-band"></div>' : '') + ends +
      (t.fields ? fields(t.fields, { cols: t.fieldCols }) : '') + (t.note ? `<p class="cap">${esc(t.note)}</p>` : '') + (t.stepsHtml || '') + acts(t.acts) + `</article>`;
  };

  /* via({ code?, color?, line, note? }) — line code box + line name + note (no colour in the data -> ink box) */
  /* the code square sits in a cell one line tall (.via-c), so it centres on the name's first line even when the name wraps (B) */
  const via = v => v ? `<span class="via">${v.code ? `<span class="via-c"><i class="code"${v.color ? ` style="--seg:${esc(v.color)}"` : ''}>${esc(v.code)}</i></span>` : ''}<b>${esc(v.line)}</b>${v.note ? `<span>${esc(v.note)}</span>` : ''}</span>` : '';

  /* rail({ items:[{ time, title | titleHtml, titleJa?, sub? | subHtml?, subDesk?, via?, right?, state?, href?, onclick?,
             only?, edge? }], oneLine?, phone3?, label? })
     oneLine (phone): each row on one line, the mode at the right; a desktop shows the mode under the title instead
     and never truncates.
     state: 'now' | 'done' | 'next'; a time that is not HH:MM (e.g. 每 4–6 分) is set in the caption size.
     subDesk: a longer line shown on a desktop only.
     phone3: on a phone only the first three rows show (.m3).
     only: 'd' = this row shows on a desktop only, 'm' = phone only (when the phone shows a window of the list
       that is not its start); edge: 'first' | 'last' = the row ends the line on a phone (no line beyond it).
     bodyHtml (C): a block after the captions, e.g. K.more() with the rest of a step's details.
     time (B): a date written M/D (12/13) is set like a time, in the name size.
     rightNum (B): `right` is a number (e.g. 9–16°), set in the name size on the title's first line.
     id (A): the row's id (scroll target). viaM (A): the mode sits at the right on a phone only (a desktop shows the
       ticket in bodyHtml instead, so the line is not named twice). */
  /* fold (A): { html, onclick? } — the whole row opens: the title and its captions are the toggle (a small ink ›
       at the end of the title line says so; no link text), html is what opens. A phone keeps it folded; a desktop
       lays it open (K.sync) and the row stays open (onclick may preventDefault there).
     An arrow (→ ▶) is always kept with the word after it, so it never ends a line on its own (A). */
  const bindArrow = h => String(h).replace(/([→▶])\s+/g, '$1&nbsp;');
  const rail = ({ items, oneLine, phone3, label }) => `<ol class="rail${phone3 ? ' m3' : ''}"${attrs({ 'aria-label': label })}>${items.map(it => {
    const title = bindArrow(it.titleHtml ?? esc(it.title));
    const h3 = `<h3${it.titleJa ? ' lang="ja"' : ''}>${it.href && !it.fold ? `<a${attrs({ href: it.href, onclick: it.onclick })}>${title}</a>` : title}</h3>`;
    const caps = `${it.sub || it.subHtml ? `<p class="cap">${it.subHtml ?? esc(it.sub)}</p>` : ''}${it.subDesk ? `<p class="cap only-d">${esc(it.subDesk)}</p>` : ''}${it.via && !it.viaM ? `<p class="cap${oneLine ? ' only-d' : ''}">${via(it.via)}</p>` : ''}`;
    const body = it.fold
      ? `<details class="more rail-more"><summary${attrs({ onclick: it.fold.onclick })}><span class="rail-sum">${h3}<i class="rail-chev" aria-hidden="true">›</i></span>${caps}</summary><div class="stack-s">${it.fold.html}</div></details>`
      : h3 + caps + (it.bodyHtml || '');
    return `<li class="rail-i${it.state ? ' is-' + it.state : ''}${it.only ? ' only-' + it.only : ''}${it.edge ? ' m-' + it.edge : ''}"${attrs({ id: it.id })}><time${/^\d{1,2}[:/]\d{2}$/.test(it.time) ? '' : ' class="t-text"'}>${esc(it.time)}</time><span class="rail-t"><i></i></span>` +
      `<div class="rail-b${oneLine ? ' one' : ''}">${body}</div>` +
      `<span class="rail-x${it.rightNum ? ' is-num' : ''}">${(oneLine || it.viaM) && it.via ? `<span class="only-m">${via(it.via)}</span>` : esc(it.right || '')}</span></li>`; }).join('')}</ol>`;

  /* strip([{ k, v, unit? }]) — facts on one line */
  const strip = list => `<dl class="strip">${list.map(f => `<div><dt class="cap">${esc(f.k)}</dt><dd>${esc(f.v)}${f.unit ? `<small>${esc(f.unit)}</small>` : ''}</dd></div>`).join('')}</dl>`;

  /* kv([{ k, v }]) */
  const kv = list => `<dl class="kv">${list.map(f => `<dt class="cap">${esc(f.k)}</dt><dd>${f.vHtml ?? esc(f.v)}</dd>`).join('')}</dl>`;

  /* sec({ title | titleHtml, note?, link?, bodyHtml, only?: 'd' | 'm' }) */
  const sec = s => `<section class="sec${s.only ? ' only-' + s.only : ''}"><div class="sec-h"><h2>${s.titleHtml ?? esc(s.title)}${s.note ? `　<span class="sec-note">${esc(s.note)}</span>` : ''}</h2>${s.link ? link(s.link) : ''}</div>${s.bodyHtml}</section>`;

  /* note({ text | html, link?, only?: 'd' | 'm' }) — the one sentence that matters, plus a way to the rest */
  const note = n => `<p class="row cap${n.only ? ' only-' + n.only : ''}"><span>${n.html ?? esc(n.text)}</span>${n.link ? link(n.link) : ''}</p>`;

  /* more({ label, bodyHtml, id?, data?: { key: value }, open? }) — everything else: folded on a phone, laid open on a
     desktop (K.sync() opens every details.more there and the kit hides its toggle)
     shut (A): folded on a desktop too, toggle kept — only for a long optional list (e.g. ten restaurants) */
  const more = m => `<details class="${m.shut ? 'fold' : 'more'}"${attrs({ id: m.id, open: !!m.open, ...Object.fromEntries(Object.entries(m.data || {}).map(([k, v]) => ['data-' + k, v])) })}><summary><span>${esc(m.label)}</span></summary><div class="stack-s">${m.bodyHtml}</div></details>`;

  /* links([{ label, href?, onclick?, ext? }]) — a wrapping row of ordinary links / actions (44px tall) */
  const links = list => (list = list.filter(Boolean)).length ? `<p class="links">${list.map(a => link(a)).join('')}</p>` : '';

  /* list([html, …]) — a plain list of sentences (inside a fold) */
  const list = items => `<ul class="list">${items.map(x => `<li>${x}</li>`).join('')}</ul>`;

  /* steps([{ type:'walk'|'rail'|'bus'|'or', label, code?, color? }], label?) — how to connect, one line:
     walk 5 分 › train [P] Port Liner 11 分 › walk 3 分. The line colour appears only on the code square. */
  const steps = (items, label = '轉乘步驟') => `<p class="steps"${attrs({ 'aria-label': label })}>${items.map((s, i) =>
    (i && s.type !== 'or' && items[i - 1].type !== 'or' ? '<span class="sep" aria-hidden="true">›</span>' : '') +
    (s.type === 'or' ? `<span class="sep">${esc(s.label || '或')}</span>`
      : `<span class="step">${ICONS[s.type === 'rail' ? 'train' : s.type] || ''}${s.code ? `<i class="code"${s.color ? ` style="--seg:${esc(s.color)}"` : ''}>${esc(s.code)}</i>` : ''}<span>${esc(s.label)}</span></span>`)).join('')}</p>`;

  /* map pieces (the Leaflet set-up stays in the page; these are its frame):
     mapSum({ deg?, km, lead, target, dir?, cap }) — small compass arrow + distance + "下一站 X，在東北方"
     dirs([{ deg?, no, name, dir, km, active? }]) — one row per place: arrow | number | name | direction | distance
     map({ id, cap, tools:[{ label, data:{key:value}, pressed }], hint, dialHtml?, dirsHtml }) — square map frame */
  const arrow = (deg, size) => `<svg class="dir-a" viewBox="0 0 26 26" aria-hidden="true">${deg == null ? '' : `<g transform="rotate(${Math.round(deg)} 13 13)"><path d="M13 3 L20 12 H15.5 V23 H10.5 V12 H6 Z" fill="currentColor"/></g>`}</svg>`;
  const mapSum = m => `<div class="map-sum">${arrow(m.deg)}<p><b class="name">${esc(m.km)}<small>km</small></b><span>${esc(m.lead)} <b>${esc(m.target)}</b>，${m.dir ? `在<b>${esc(m.dir)}</b>方` : '就在附近'}</span></p><p class="cap">${esc(m.cap)}</p></div>`;
  const dirs = items => `<ol class="dirs">${items.map(d => `<li${d.active ? ' class="is-on"' : ''}>${arrow(d.deg)}<i>${esc(d.no)}</i><b lang="ja">${esc(d.name)}</b><span><small>${esc(d.dir)}</small>${esc(d.km)} km</span></li>`).join('')}</ol>`;
  const map = m => `<div class="map stack-s" data-annai="${esc(m.id)}">` +
    /* (A) a tool may be an action: { label, onclick, pressed: null } (no on/off state); an empty cap draws only the tools */
    `<div class="row">${m.cap ? `<span class="cap">${esc(m.cap)}</span>` : ''}<span class="map-tools" role="group" aria-label="比例與底圖">${(m.tools || []).map(t => `<button type="button"${attrs({ ...Object.fromEntries(Object.entries(t.data || {}).map(([k, v]) => ['data-' + k, v])), onclick: t.onclick, 'aria-pressed': t.pressed === null ? null : String(!!t.pressed) })}>${esc(t.label)}</button>`).join('')}</span></div>` +
    `<div class="annai-map" id="${esc(m.id)}-map" role="img" aria-label="周邊案內圖，北朝上，紅圈為距離"><span class="map-north" aria-hidden="true"><svg viewBox="0 0 14 18"><path d="M7 0 L14 18 L7 13 L0 18 Z" fill="currentColor"/></svg><span lang="ja">北</span></span></div>` +
    `<div class="annai-dial" id="${esc(m.id)}-dial" hidden>${m.dialHtml || ''}</div>` +
    `<p class="cap" id="${esc(m.id)}-hint">${esc(m.hint || '')}</p>${m.dirsHtml || ''}</div>`;

  /* page({ main, side?, aside?, after? }) — arrays of HTML strings; the kit decides the columns.
     after: what comes after the first screen. On a phone it follows everything else; on a desktop it sits
     under the main column.
     layout (B): 'two' = two equal columns on a desktop (main | side, no third column);
       'wide-side' = two columns, the side the wide one (e.g. a summary beside its table).
     sticky (B): on a desktop the main column stays in view while the side scrolls.
     layout 'route' (A): a long route on the left, the side (map first) a narrower column that stays in view
       while the route scrolls; a side taller than the window scrolls inside itself.
     layout 'wide-main' (C): two columns on a desktop, the main the wide one (a long list beside a narrow side). */
  const page = p => `<div class="page${p.layout ? ' ' + esc(p.layout) : ''}${p.sticky ? ' sticky' : ''}"><div class="col col-main">${(p.main || []).join('')}</div>` +
    (p.side ? `<div class="col col-side">${p.side.join('')}</div>` : '') +
    (p.aside ? `<div class="col col-aside">${p.aside.join('')}</div>` : '') +
    (p.after && p.after.length ? `<div class="col col-after">${p.after.join('')}</div>` : '') + `</div>`;

  /* sync(): desktop (≥861px) opens every details.more (marked data-auto so it can be closed again); a phone keeps
     them folded except the ones the reader opened. Call after each render; it also runs on every breakpoint change. */
  const desk = typeof matchMedia === 'function' ? matchMedia('(min-width: 861px)') : null;
  const sync = () => {
    if (!desk || typeof document === 'undefined') return;
    document.querySelectorAll('details.more, details.open-d').forEach(d => {   /* open-d (C): opened on a desktop, its summary stays */
      if (desk.matches) { if (!d.open) { d.dataset.auto = '1'; d.open = true; } }
      else if (d.dataset.auto) { delete d.dataset.auto; d.open = false; }
    });
  };
  if (desk) desk.addEventListener('change', sync);

  /* ---------- (C) tabs, field, toggles, items, checks, choice, cols, sheet ---------- */
  const dataAttrs = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => ['data-' + k, v]));

  /* tabs({ items:[{ key, label, labelM? }], current, label, data = 'tab', scroll? }) — the sub-pages of one page as
     plain words (role=tab); the current one bold with an accent underline. labelM: a shorter label on a phone.
     data: the data-* name that carries each key. scroll: a long set stays on one line on a phone (scrolls inside
     itself); a desktop wraps it.
     heads (C): [{ label, row }] — an index: each item carries { row, col } and a desktop sets the tabs on a grid
     (the row head in the first column, e.g. a date; one column per kind, e.g. 早 / 午 / 茶 / 晚), so the same kind
     lines up down the rows. A phone keeps one scrolling line and hides the heads (give such items a labelM). */
  const tabs = t => `<div class="tabs${t.scroll ? ' scroll' : ''}${t.heads ? ' index' : ''}" role="tablist"${attrs({ 'aria-label': t.label })}>` +
    (t.heads || []).map(h => `<span class="tab-h cap" style="--r:${+h.row}" aria-hidden="true">${esc(h.label)}</span>`).join('') + `${t.items.map(i =>
    `<button type="button" class="tab" role="tab"${i.row ? ` style="--r:${+i.row};--c:${+i.col + 1}"` : ''}${attrs({ ['data-' + (t.data || 'tab')]: i.key, 'aria-selected': String(i.key === t.current), 'aria-controls': i.controls, onclick: i.onclick })}>` +
    `${i.labelM ? `<span class="only-d">${esc(i.label)}</span><span class="only-m">${esc(i.labelM)}</span>` : esc(i.label)}</button>`).join('')}</div>`;

  /* field({ id, label?, aria?, value?, type = 'text', size?: 'figure' | 'big', unit?, inline?, placeholder?,
     inputmode?, step?, submit? }) — an input on one ink underline, no box. size 'figure' is the page's one big
     number when it is typed in. inline: label, input and unit on one line (a small setting, e.g. a rate).
     submit: the label of a submit button at the end of the line (inside a <form>). */
  const field = f => `<div class="fld${f.size ? ' fld-' + f.size : ''}${f.inline ? ' fld-inline' : ''}">` +
    (f.label ? `<label class="cap"${attrs({ for: f.id })}>${esc(f.label)}</label>` : '') +
    `<div class="fld-row"><input class="fld-in"${attrs({ id: f.id, type: f.type || 'text', value: f.value, inputmode: f.inputmode, step: f.step, placeholder: f.placeholder, 'aria-label': f.label ? null : f.aria, autocomplete: 'off' })}>` +
    (f.unit ? `<span class="fld-u">${esc(f.unit)}</span>` : '') +
    (f.submit ? `<button class="act" type="submit"><span>${esc(f.submit)}</span></button>` : '') + `</div></div>`;

  /* toggles([{ label, pressed, onclick?, data?, aria? }], label?) — on/off words in a row (quick amounts, 想吃);
     pressed = bold with an ink underline. tgl(item) is one such button on its own. */
  const tgl = i => `<button type="button" class="tgl"${attrs({ 'aria-pressed': String(!!i.pressed), onclick: i.onclick, 'aria-label': i.aria, ...dataAttrs(i.data) })}>${esc(i.label)}</button>`;
  const toggles = (list, label) => `<p class="toggles" role="group"${attrs({ 'aria-label': label })}>${list.map(tgl).join('')}</p>`;

  /* items({ items:[{ no?, title | titleHtml, titleJa?, sub? | subHtml?, desk? | deskHtml?, xHtml? }], label? }) —
     a plain list, one thing per row, rows split by a 1px rule (no cards). Actions (xHtml: links, K.tgl) sit at the
     right on the title's first line. subHtml may be a list of caption lines; a line given as { html, only: 'd' }
     shows on a desktop only. desk: a longer text shown on a desktop only. */
  const capLines = i => [].concat(i.subHtml ?? (i.sub ? esc(i.sub) : [])).filter(Boolean)
    .map(x => typeof x === 'string' ? `<p class="cap">${x}</p>` : `<p class="cap only-${x.only}">${x.html}</p>`).join('');
  const items = ({ items: list, label }) => { const no = list.some(i => i.no != null); return `<ol class="items${no ? ' no' : ''}"${attrs({ 'aria-label': label })}>${list.map(i =>
    `<li class="item">${no ? `<span class="item-no">${esc(i.no ?? '')}</span>` : ''}<div class="item-b"><h3${i.titleJa ? ' lang="ja"' : ''}>${i.titleHtml ?? esc(i.title)}</h3>` +
    `${capLines(i)}${i.desk || i.deskHtml ? `<p class="only-d">${i.deskHtml ?? esc(i.desk)}</p>` : ''}${i.bodyHtml || ''}</div>` +
    `<div class="item-x">${i.xHtml || ''}</div></li>`).join('')}</ol>`; };
  /* items bodyHtml (A): a block under the captions (e.g. K.steps — a <p> cannot go inside a caption line) */

  /* checks({ items:[{ title, sub?, done, data? }], label? }) — a checklist drawn as a route: each item a stop,
     a checked item a solid stop. The stop is a real checkbox; the whole row is its label. A phone hides the
     caption of a checked item.
     opt (B): a list of options rather than a to-do list: no track between the stops, the title is bold only when
     checked, and a checked item stays ink and keeps its caption (e.g. fare add-ons).
     flow (C): on a wide desktop (≥1100px) the route runs on into a second column, like a newspaper column.
     todo (C): a to-do list: the box is square (a route stop is round), only the box ticks; the title is a summary
     whose caption opens under it — a phone shows the whole title (never cut), a desktop lays every caption open. */
  const checkBody = (i, todo) => todo && i.sub
    ? `<details class="check-b open-d"><summary><b>${esc(i.title)}</b></summary><span class="cap">${esc(i.sub)}</span></details>`
    : `<span class="check-b"><b>${esc(i.title)}</b>${i.sub ? `<span class="cap">${esc(i.sub)}</span>` : ''}</span>`;
  const checks = ({ items: list, label, opt, flow, todo }) => `<ol class="checks${opt ? ' opt' : ''}${flow ? ' flow' : ''}${todo ? ' todo' : ''}"${attrs({ 'aria-label': label })}>${list.map(i => todo
    ? `<li><div class="check"><label class="check-t"><input type="checkbox"${attrs({ checked: !!i.done, 'aria-label': i.title, ...dataAttrs(i.data) })}><span class="check-hit"></span></label>${checkBody(i, true)}</div></li>`
    : `<li><label class="check"><span class="check-t"><input type="checkbox"${attrs({ checked: !!i.done, ...dataAttrs(i.data) })}></span>${checkBody(i)}</label></li>`).join('')}</ol>`;

  /* head({ name, nameJa?, cap }) (C): a heading in the name size with a caption beside it (when it fits) — for a
     page whose lead is a name, not a number */
  const head = h => `<div class="head"><h2 class="name"${h.nameJa ? ' lang="ja"' : ''}>${esc(h.name)}</h2>${h.cap ? `<p class="cap">${esc(h.cap)}</p>` : ''}</div>`;

  /* choice({ items:[{ label | labelHtml, on, onclick }], label? }) — two answers side by side in two columns; the
     chosen one bold with a solid marker */
  const choice = ({ items: list, label }) => `<div class="choice" role="group"${attrs({ 'aria-label': label })}>${list.map(i =>
    `<button type="button" class="choice-o"${attrs({ 'aria-pressed': String(!!i.on), onclick: i.onclick })}><span class="choice-m"><i></i></span><span>${i.labelHtml ?? esc(i.label)}</span></button>`).join('')}</div>`;

  /* cols([html, …]) — equal pieces laid side by side: one column on a phone, two from 861px, three from 1100px */
  const cols = (list, n) => `<div class="cols${n === 2 ? ' n2' : ''}">${list.filter(Boolean).join('')}</div>`;   /* n = 2 (B): stays two on a wide desktop */

  /* ---------- (B) table, chart, key ---------- */

  /* table({ label, cols:[{ label, num?, only? }], groups:[{ head | headHtml, now?, rows:[[cell, …]] }] }) — a .tbl:
     one header row, then per group a heading row (e.g. the date) and its rows. A cell is an HTML string or
     { html, num?, only? }. num: right-aligned tabular figure. only: 'd' | 'm' = a column (or cell) shown when the
     table is wide (≥600px) / narrow (<600px) — a narrow table writes each row compactly by hiding 'd' columns and
     showing a .t-narrow line inside a cell (a table's own switch: it has room for its columns long before 861px).
     now: the group heading in --accent (today). */
  const table = t => {
    const cls = (o, c) => [(o.num ?? c.num) ? 'num' : '', (o.only || c.only) ? ((o.only || c.only) === 'd' ? 't-wide' : 't-narrow') : ''].filter(Boolean).join(' ');
    const td = (x, i) => { const o = typeof x === 'string' ? { html: x } : (x || {}); const c = cls(o, t.cols[i] || {}); return `<td${c ? ` class="${c}"` : ''}>${o.html ?? ''}</td>`; };
    return `<table class="tbl"${attrs({ 'aria-label': t.label })}><thead><tr>${t.cols.map(c => `<th scope="col"${cls({}, c) ? ` class="${cls({}, c)}"` : ''}>${esc(c.label || '')}</th>`).join('')}</tr></thead>` +
      t.groups.map(g => `<tbody>${g.head || g.headHtml ? `<tr class="grp"><td colspan="${t.cols.length}"${g.now ? ' class="now"' : ''}>${g.headHtml ?? esc(g.head)}</td></tr>` : ''}` +
        g.rows.map(r => `<tr>${r.map(td).join('')}</tr>`).join('') + `</tbody>`).join('') + `</table>`;
  };

  /* chart({ id, label, msg? }) — a frame of fixed height for a canvas chart (Chart.js draws into #id). msg is shown in
     the same frame (id-msg) until the chart is drawn, so loading / offline / drawn never move what follows. */
  const chart = c => `<div class="chart"><canvas${attrs({ id: c.id, role: 'img', 'aria-label': c.label })}></canvas><p class="cap"${attrs({ id: c.id + '-msg' })}>${esc(c.msg || '')}</p></div>`;

  /* key([{ label, mark: 'line' | 'dash' | 'dot', color? }]) — what the marks of a chart mean; color: a CSS colour
     (e.g. var(--wx-rain)) for a dot */
  const key = list => `<p class="key">${list.map(k => `<span><i class="${esc(k.mark || 'line')}"${k.color ? ` style="--c:${esc(k.color)}"` : ''}></i>${esc(k.label)}</span>`).join('')}</p>`;

  /* sheet({ head, headId?, close, closeLabel?, bodyHtml }) — the inside of a full-screen <dialog class="sheet">:
     a caption and a close action, then the body (e.g. a big K.ticket) */
  const sheet = s => `<div class="wrap sheet-in"><div class="row"><p class="cap"${attrs({ id: s.headId })}>${esc(s.head)}</p>` +
    `<button type="button" class="act"${attrs({ onclick: s.close, autofocus: true })}><span>${esc(s.closeLabel || '關閉')}</span></button></div>${s.bodyHtml}</div>`;

  /* ---------- (A) stop body ---------- */
  /* stop([html, …]) — everything about one stop of a route, stacked under its title (ticket, steps, text, links,
     status): use as K.rail item bodyHtml, usually inside K.more so a phone folds it. Empty pieces are dropped. */
  const stop = (list, o = {}) => `<div class="stop-b${o.only ? ' only-' + esc(o.only) : ''}${o.apart ? ' apart' : ''}">${list.filter(Boolean).join('')}</div>`;   // o.only: 'd' | 'm'; o.apart: twice the air before the next stop (entries that must read apart, e.g. the nine days)

  /* ---------- (A) long text as structure (DESIGN §6.5): K.lines, K.seq ----------
     The words are never changed: text is only cut at punctuation it already has. Input is plain text (escaped) or,
     with { html: true }, data HTML such as <strong>…</strong> (a cut never leaves a tag open). */
  const plainLen = h => String(h).replace(/<[^>]+>/g, '').trim().length;
  const balance = p => { let s = p; ['strong', 'b'].forEach(t => { const o = (s.match(new RegExp(`<${t}>`, 'g')) || []).length, c = (s.match(new RegExp(`</${t}>`, 'g')) || []).length;
    s = (c > o ? `<${t}>`.repeat(c - o) : '') + s + (o > c ? `</${t}>`.repeat(o - c) : ''); }); return s; };
  // cut after each mark in `marks`; a piece with no words of its own (a closing ）) stays with the one before it
  // an array is taken as already cut: items are text (escaped) or { html }; a string is cut at `re`
  // never cut inside （…）「…」『…』(…): a piece that leaves a bracket open is joined back to the next one with `join`
  const open = p => { const t = p.replace(/<[^>]+>/g, ''); return (t.match(/[（「『(]/g) || []).length - (t.match(/[）」』)]/g) || []).length; };
  const cut = (src, re, o, join = '') => (Array.isArray(src) ? src.filter(Boolean).map(x => typeof x === 'object' ? x.html : esc(x))
      : String(src ?? '').split(re).reduce((a, p) => (a.length && open(a[a.length - 1]) > 0 ? a[a.length - 1] += join + p : a.push(p), a), []).map(p => o.html ? p : esc(p)))
    .reduce((a, p) => (a.length && !/[\p{L}\p{N}]/u.test(p.replace(/<[^>]+>/g, '')) ? a[a.length - 1] += p : a.push(p), a), [])
    .map(p => balance(p.trim())).filter(p => plainLen(p));

  /* lines(text | [text | { html }, …], { html?, max?, more?, label?, cap?, only? }) — one sentence per line: a string
     is cut after 。；！？ (the mark is kept); an array is used as given. Every line on the same left edge, no bullets,
     at most 30em long. max: a phone shows the first `max` lines, the rest go into K.more (laid open on a desktop, so
     the list reads on); more: the fold's label (alone it means max 1); label: same as more. cap: caption size.
     only: 'd' | 'm'. */
  const lines = (src, o = {}) => {
    const all = cut(src, /(?<=[。；！？])/, o);
    const max = o.max || (o.more ? 1 : 0);
    const li = list => `<ul class="lines${o.cap ? ' cap' : ''}">${list.map(x => `<li>${x}</li>`).join('')}</ul>`;
    if (!all.length) return '';
    const body = !max || all.length <= max ? li(all)
      : li(all.slice(0, max)) + more({ label: o.more || o.label || `其餘 ${all.length - max} 句`, bodyHtml: li(all.slice(max)) });
    return o.only || (max && all.length > max) ? `<div class="lines-w${o.only ? ' only-' + esc(o.only) : ''}">${body}</div>` : body;
  };

  /* seq(text | [text | { html }, …], { html?, by?: '→' | '、', label? } | label) — a run of places or times as a
     sequence of steps. Each step is one unit (it moves to the next line whole); lines break only between steps, at
     the original mark (→ or 、), which opens the next step. Only when every step starts with HH:MM does it become a
     small route, one step per row: time | what; otherwise times stay where the text has them. */
  const seq = (src, o = {}) => {
    if (typeof o === 'string') o = { label: o };
    const by = o.by || '→';
    const re = by === '、' ? /、/ : /\s*→\s*/;
    const steps = cut(src, re, o, by === '、' ? '、' : ' → ');
    if (!steps.length) return '';
    const t = /^(?:<[^>]+>)*\d{1,2}:\d{2}/;
    // o.route (B): false = always a sequence (times stay where the sentence has them), e.g. a plan not every step of
    // which starts with a time
    if (o.route !== false && steps.length > 1 && steps.every(s => t.test(s))) {   // every step starts with a time: time | what
      return `<ol class="seq-t"${attrs({ 'aria-label': o.label })}>${steps.map(s => { const m = /^((?:<[^>]+>)*)(\d{1,2}:\d{2}(?:[–～-]\d{1,2}:\d{2})?)\s*/.exec(s);
        return `<li><time>${m ? m[2] : ''}</time><span>${m ? balance(m[1] + s.slice(m[0].length)) : s}</span></li>`; }).join('')}</ol>`;
    }
    // → opens the next step (a line never ends on an arrow); 、 closes its step (a line never starts with 、), so
    // every line starts on the same edge
    return `<p class="seq"${attrs({ 'aria-label': o.label })}>${steps.map((s, i) => by === '、'
      ? `<span class="seq-s"><span class="seq-c">${s}${i < steps.length - 1 ? '、' : ''}</span></span>`
      : `<span class="seq-s">${i ? `<span class="seq-a">${by}</span>` : ''}<span class="seq-c">${s}</span></span>`).join('')}</p>`;
  };

  return { sync, esc, ja, trip, hero, fields, acts, ticket, via, rail, strip, kv, sec, note, more, page, link, links, list, steps, mapSum, dirs, map, SHAPES, ICONS,
    tabs, field, tgl, toggles, items, checks, choice, cols, sheet, head,
    table, chart, key, stop, lines, seq };
})();
if (typeof module !== 'undefined') module.exports = K;
