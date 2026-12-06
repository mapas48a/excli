/** Install tabs. Without JS every panel stays visible and the tablist stays hidden. */
function select(root: HTMLElement, id: string): void {
  root.querySelectorAll<HTMLButtonElement>('[role="tab"]').forEach((tab) => {
    const active = tab.dataset.tab === id;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  root.querySelectorAll<HTMLElement>('[role="tabpanel"]').forEach((panel) => {
    panel.hidden = panel.dataset.panel !== id;
  });
}

function enhance(root: HTMLElement): void {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const first = tabs[0]?.dataset.tab;
  if (!first) return;
  root.dataset.enhanced = '';
  select(root, first);
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(root, tab.dataset.tab ?? first));
    tab.addEventListener('keydown', (event) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      const next = tabs[(index + step + tabs.length) % tabs.length];
      next.focus();
      select(root, next.dataset.tab ?? first);
    });
  });
}

document.querySelectorAll<HTMLElement>('[data-tabs]').forEach(enhance);

export {};
