    /* ---- One tile ---- */
    const drawn = new Map();           // id -> { el, face, rec }
    const seen = new Set();            // small pictures that have been there: drawn again, they do not fade in
    const PICTURES = { audio: 'music', pdf: 'file-text', page: 'globe', view: 'file-text', file: 'file-text', video: 'play', image: 'image' };
    const nameOf = (it) => it.name || fileNameFromUrl(it.src) || '';
    const labelOf = (r) => {
      const words = r.item.alt || nameOf(r.item) || r.item.note || t('viewerPicture', host);
      const more = (r.item.badges || []).map((b) => b.label || b.text || (typeof b === 'string' ? b : '')).filter(Boolean);
      return [r.type === 'video' ? `${t('viewerPlay', host)}: ${words}` : words].concat(more).join(', ');
    };
    const endOf = (it) => ((/\.([a-z0-9]{1,6})$/i.exec(nameOf(it)) || [])[1] || '').toUpperCase();
    const smallOf = (r) => (r.item.thumb && UI.safeUrl(r.item.thumb) ? r.item.thumb : r.type === 'image' && r.item.src && UI.safeUrl(r.item.src) ? r.item.src : '');

    /** What it is, said on the picture: a video and its length, a moving picture, the kind of file. */
    function badges(r) {
      const it = r.item, mine = [];
      if (r.type === 'video') mine.push(node('span', { class: 'ui-gallery__badge' }, UI.icon('play', { size: 'sm' }), node('span', { 'data-seconds': true, dir: 'ltr', text: it.seconds ? clock(it.seconds) : '' })));
      else if (r.type === 'audio' && it.seconds) mine.push(node('span', { class: 'ui-gallery__badge', dir: 'ltr', text: clock(it.seconds) }));
      else if (r.type === 'image' && /^(GIF|APNG)$/.test(endOf(it))) mine.push(node('span', { class: 'ui-gallery__badge', text: endOf(it) }));
      const own = (it.badges || []).map((b) => (b.nodeType ? b : node('span', { class: 'ui-gallery__badge' + (b.kind ? ' ui-gallery__badge--' + b.kind : ''), title: b.label, 'aria-label': b.label, role: b.label ? 'img' : null }, b.icon && UI.icon(b.icon, { size: 'sm' }), typeof b === 'string' ? b : b.text)));
      return own.length + mine.length ? node('div', { class: 'ui-gallery__badges' }, own, mine) : null;
    }

    /** The picture, or what stands for it: a video's first moment, the sign of a file, a job that is still running. */
    function picture(r, el, face) {
      const it = r.item, url = smallOf(r), at = (s) => el.setAttribute('data-ui-state', s);
      const sign = (icon, ...words) => node('span', { class: 'ui-gallery__sign' }, icon && UI.icon(icon, { size: 'lg' }), words);
      const words = (text) => text && node('span', { class: 'ui-gallery__words', text, dir: 'auto' }), named = !!(o.captions || o.caption);
      if (it.state) {
        at(it.state);
        return [sign(it.state === 'failed' ? 'triangle-alert' : '', it.state === 'failed' ? null : node('span', { class: 'ui-spinner', 'aria-hidden': 'true' }), words(it.note))];
      }
      if (it.face) { at('ready'); return [it.face(it)]; }
      if (!url && r.type !== 'video') { at('ready'); return [sign(PICTURES[r.type], words(named ? '' : nameOf(it)), words([endOf(it), Number.isFinite(it.size) ? UI.fileSize(it.size) : ''].filter(Boolean).join(' · ')))]; }
      const known = seen.has(url || it.src);
      at(known ? 'ready' : 'loading');
      if (it.color) face.style.setProperty('--ui-gallery-color', it.color);
      const ready = (w, h) => {
        seen.add(url || it.src); at('ready');
        if (!r.known && w && h) { r.known = true; if (Math.abs(r.ratio - w / h) > .01) { r.ratio = w / h; soon(); } }
      };
      const broken = () => { at('broken'); pic.remove(); face.prepend(sign('image-off', words(named ? '' : nameOf(it) || it.alt))); };
      const pic = url
        ? node('img', { class: 'ui-gallery__pic', src: url, srcset: it.srcset, alt: '', decoding: 'async', draggable: 'false', on: { load: () => ready(pic.naturalWidth, pic.naturalHeight), error: broken } })
        : node('video', { class: 'ui-gallery__pic', src: it.src + '#t=0.1', preload: 'metadata', muted: true, playsinline: true, tabindex: -1, on: { loadeddata: () => ready(pic.videoWidth, pic.videoHeight), error: broken } });
      if (!url) pic.addEventListener('loadedmetadata', () => { const s = el.querySelector('[data-seconds]'); if (s && !it.seconds && Number.isFinite(pic.duration)) s.textContent = clock(pic.duration); });
      if (known && it.fresh !== false) pic.style.transition = 'none';
      if (o.play === 'hover' && r.type === 'video') hoverPlays(face, it);
      return [it.blur && UI.safeUrl(it.blur) && node('img', { class: 'ui-gallery__blur', src: it.blur, alt: '', draggable: 'false' }), pic];
    }

    /** The mouse resting on a video plays it without sound. */
    function hoverPlays(face, it) {
      let wait = 0, film = null;
      face.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse' || UI.still()) return;
        wait = global.setTimeout(() => {
          film = node('video', { class: 'ui-gallery__pic ui-gallery__film', src: it.src, loop: true, playsinline: true, tabindex: -1 });
          film.muted = true; face.append(film); film.play().catch(() => {});
        }, 250);
      });
      face.addEventListener('pointerleave', () => { global.clearTimeout(wait); if (film) { film.pause(); film.removeAttribute('src'); film.remove(); film = null; } });
    }

    /** The words under or over it: `caption(item)` of the options gives them, else the item's own caption or name, with `meta` as a second line. */
    function captionOf(r) {
      const it = r.item, got = o.caption ? o.caption(it) : [it.caption === undefined ? nameOf(it) : it.caption, it.meta];
      if (got && got.nodeType) return [got];
      return [].concat(got).map((text, i) => text && node('div', { class: i ? 'ui-gallery__meta' : 'ui-gallery__name', text, title: text, dir: 'auto' })).filter(Boolean);
    }
    const over = () => o.captions === 'over';
    const buttons = (r) => (o.tools ? [].concat(o.tools(r.item) || []) : []).filter(Boolean).map((a) => {
      const link = !!a.href, b = node(link ? 'a' : 'button', { class: 'ui-gallery__tool' + (a.danger ? ' ui-gallery__tool--danger' : ''), type: link ? null : 'button', href: a.href, download: link ? a.download : null, title: a.label, 'aria-label': a.label, disabled: a.disabled, tabindex: -1 }, a.icon ? UI.icon(a.icon, { size: 'sm' }) : a.label);
      if (a.run) b.addEventListener('click', () => a.run(r.item, me));
      return b;
    });

    function build(r) {
      const it = r.item, still = !!it.state;
      const face = node('div', { class: 'ui-gallery__face', tabindex: -1 }), el = node('div', { class: 'ui-gallery__tile', role: 'listitem', 'data-id': r.id, 'data-ui-type': r.type });
      face.append(...picture(r, el, face).concat(badges(r)).filter(Boolean));
      const words = o.caption || o.captions || it.state ? captionOf(r) : [], acts = buttons(r);
      const cap = words.length && !(still && !it.caption) ? node('div', { class: 'ui-gallery__caption' + (over() ? ' ui-gallery__caption--over' : '') }, words) : null;
      if (cap && over()) face.append(cap);
      const foot = (cap && !over()) || acts.length ? node('div', { class: 'ui-gallery__foot' }, !!acts.length && node('div', { class: 'ui-gallery__tools' }, acts), !over() && cap) : null;
      el.append(...[face, o.select && !still && node('button', { class: 'ui-gallery__tick', type: 'button', role: 'checkbox', tabindex: -1, 'aria-label': t('tablePick', host, { name: labelOf(r) }) }, UI.icon('check', { size: 'sm' })), foot].filter(Boolean));
      const d = { el, face, foot, rec: r };
      marks(d);
      return d;
    }
    /** What changes without the tile being made again: chosen or not, and what a press on it means. */
    function marks(d) {
      const { el, face, rec } = d, on = chosen.has(rec.id);
      el.toggleAttribute('data-ui-chosen', on);
      face.setAttribute('role', rec.item.state ? 'group' : choosing ? 'checkbox' : 'link');
      face.setAttribute('aria-label', labelOf(rec));
      if (choosing && !rec.item.state) face.setAttribute('aria-checked', String(on)); else face.removeAttribute('aria-checked');
      const tick = el.querySelector('.ui-gallery__tick');
      if (tick) tick.setAttribute('aria-checked', String(on));
    }
