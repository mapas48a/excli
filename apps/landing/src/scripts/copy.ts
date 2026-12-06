const LABEL_DELAY_MS = 1400;

async function copyFrom(button: HTMLButtonElement): Promise<void> {
  const text = button.closest('[data-code]')?.querySelector('code')?.textContent ?? '';
  const idle = button.dataset.label ?? 'Copy';
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Select and copy';
  }
  setTimeout(() => {
    button.textContent = idle;
  }, LABEL_DELAY_MS);
}

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
  button.hidden = false;
  button.addEventListener('click', () => void copyFrom(button));
});

export {};
