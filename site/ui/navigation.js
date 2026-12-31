/* One native-popover controller for any product's navigation and download panels.
   No account or product knowledge. Native controls still work without this enhancement. */
(() => {
  function connect(menu, triggers, anchor) {
    if (!menu || typeof menu.showPopover !== 'function') return;
    const buttons = [...triggers];
    const update = () => {
      const open = menu.matches(':popover-open');
      for (const button of buttons) button.setAttribute('aria-expanded', String(open));
      if (!open) return;
      const rect = anchor.getBoundingClientRect();
      menu.style.left = Math.max(12, Math.min(rect.left, innerWidth - menu.offsetWidth - 12)) + 'px';
      menu.style.top = (rect.bottom + 10 + menu.offsetHeight <= innerHeight - 12
        ? rect.bottom + 10 : Math.max(12, Math.min(rect.top - menu.offsetHeight - 10, innerHeight - menu.offsetHeight - 12))) + 'px';
    };
    menu.addEventListener('toggle', update);
    window.addEventListener('resize', update, {passive:true});
    window.addEventListener('scroll', update, {passive:true});
    for (const button of buttons) button.setAttribute('aria-expanded', 'false');
    for (const link of menu.querySelectorAll('a[href]')) {
      if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page');
    }
    menu.addEventListener('keydown', event => {
      const links = [...menu.querySelectorAll('a[href],button:not(:disabled)')].filter(el => el.getClientRects().length);
      const index = links.indexOf(document.activeElement);
      let target;
      if (event.key === 'ArrowDown') target = links[(index + 1) % links.length];
      if (event.key === 'ArrowUp') target = links[(index - 1 + links.length) % links.length];
      if (event.key === 'Home') target = links[0];
      if (event.key === 'End') target = links.at(-1);
      if (target) { event.preventDefault(); target.focus(); }
    });
    for (const button of buttons) button.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      if (!menu.matches(':popover-open')) menu.showPopover({source:button});
      update();
      menu.querySelector('a[href],button:not(:disabled)')?.focus();
    });
    return update;
  }
  for (const link of document.querySelectorAll('.ec-nav-link[href]')) {
    if (!link.hash && location.pathname.startsWith(link.pathname)) link.setAttribute('aria-current', 'page');
  }
  window.EasterNavigation = Object.freeze({connect});
  for (const button of document.querySelectorAll('.ec-nav-trigger[popovertarget]')) {
    const menu = document.getElementById(button.getAttribute('popovertarget'));
    connect(menu, [button], button);
  }
})();
