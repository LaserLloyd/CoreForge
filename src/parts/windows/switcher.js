  /* ---- <ui-switcher>: the pills ------------------------------------------- */

  class UISwitcher extends global.HTMLElement {
    constructor() {
      super();
      const sh = this.attachShadow({ mode: 'open' });
      this.bar = make('div', 'bar', { role: 'toolbar' });
      this.row = make('div', 'row');
      this.bar.append(this.row);
      sh.append(this.bar);
      this.stop = '';
      this.row.addEventListener('scroll', () => this.fade(), { passive: true });
      this.bar.addEventListener('keydown', (e) => this.onKey(e));
    }

    connectedCallback() { switchers.add(this); this.paint(); arrangeSoon(); }
    disconnectedCallback() { Promise.resolve().then(() => { if (!this.isConnected) { switchers.delete(this); arrangeSoon(); } }); }

    list() {
      const all = this.getAttribute('show') === 'all';
      return [...wins.values()].filter((el) => el.ui.state === 'min' || (all && el.ui.state === 'open')).sort((a, b) => a.ui.order - b.ui.order);
    }
    fixed() { return this.getAttribute('place') !== 'inline'; }
    taken() { if (!this.fixed() || !this.hasAttribute('data-ui-filled')) return null; const r = this.bar.getBoundingClientRect(); return r.height ? r : null; }
    items() { return [...this.row.querySelectorAll('button')]; }
    hasFocus() { return doc.activeElement === this; }
    focusPill(name) {
      const b = this.items().find((n) => n.dataset.name === name && n.dataset.kind === 'main');
      if (b) this.focusItem(b);
      return !!b;
    }
    focusItem(b) {
      this.items().forEach((n) => { n.tabIndex = n === b ? 0 : -1; });
      this.stop = b.dataset.name + ' ' + b.dataset.kind;
      b.focus();
    }

    draw(a, taken, sheet) {
      this.paint();
      // Out of the way while a phone's keyboard is up.
      const view = global.visualViewport;
      this.toggleAttribute('data-ui-keyboard', isPhone() && !!view && global.innerHeight - view.height * view.scale > 150);
      if (!this.fixed()) { ['left', 'width', '--ui-switcher-edge'].forEach((k) => this.bar.style.removeProperty(k)); return; }
      const left = sheet ? 0 : a.x + (taken.left || 0), top = this.getAttribute('place') === 'top';
      const st = this.bar.style;
      st.left = left + 'px';
      st.width = Math.max(0, (sheet ? root.clientWidth || global.innerWidth : a.w - (taken.left || 0) - (taken.right || 0))) + 'px';
      st.setProperty('--ui-switcher-edge', (sheet ? 0 : top ? a.y : global.innerHeight - a.y - a.h) + 'px');
      const r = this.taken();
      root.style.setProperty('--ui-switcher-' + (top ? 'top' : 'bottom'), (r ? Math.round(r.height) : 0) + 'px');
      this.fade();
    }

    paint() {
      const list = this.list();
      this.bar.setAttribute('aria-label', UI.t('winSwitcher', this));
      const at = this.shadowRoot.activeElement, x = this.row.scrollLeft;
      this.toggleAttribute('data-ui-filled', list.length > 0);
      this.row.replaceChildren(...list.map((el) => this.pill(el)));
      const items = this.items();
      const keep = items.find((b) => b.dataset.name + ' ' + b.dataset.kind === this.stop) || items[0];
      items.forEach((b) => { b.tabIndex = b === keep ? 0 : -1; });
      this.row.scrollLeft = x;
      // Drawn again under the focus: the same button has it still.
      if (at && at.dataset.name) { const b = items.find((n) => n.dataset.name === at.dataset.name && n.dataset.kind === at.dataset.kind); if (b) b.focus({ preventScroll: true }); }
      this.fade();
    }

    pill(el) {
      const s = el.ui, name = el.label(), status = el.getAttribute('status') || '', badge = parseInt(el.getAttribute('badge'), 10);
      const state = [s.done && 'done', s.asleep && 'asleep', el.hasAttribute('busy') && 'busy', s.state === 'open' && 'open'].filter(Boolean);
      const wrap = make('span', ['pill'].concat(state.map((x) => 'pill-' + x)).join(' '));
      const main = make('button', 'pill-main');
      const icon = appIcon(el);
      if (icon) main.append(icon);
      const text = make('span', 'pill-name');
      text.textContent = name;
      main.append(text);
      const small = s.asleep ? UI.t('winPaused', this) : status;
      if (small) { const n = make('span', 'pill-status'); n.textContent = small; main.append(n); }
      if (badge > 0) { const n = make('span', 'pill-badge'); n.textContent = Math.min(badge, 999); main.append(n); }
      const full = [name, status, badge > 0 && String(badge)].filter(Boolean).join(', ');
      label(main, s.asleep ? UI.t('winAsleep', this, { name }) : s.done ? UI.t('winFinished', this, { name: full }) : UI.t('winRestore', this, { name: full }));
      main.setAttribute('aria-keyshortcuts', 'Delete');
      if (this.getAttribute('show') === 'all') main.setAttribute('aria-pressed', String(s.state === 'open'));
      main.addEventListener('click', () => {
        if (s.state === 'open' && shownFirst()[0] === el) minimise(el.name); else open(el.name);
      });
      const shut = make('button', 'pill-close');
      label(shut, UI.t('winClose', this, { name }));
      shut.append(shape('close'));
      shut.addEventListener('click', () => close(el.name));
      [[main, 'main'], [shut, 'close']].forEach(([b, kind]) => { b.dataset.name = el.name; b.dataset.kind = kind; });
      wrap.append(main, shut);
      // Pulled up and let go: closed. Sideways is the row scrolling.
      if (!this.hasAttribute('no-pull')) {
        let armed = false;
        UI.drag(main, {
          slop: 8,
          start: (d) => (-d.dy > Math.abs(d.dx) ? undefined : false),
          move: (d) => {
            wrap.style.transform = 'translateY(' + Math.min(0, d.dy) + 'px)';
            const now = d.dy <= -CLOSE_PULL;
            if (now !== armed) { armed = now; text.textContent = armed ? UI.t('winRelease', this) : name; mark(wrap, 'pill-armed', armed); }
          },
          end: (d) => {
            wrap.style.transform = '';
            if (armed && !d.cancelled) close(el.name).then((gone) => { if (!gone) this.paint(); }); else this.paint();
            armed = false;
          }
        });
      }
      return wrap;
    }

    onKey(e) {
      const items = this.items(), i = items.indexOf(this.shadowRoot.activeElement);
      if (i < 0) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const next = items[i].dataset.name;
        const others = this.list().map((el) => el.name).filter((n) => n !== next);
        const place = this.list().findIndex((el) => el.name === next);
        close(next).then((gone) => { if (gone && others.length) this.focusPill(others[Math.min(place, others.length - 1)]); });
        return;
      }
      const ahead = isRtl() ? 'ArrowLeft' : 'ArrowRight', behind = isRtl() ? 'ArrowRight' : 'ArrowLeft';
      const to = { [ahead]: Math.min(items.length - 1, i + 1), [behind]: Math.max(0, i - 1), Home: 0, End: items.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      this.focusItem(items[to]);
    }

    // A soft edge where more pills are hidden.
    fade() {
      const max = this.row.scrollWidth - this.row.clientWidth, at = Math.abs(this.row.scrollLeft);
      mark(this.row, 'more-start', max > 1 && at > 1);
      mark(this.row, 'more-end', max > 1 && at < max - 1);
    }
  }

