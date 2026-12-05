// Table of contents: numbers the h2/h3 headings, lists them with every simulation marked, and shows the list
// (1) in a menu behind a hamburger button fixed at the top right, reachable from anywhere on the page, and
// (2) as a fixed side column on wide screens. Highlights the section in view.
(function () {
  const main = document.querySelector('main');
  const nodes = [...main.querySelectorAll('h2[id], h3[id], .sim[id]')];
  let n2 = 0, n3 = 0, simN = 0;
  const items = []; // {level, text, id, sim, el}
  for (const el of nodes) {
    if (el.classList.contains('sim')) {
      simN++;
      const cap = el.nextElementSibling && el.nextElementSibling.querySelector('b');
      const m = cap ? cap.textContent.match(/^(Sim \w+)\.\s*(.*?)\.?$/) : null;   // label comes from the caption, e.g. "Sim 1b"
      items.push({ level: 4, text: m ? `${m[1]} · ${m[2]}` : `Sim ${simN}`, id: el.id, sim: true, el });
      continue;
    }
    const isRef = el.id === 'references';
    let num = '';
    if (el.tagName === 'H2') { if (!isRef) { n2++; n3 = 0; num = `${n2}`; } }
    else num = `${n2}.${++n3}`;
    const text = el.textContent;
    if (num) el.insertAdjacentHTML('afterbegin', `<span class="num">${num}</span>`);
    items.push({ level: el.tagName === 'H2' ? 2 : 3, text: num ? `${num}  ${text}` : text, id: el.id, el });
  }

  function build() {
    const ol = document.createElement('ol');
    const top = document.createElement('li'), ta = document.createElement('a');
    top.className = 'toc-top'; ta.href = '#top'; ta.textContent = 'In short';
    ta.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); history.replaceState(null, '', location.pathname); });
    top.append(ta); ol.append(top);
    for (const it of items) {
      const li = document.createElement('li'), a = document.createElement('a');
      li.className = `toc-l${it.level}${it.sim ? ' toc-sim' : ''}`;
      a.href = '#' + it.id; a.textContent = it.text; a.dataset.target = it.id;
      li.append(a); ol.append(li);
    }
    return ol;
  }

  // side column (wide screens)
  const side = document.getElementById('toc');
  side.innerHTML = '<div class="toc-head">Contents</div>'; side.append(build());

  // hamburger menu (all screens)
  const btn = document.createElement('button');
  btn.id = 'toc-button'; btn.type = 'button'; btn.setAttribute('aria-label', 'Contents'); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const menu = document.createElement('nav');
  menu.id = 'toc-menu'; menu.setAttribute('aria-label', 'Contents'); menu.hidden = true;
  menu.innerHTML = '<div class="toc-head">Contents <span class="toc-key">▶ = simulation</span></div>';
  menu.append(build());
  document.body.append(btn, menu);
  const setOpen = open => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) { const a = menu.querySelector('a.active'); a && a.scrollIntoView({ block: 'center' }); } };
  btn.addEventListener('click', e => { e.stopPropagation(); setOpen(menu.hidden); });
  menu.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
  const old = document.getElementById('toc-mobile'); old && old.remove();

  // highlight the section in view (headings only; sims stay marked by their icon)
  const allLinks = [...document.querySelectorAll('#toc a, #toc-menu a')];
  const heads = items.filter(i => !i.sim);
  const spy = () => {
    let cur = heads[0];
    for (const h of heads) if (h.el.getBoundingClientRect().top < 120) cur = h;
    allLinks.forEach(a => a.classList.toggle('active', a.dataset.target === cur.id));
  };
  addEventListener('scroll', spy, { passive: true }); spy();
})();
