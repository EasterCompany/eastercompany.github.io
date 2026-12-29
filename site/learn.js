/* Native details keeps every destination available without JavaScript. */
(() => {
  const menus = [...document.querySelectorAll('.learn-menu')];
  for (const menu of menus) {
    const summary = menu.querySelector('summary');
    for (const link of menu.querySelectorAll('a')) {
      if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page');
    }
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        summary.focus();
        event.stopPropagation();
      }
    });
    menu.addEventListener('toggle', () => {
      if (menu.open) {
        for (const other of document.querySelectorAll('.learn-menu, .eserver-download-picker')) {
          if (other !== menu) other.open = false;
        }
      }
    });
  }
  document.addEventListener('click', event => {
    for (const menu of menus) if (!menu.contains(event.target)) menu.open = false;
  });
})();
