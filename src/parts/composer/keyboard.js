    /* ---- Over the keyboard of a phone ----
       Most phones lay the keyboard over the page and say so only here. The box goes up by what of it would be covered, with a
       margin, so that the messages over it get the rest and nothing lies behind it. */
    const eye = global.visualViewport;
    const lift = () => {
      root.style.marginBlockEnd = ''; root.removeAttribute('data-ui-keyboard');
      if (!root.contains(doc.activeElement) || eye.scale > 1.01) return;
      const up = eye.height < global.innerHeight - 120, over = root.getBoundingClientRect().bottom - (eye.offsetTop + eye.height);
      root.toggleAttribute('data-ui-keyboard', up);
      if (up && over > 0) root.style.marginBlockEnd = Math.ceil(over) + 'px';
    };
    if (eye) { ['resize', 'scroll'].forEach((type) => eye.addEventListener(type, lift)); root.addEventListener('focusin', lift); root.addEventListener('focusout', lift); stops.push(() => ['resize', 'scroll'].forEach((type) => eye.removeEventListener(type, lift))); }
