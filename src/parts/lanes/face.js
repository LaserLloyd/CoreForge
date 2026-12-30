    /* ---- What a card shows ---- */
    const label = (l) => { const x = typeof l === 'string' ? { text: l } : l; return node('span', { class: 'ui-badge ui-lanes__label' + (x.kind ? ' ui-badge--' + x.kind : ''), style: tone(x.colour) }, x.colour && node('i', { class: 'ui-lanes__dot' }), x.text); };
    const sign = (m) => { const x = typeof m === 'string' ? { text: m } : m; return node('span', { class: 'ui-lanes__sign', 'data-kind': x.kind, title: x.label }, x.icon && UI.icon(x.icon), x.label && node('span', { class: 'ui-visually-hidden', text: x.label + ' ' }), x.text); };
    const person = (p) => { const x = typeof p === 'string' ? { name: p } : p; return x.image ? node('img', { class: 'ui-avatar ui-avatar--sm', src: x.image, alt: x.name, title: x.name, loading: 'lazy' }) : node('span', { class: 'ui-avatar ui-avatar--sm', role: 'img', 'aria-label': x.name, title: x.name, text: initials(x.name) }); };

    function face(card) {
      const mine = o.card && o.card(Object.assign({}, card));
      if (mine) return [mine];
      return [
        card.image && node('img', { class: 'ui-lanes__image', src: card.image, alt: '', loading: 'lazy', draggable: 'false' }),
        card.labels && card.labels.length > 0 && node('div', { class: 'ui-lanes__labels' }, card.labels.map(label)),
        node('div', { class: 'ui-lanes__title', dir: 'auto', text: card.title || '' }),
        card.text && node('div', { class: 'ui-lanes__text', dir: 'auto', text: card.text }),
        ((card.meta && card.meta.length > 0) || (card.people && card.people.length > 0)) && node('div', { class: 'ui-lanes__foot' }, (card.meta || []).map(sign), card.people && node('span', { class: 'ui-lanes__people' }, card.people.map(person)))
      ];
    }

    const menuOf = (id) => {
      const card = cardOf(id), lane = holder(id), others = all.filter((l) => l !== lane), extra = o.menu ? o.menu(Object.assign({}, card)) : [];
      if (o.readOnly) return extra;
      return [o.onOpen && { label: t('viewerOpen', host), icon: 'maximize-2', run: () => opens(id) }, { label: t('lanesRename', host), icon: 'pencil', keys: 'f2', run: () => rename(id) },
        others.length > 0 && { label: t('lanesTo', host), icon: 'arrow-right', items: others.map((l) => ({ label: l.title, hint: t('lanesCount', host, { count: l.cards.length }), run: () => { move(id, l.id); focus(id, !narrow); } })) }]
        .concat(extra, ['-', { label: t('boardRemove', host), icon: 'trash', danger: true, keys: 'delete', run: () => remove(id) }]).filter(Boolean);
    };
    const opens = (id) => { const c = cardOf(id); if (o.onOpen) o.onOpen(Object.assign({}, c), holder(id).id); else if (!o.readOnly) rename(id); };
