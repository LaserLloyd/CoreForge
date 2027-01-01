  /* ---- Keeping what was made ----
     The kit's standard save bar (.ui-savebar) for a tool that has no fields to watch: it lies first in the tool and stays at the top of what scrolls.
     keeper(home, buttons) → { el, set(state, words) }. state: '' hides it; 'ready', 'saving', 'saved', 'error', 'aside'. The primary button is the last one. */
  function keeper(home, buttons) {
    const text = node('span', { class: 'ui-savebar__text', role: 'status' }), el = node('div', { class: 'ui-savebar', hidden: true }, text, ...buttons), main = buttons[buttons.length - 1];
    /* A control that the keyboard moves to stops under the bar, not behind it. */
    const room = () => { home.toggleAttribute('data-ui-savebar', !el.hidden); if (el.hidden) home.style.removeProperty('--ui-savebar-room'); else { home.setAttribute('data-ui-savebar', 'top'); home.style.setProperty('--ui-savebar-room', Math.ceil(el.offsetHeight + 28) + 'px'); } };
    home.prepend(el);
    return {
      el, room, get held() { return el.contains(el.getRootNode().activeElement); },
      set(state, words = '') {
        if (el.hidden !== !state || text.textContent !== words || (el.dataset.state || '') !== state) { el.hidden = !state; text.textContent = words; if (state) el.dataset.state = state; else el.removeAttribute('data-state'); room(); }
        if (state === 'saving') main.setAttribute('aria-busy', 'true'); else main.removeAttribute('aria-busy'); if (state === 'saved') main.setAttribute('aria-disabled', 'true'); else main.removeAttribute('aria-disabled');
      }
    };
  }
