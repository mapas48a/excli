const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const TYPE_MS = 26;
const PAUSE_MS: Record<string, number> = { cmd: 500, pick: 320, tree: 90, ok: 420, run: 520, dim: 260 };

let run = 0;

async function typeInto(line: HTMLElement, token: number): Promise<void> {
  const target = line.querySelector<HTMLElement>('[data-typed]');
  const full = target?.dataset.typed ?? '';
  if (!target) return;
  target.textContent = '';
  for (const char of full) {
    if (token !== run) return;
    target.textContent += char;
    await sleep(TYPE_MS);
  }
}

async function play(root: HTMLElement, lines: HTMLElement[]): Promise<void> {
  const token = ++run;
  lines.forEach((line) => line.classList.remove('is-shown'));
  lines.forEach((line) => line.querySelector('[data-typed]')?.replaceChildren());
  await sleep(300);
  for (const line of lines) {
    if (token !== run) return;
    line.classList.add('is-shown');
    if (line.dataset.kind === 'cmd' || line.dataset.kind === 'run') await typeInto(line, token);
    await sleep(PAUSE_MS[line.dataset.kind ?? 'dim'] ?? 200);
  }
  root.dataset.done = '';
}

function init(): void {
  const root = document.querySelector<HTMLElement>('[data-terminal]');
  if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lines = [...root.querySelectorAll<HTMLElement>('[data-kind]')];
  root.dataset.armed = '';
  const replay = root.querySelector<HTMLButtonElement>('[data-replay]');
  if (replay) {
    replay.hidden = false;
    replay.addEventListener('click', () => {
      delete root.dataset.done;
      void play(root, lines);
    });
  }
  void play(root, lines);
}

init();

export {};
