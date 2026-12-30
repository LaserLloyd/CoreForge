  /* ---- <ui-window> --------------------------------------------------------- */

  class UIWindow extends global.HTMLElement {
    static get observedAttributes() {
      return ['heading', 'icon', 'badge', 'status', 'open', 'dock', 'width', 'height', 'min-width', 'min-height'];
    }

    constructor() {
      super();
      this.ui = { state: 'closed', order: 0, used: 0, done: false, loaded: false, asleep: false, from: null, told: '' };
      const sh = this.attachShadow({ mode: 'open' });
      const f = this.box = make('section', 'frame', { role: 'dialog' });
      const bar = this.bar = make('header', 'bar');
      this.grip = make('span', 'grip', { 'aria-hidden': 'true' });
      this.handle = make('button', 'handle', { 'aria-describedby': 'how' });
      this.iconBox = make('span', 'app-icon', { 'aria-hidden': 'true' });
      this.titleBox = make('span', 'title');
      this.statusBox = make('span', 'status');
      this.handle.append(this.iconBox, this.titleBox, this.statusBox);
      this.how = make('span', '', { id: 'how', hidden: '' });
      const own = make('slot', '', { name: 'bar' });
      this.layoutBtn = make('button', 'button layout', { 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
      this.minBtn = make('button', 'button minimise');
      this.closeBtn = make('button', 'button close');
      this.minBtn.append(shape('min'));
      this.closeBtn.append(shape('close'));
      bar.append(this.grip, this.handle, this.how, own, this.layoutBtn, this.minBtn, this.closeBtn);
      const body = make('div', 'body');
      body.append(make('slot'));
      this.divider = make('div', 'divider', { role: 'separator', 'aria-orientation': 'vertical', tabindex: '0' });
      f.append(bar, body, this.divider);
      ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'].forEach((dir) => {
        const edge = make('div', 'edge edge-' + dir, { 'aria-hidden': 'true' });
        f.append(edge);
        this.wireEdge(edge, dir);
      });
      this.ghost = make('div', 'ghost', { 'aria-hidden': 'true' });
      this.ghost.hidden = true;
      sh.append(f, this.ghost);
      this.wire();
    }

    connectedCallback() {
      // Vue sets attributes after it made the element and before it puts it in the page; a parser
      // or a script may do it later. A name is what makes it a window.
      if (this.name && wins.get(this.name) === this) { arrangeSoon(); return; }   // only moved
      const name = this.getAttribute('name');
      if (!name) { global.console.error('ui-window: give it a name', this); return; }
      if (wins.has(name) && wins.get(name).isConnected) { global.console.error('ui-window: two windows are named "' + name + '"', this); return; }
      this.name = name;
      wins.set(name, this);
      this.restore();
      this.paint();
      arrangeSoon();
    }

    disconnectedCallback() {
      // A framework may take an element out and put it back in the same breath.
      Promise.resolve().then(() => {
        if (this.isConnected || wins.get(this.name) !== this) return;
        wins.delete(this.name);
        if (this.release) { this.release(); this.release = null; }
        arrangeSoon();
      });
    }

    attributeChangedCallback(attr, before, now) {
      if (!this.name || before === now) return;
      if (attr === 'open') { if (now !== null) open(this.name); else close(this.name); return; }
      this.paint();
      arrangeSoon();
    }

    // What was saved wins over the page's own first state.
    restore() {
      const s = this.ui, was = saved.wins[this.name];
      // A phone shows one window over everything, so a page never starts underneath one.
      s.state = was ? (was.state === 'open' && isPhone() ? 'min' : was.state) : this.hasAttribute('open') ? 'open' : 'closed';
      s.order = was ? was.order : s.state === 'closed' ? 0 : ++seq;
      s.done = !!(was && was.done && was.state === 'min');
      s.used = s.state === 'closed' ? 0 : s.order;
      if (s.state === 'closed') this.unload(false);
    }

    label() { return this.getAttribute('heading') || this.name || ''; }
    sides() { const d = this.getAttribute('dock'); return d === null ? SIDES : d.split(/\s+/).filter((x) => SIDES.includes(x)); }
    firstLayout() { const l = this.getAttribute('layout'); return LAYOUTS.includes(l) ? l : 'float'; }
    sizes() {
      const n = (attr, or, least) => { const v = parseInt(this.getAttribute(attr), 10); return Math.max(least, v > 0 ? v : or); };
      return { w: n('width', 1040, 240), h: n('height', 760, 200), minW: n('min-width', 360, 240), minH: n('min-height', 240, 160) };
    }
    hasFocus() { const at = doc.activeElement; return at === this || (at !== null && this.contains(at)); }
    focusBar() { if (this.ui.shown) this.handle.focus({ preventScroll: true }); }

    paint() {
      const name = this.label();
      this.box.setAttribute('aria-label', name);
      this.titleBox.textContent = name;
      this.statusBox.textContent = this.getAttribute('status') || '';
      const icon = appIcon(this);
      this.iconBox.replaceChildren(...(icon ? [icon] : []));
      this.how.textContent = isPhone() ? '' : UI.t('winMove', this, { name });
      label(this.minBtn, UI.t('winMinimise', this));
      label(this.closeBtn, UI.t('winClose', this, { name }));
      label(this.layoutBtn, UI.t('winLayout', this));
      this.divider.setAttribute('aria-label', UI.t('winDivider', this));
      switchers.forEach((sw) => sw.paint());
    }

    // Draws the window as `as` ('float' | 'left' | 'right' | 'full' | 'sheet'), or takes it off the page.
    draw(as, order) {
      const s = this.ui, f = this.box;
      s.shown = !!as;
      if (as) {
        if (!s.loaded && this.hasAttribute('lazy')) { s.loaded = true; s.asleep = false; emit(this, 'ui-load'); }
        this.setAttribute('data-ui-layout', as);
        f.style.setProperty('--ui-window-order', order);
        if (as === 'sheet') ['left', 'top', 'width', 'height'].forEach((k) => f.style.removeProperty(k));
        else if (as === 'float') {
          const a = floatArea(), r = clampRect(prefs(this.name).rect, this.sizes(), a, isRtl());
          box(f, a.x + r.x, a.y + r.y, r.w, r.h);
        } else if (as === 'full') {
          const a = floatArea();
          box(f, a.x, a.y, a.w, a.h);
        } else {
          const a = area();
          box(f, as === 'left' ? a.x : a.x + a.w - s.dockW, a.y, s.dockW, a.h);
          const max = a.w - MIN_PAGE;
          [['aria-valuemin', Math.min(max, this.sizes().minW)], ['aria-valuemax', max], ['aria-valuenow', s.dockW]].forEach(([k, v]) => this.divider.setAttribute(k, v));
        }
        this.layoutBtn.replaceChildren(shape(as === 'sheet' ? 'full' : as));
      } else this.closeMenu(false);
      if (this.getAttribute('data-ui-state') !== s.state) this.setAttribute('data-ui-state', s.state);
      const told = as || '';
      if (told !== s.told) { s.told = told; if (as) emit(this, 'ui-layout', { layout: as }); }
      // The phone's Back minimises a window that fills the screen.
      if (as === 'sheet' && !this.release) {
        this.release = UI.back(() => { this.release = null; minimise(this.name, { pointer: true, by: 'back' }); });
      } else if (as !== 'sheet' && this.release) { this.release(); this.release = null; }
    }

    // Content that is loaded on demand (`lazy`, an <iframe> for one) goes; the pill stays.
    unload(asleep) {
      const s = this.ui;
      if (!s.loaded) { s.asleep = asleep && s.asleep; return; }
      s.loaded = false;
      s.asleep = asleep;
      emit(this, 'ui-unload');
    }

    wire() {
      const name = () => this.name;
      const front = () => { if (this.ui.state === 'open' && shownFirst()[0] !== this) { this.ui.used = ++seq; arrangeSoon(); } };
      this.addEventListener('pointerdown', front, true);
      this.addEventListener('focusin', front);
      this.minBtn.addEventListener('click', (e) => minimise(name(), { pointer: e.detail > 0, by: 'button' }));
      this.closeBtn.addEventListener('click', () => close(name()));
      this.layoutBtn.addEventListener('click', () => (this.menu ? this.closeMenu(true) : this.openMenu()));
      this.handle.addEventListener('dblclick', () => this.toggleFull());
      this.handle.addEventListener('keydown', (e) => this.onHandleKey(e));
      this.addEventListener('keydown', (e) => {
        // Escape belongs to a menu, dialog or picture above the window first.
        if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
        if (this.menu) { e.preventDefault(); this.closeMenu(true); return; }
        if (UI.layers.isOpen(this)) return;
        e.preventDefault();
        minimise(name(), { by: 'escape' });
      });
      let from = null, zone = null, rect = null;
      const abort = () => { mark(this.box, 'moving', false); this.ghost.hidden = true; };
      UI.drag(this.handle, {
        filter: () => !isPhone(),
        start: (d) => {
          const a = floatArea(), at = this.box.getBoundingClientRect();
          let grabX = d.x - d.dx - at.left, grabY = d.y - d.dy - at.top;
          if (this.ui.next !== 'float') {
            // Pulled off a side: its own size again, under the pointer.
            const size = clampRect(prefs(this.name).rect, this.sizes(), a, isRtl());
            grabX = Math.min(size.w - 40, Math.max(40, size.w / 2));
            grabY = 16;
            setPrefs(this.name, { layout: 'float', rect: { x: d.x - a.x - grabX, y: d.y - a.y - grabY, w: size.w, h: size.h } });
            arrange();
          }
          from = { grabX, grabY };
          mark(this.box, 'moving', true);
        },
        move: (d) => {
          const a = floatArea();
          const now = clampRect(prefs(this.name).rect, this.sizes(), a, isRtl());
          rect = clampRect({ x: d.x - a.x - from.grabX, y: d.y - a.y - from.grabY, w: now.w, h: now.h }, this.sizes(), a, isRtl());
          box(this.box, a.x + rect.x, a.y + rect.y, rect.w, rect.h);
          zone = snapAt(d.x - a.x, d.y - a.y, a, this.sides());
          this.showGhost(zone);
        },
        end: (d) => {
          abort();
          if (rect) setPrefs(this.name, { rect, layout: 'float' });
          if (zone && !d.cancelled) layout(this.name, zone); else { arrange(); save(); }
          rect = zone = null;
        }
      });
      // On a phone the bar is pulled down to put the window away.
      UI.drag(this.bar, {
        filter: (e) => isPhone() && !e.composedPath().some((n) => n !== this.handle && n.tagName === 'BUTTON'),
        start: (d) => (d.dy > Math.abs(d.dx) ? undefined : false),
        move: (d) => { if (!UI.reducedMotion()) this.box.style.transform = 'translateY(' + Math.max(0, d.dy) + 'px)'; },
        end: (d) => {
          this.box.style.transform = '';
          if (!d.cancelled && (d.dy > SHEET_PULL || (d.dy > 24 && d.vy > 0.6))) minimise(this.name, { pointer: true, by: 'pull' });
        }
      });
      let startW = 0;
      const setWidth = (w) => {
        const total = area().w - (docks[this.ui.next === 'left' ? 'right' : 'left'] || 0);
        setPrefs(this.name, { ratio: Math.min(0.99, Math.max(0.01, w / total)) });
        arrange();
      };
      UI.drag(this.divider, {
        slop: 1,
        start: () => { startW = this.ui.dockW; mark(this.box, 'moving', true); },
        move: (d) => setWidth(startW + (this.ui.next === 'left' ? d.dx : -d.dx)),
        end: () => { abort(); save(); }
      });
      this.divider.addEventListener('keydown', (e) => {
        const grow = this.ui.next === 'left' ? 'ArrowRight' : 'ArrowLeft', shrink = grow === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
        const step = e.shiftKey ? STEP_BIG : STEP;
        const w = { [grow]: this.ui.dockW + step, [shrink]: this.ui.dockW - step, Home: 0, End: 1e5 }[e.key];
        if (w === undefined) return;
        e.preventDefault();
        setWidth(w);
        save();
      });
    }

    wireEdge(edge, dir) {
      let start = null, rect = null;
      UI.drag(edge, {
        slop: 1,
        filter: () => this.ui.next === 'float' && !isPhone(),
        start: () => { start = clampRect(prefs(this.name).rect, this.sizes(), floatArea(), isRtl()); mark(this.box, 'moving', true); },
        move: (d) => {
          const a = floatArea();
          rect = resizeRect(start, dir, d.dx, d.dy, this.sizes(), a);
          box(this.box, a.x + rect.x, a.y + rect.y, rect.w, rect.h);
        },
        end: () => {
          mark(this.box, 'moving', false);
          if (rect) setPrefs(this.name, { rect });
          rect = null;
          arrange();
          save();
        }
      });
    }

    toggleFull() { if (!isPhone()) layout(this.name, this.ui.next === 'full' ? 'float' : 'full'); }

    onHandleKey(e) {
      if (isPhone() || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.toggleFull(); return; }
      const step = e.shiftKey ? STEP_BIG : STEP;
      const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!by || this.ui.next !== 'float') return;
      e.preventDefault();
      const a = floatArea(), r = clampRect(prefs(this.name).rect, this.sizes(), a, isRtl());
      const next = e.altKey ? { x: r.x, y: r.y, w: r.w + by[0], h: r.h + by[1] } : { x: r.x + by[0], y: r.y + by[1], w: r.w, h: r.h };
      setPrefs(this.name, { rect: clampRect(next, this.sizes(), a, isRtl()) });
      arrange();
      save();
    }

    showGhost(zone) {
      const g = this.ghost;
      g.hidden = !zone;
      if (!zone) return;
      const a = area();
      const w = zone === 'full' ? null : dockWidth(prefs(this.name).ratio, a.w - (docks[zone === 'left' ? 'right' : 'left'] || 0), this.sizes().minW);
      if (w) box(g, zone === 'left' ? a.x : a.x + a.w - w, a.y, w, a.h); else box(g, a.x, a.y, a.w, a.h);
    }

    openMenu() {
      const menu = this.menu = make('div', 'menu', { role: 'menu', 'aria-label': UI.t('winLayout', this) });
      const words = { float: 'winFloat', left: 'winDockLeft', right: 'winDockRight', full: 'winFull' };
      LAYOUTS.filter((l) => !SIDES.includes(l) || this.sides().includes(l)).forEach((l) => {
        const item = make('button', l === this.ui.next ? 'menu-item menu-item-on' : 'menu-item', { role: 'menuitemradio', tabindex: '-1', 'aria-checked': String(l === this.ui.next) });
        item.append(shape(l), doc.createTextNode(UI.t(words[l], this)));
        item.addEventListener('click', () => { this.closeMenu(true); layout(this.name, l); });
        menu.append(item);
      });
      const items = [...menu.children];
      menu.addEventListener('keydown', (e) => {
        const i = items.indexOf(this.shadowRoot.activeElement), n = items.length;
        const to = { ArrowDown: (i + 1) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); items[to].focus(); }
        if (e.key === 'Tab') this.closeMenu(false);
      });
      this.bar.append(menu);
      this.layoutBtn.setAttribute('aria-expanded', 'true');
      (items.find((n) => n.getAttribute('aria-checked') === 'true') || items[0]).focus();
      this.outside = (e) => { const path = e.composedPath(); if (!path.includes(menu) && !path.includes(this.layoutBtn)) this.closeMenu(false); };
      doc.addEventListener('pointerdown', this.outside, true);
    }

    closeMenu(refocus) {
      if (!this.menu) return;
      this.menu.remove();
      this.menu = null;
      doc.removeEventListener('pointerdown', this.outside, true);
      this.layoutBtn.setAttribute('aria-expanded', 'false');
      if (refocus) this.layoutBtn.focus({ preventScroll: true });
    }
  }

