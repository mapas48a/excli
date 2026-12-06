/** Native <details name="faq"> already closes siblings; this adds deep links and an old-browser fallback. */
const items = [...document.querySelectorAll<HTMLDetailsElement>('details[data-faq]')];

function openFromHash(): void {
  const target = items.find((item) => item.id === location.hash.slice(1));
  if (target) target.open = true;
}

items.forEach((item) => {
  item.addEventListener('toggle', () => {
    if (!item.open) return;
    items.filter((other) => other !== item).forEach((other) => (other.open = false));
  });
});

addEventListener('hashchange', openFromHash);
openFromHash();

export {};
