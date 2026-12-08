// Interactive qualitative-results explorer.
// Data: window.VMLA_QUAL (static/data/qualitative.js, built by tools/build_qualitative.py)
(function () {
  const data = window.VMLA_QUAL;
  const root = document.getElementById('explorer');
  if (!data || !root) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const poster = v => v.replace(/\.mp4$/, '.jpg');
  const fmt = n => n.toLocaleString('en-US');

  const state = { tab: 0, dir: 't2m', idx: 0 };
  const DIR_LABEL = { t2m: 'Text → Motion', m2t: 'Motion → Text' };
  const dirsOf = t => [...new Set(t.samples.filter(x => x.dir).map(x => x.dir))].sort().reverse(); // t2m first
  const isMixed = t => dirsOf(t).length > 1;
  function samples() {
    const t = data.tabs[state.tab];
    return isMixed(t) ? t.samples.filter(x => x.dir === state.dir) : t.samples;
  }

  root.innerHTML = `
    <div class="seg" role="tablist" aria-label="Qualitative examples">
      ${data.tabs.map((t, i) => `<button role="tab" aria-selected="${i === 0}" data-i="${i}">${esc(t.label)}</button>`).join('')}
    </div>
    <div class="ex-shell">
      <div class="ex-bar">
        <div class="ex-dir" id="ex-dir" role="group" aria-label="Retrieval direction"></div>
        <div class="ex-count"><span class="eyebrow">Sample</span> <span id="ex-count"></span></div>
        <div class="ex-strip" id="ex-strip" role="group" aria-label="Samples"></div>
        <div class="ex-arrows">
          <button type="button" id="ex-prev" aria-label="Previous sample">←</button>
          <button type="button" id="ex-next" aria-label="Next sample">→</button>
        </div>
      </div>
      <div class="ex-stage" id="ex-stage" tabindex="0" aria-live="polite"></div>
      <p class="ex-note" id="ex-note"></p>
    </div>`;

  const stage = root.querySelector('#ex-stage');
  const strip = root.querySelector('#ex-strip');
  const count = root.querySelector('#ex-count');
  const note = root.querySelector('#ex-note');
  const dirBox = root.querySelector('#ex-dir');

  function video(src, cls = '') {
    return `<video class="${cls}" src="${esc(src)}" poster="${esc(poster(src))}" autoplay muted loop playsinline preload="auto"></video>`;
  }

  function rankBadge(m) {
    const ok = m.gt_rank === 1;
    return `<span class="ex-rank ${ok ? 'is-ok' : ''}">GT rank <b>${m.gt_rank}</b> / ${fmt(m.n_gallery)}</span>`;
  }

  function tag(label) {
    if (label === 'gt') return '<span class="ex-tag is-gt">ground truth</span>';
    if (label === 'mirror_twin') return '<span class="ex-tag is-mirror">mirror twin</span>';
    if (label === 'same_caption') return '<span class="ex-tag">same caption as GT</span>';
    return '';
  }

  function methodHead(m, multi) {
    return `<div class="ex-mhead">${multi ? `<span class="ex-mname ${m.name === 'Ours' ? 'is-ours' : ''}">${esc(m.name)}</span>` : ''}${rankBadge(m)}</div>`;
  }

  function renderT2M(s) {
    const multi = s.methods.length > 1;
    return `
      <div class="ex-query">
        <div>
          <p class="eyebrow">Query text</p>
          <p class="ex-qtext">“${esc(s.query.caption)}”</p>
        </div>
        <figure class="ex-gt">
          ${video(s.gt.video)}
          <figcaption>Ground truth</figcaption>
        </figure>
      </div>
      ${s.methods.map(m => `
        <div class="ex-method">
          ${methodHead(m, multi)}
          <div class="ex-grid">
            ${m.top.map(t => `
              <figure class="ex-tile ${t.label === 'gt' ? 'is-gt' : ''} ${t.label === 'mirror_twin' ? 'is-mirror' : ''}">
                <div class="ex-vid">${video(t.video)}<span class="ex-num">#${t.rank}</span></div>
                <figcaption>${tag(t.label)}<span class="ex-cap">${esc(t.caption)}</span></figcaption>
              </figure>`).join('')}
          </div>
        </div>`).join('')}`;
  }

  function renderM2T(s) {
    const multi = s.methods.length > 1;
    return `
      <div class="ex-m2t">
        <figure class="ex-qvid">
          <p class="eyebrow">Query motion</p>
          <div class="ex-vid">${video(s.query.video)}</div>
          <figcaption><span class="ex-tag is-gt">ground truth</span><span class="ex-cap">${esc(s.gt.caption)}</span></figcaption>
        </figure>
        <div class="ex-lists">
          ${s.methods.map(m => `
            <div class="ex-method">
              ${methodHead(m, multi)}
              <ol class="ex-list">
                ${m.top.map(t => `
                  <li class="${t.label === 'gt' ? 'is-gt' : ''} ${t.label === 'mirror_twin' ? 'is-mirror' : ''}">
                    <span class="ex-num">#${t.rank}</span>
                    <span>${esc(t.caption)} ${tag(t.label)}</span>
                  </li>`).join('')}
              </ol>
            </div>`).join('')}
        </div>
      </div>`;
  }

  function renderCls(s) {
    return `
      <div class="ex-m2t">
        <figure class="ex-qvid">
          <p class="eyebrow">Query motion</p>
          <div class="ex-vid">${video(s.video)}</div>
          <figcaption><span class="ex-tag is-gt">ground truth: ${esc(s.gt)}</span><span class="ex-cap">Action: ${esc(s.action)}</span></figcaption>
        </figure>
        <div class="ex-lists">
          ${s.methods.map(m => `
            <div class="ex-method">
              <div class="ex-mhead">
                <span class="ex-mname ${m.name === 'Ours' ? 'is-ours' : ''}">${esc(m.name)}</span>
                <span class="ex-rank ${m.correct ? 'is-ok' : 'is-ng'}">${m.correct ? '✓' : '✗'} predicts <b>${esc(m.pred)}</b></span>
              </div>
              <div class="ex-bars">
                ${s.labels.map(l => {
                  const v = m.confidence[l] || 0;
                  const cls = l === m.pred ? (m.correct ? 'is-ok' : 'is-ng') : (l === s.gt ? 'is-gt' : '');
                  return `<div class="ex-barrow ${cls}"><span>${esc(l)}</span><div class="ex-track"><i style="width:${(v * 100).toFixed(1)}%"></i></div><span>${Math.round(v * 100)}%</span></div>`;
                }).join('')}
              </div>
            </div>`).join('')}
        </div>
      </div>`;
  }

  function render() {
    const tab = data.tabs[state.tab];
    const list = samples();
    const s = list[state.idx];
    stage.querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
    stage.innerHTML = s.type === 'classification' ? renderCls(s) : s.dir === 't2m' ? renderT2M(s) : renderM2T(s);
    count.textContent = `${pad(state.idx + 1)} / ${pad(list.length)}`;
    note.textContent = typeof tab.note === 'string' ? tab.note : (tab.note[state.dir] || '');
    strip.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === state.idx)));
    const cur = strip.children[state.idx];
    // scroll the strip only horizontally; scrollIntoView would also scroll the page
    if (cur) {
      const r = cur.getBoundingClientRect(), sr = strip.getBoundingClientRect();
      strip.scrollTo({ left: strip.scrollLeft + r.left - sr.left - (sr.width - r.width) / 2, behavior: 'smooth' });
    }
    syncVideos();
  }

  // restart all clips together so that motions can be compared side by side
  function syncVideos() {
    const vids = Array.from(stage.querySelectorAll('video'));
    let ready = 0;
    vids.forEach(v => {
      const go = () => { if (++ready === vids.length) vids.forEach(x => { x.currentTime = 0; x.play().catch(() => {}); }); };
      if (v.readyState >= 3) go(); else v.addEventListener('canplay', go, { once: true });
    });
  }

  function buildStrip() {
    const n = samples().length;
    strip.innerHTML = Array.from({ length: n }, (_, j) => `<button type="button" data-j="${j}">${pad(j + 1)}</button>`).join('');
  }

  function setDir(dir) {
    state.dir = dir; state.idx = 0;
    dirBox.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dir === dir)));
    buildStrip();
    render();
  }

  function setTab(i, dir) {
    state.tab = i; state.idx = 0;
    root.querySelectorAll('.seg [role="tab"]').forEach((b, j) => b.setAttribute('aria-selected', String(j === i)));
    const t = data.tabs[i];
    const dirs = dirsOf(t);
    state.dir = dirs.includes(dir) ? dir : (dirs[0] || 't2m');
    dirBox.hidden = !isMixed(t);
    dirBox.innerHTML = isMixed(t)
      ? dirs.map(d => `<button type="button" data-dir="${d}" aria-pressed="${d === state.dir}">${DIR_LABEL[d]}</button>`).join('')
      : '';
    buildStrip();
    render();
  }

  function step(d) {
    const n = samples().length;
    state.idx = (state.idx + d + n) % n;
    render();
  }

  root.querySelectorAll('.seg [role="tab"]').forEach(b => b.addEventListener('click', () => setTab(+b.dataset.i)));
  strip.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { state.idx = +b.dataset.j; render(); } });
  dirBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.dir !== state.dir) setDir(b.dataset.dir); });
  root.querySelector('#ex-prev').addEventListener('click', () => step(-1));
  root.querySelector('#ex-next').addEventListener('click', () => step(1));
  root.addEventListener('keydown', e => {
    if (e.target.closest('.seg')) return;
    if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
  });

  // pause clips while the explorer is off screen
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      stage.querySelectorAll('video').forEach(v => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()));
    }).observe(root);
  }

  // deep link: #ex=<tab-id>[-t2m|-m2t][-<sample number>], e.g. #ex=klg-m2t-3
  const m = /ex=([a-z0-9]+)(?:-(t2m|m2t))?(?:-(\d+))?/.exec(location.hash);
  const t0 = m ? Math.max(0, data.tabs.findIndex(t => t.id === m[1])) : 0;
  setTab(t0, m && m[2]);
  if (m && m[3]) { state.idx = Math.min(Math.max(+m[3] - 1, 0), samples().length - 1); buildStrip(); render(); }
})();
