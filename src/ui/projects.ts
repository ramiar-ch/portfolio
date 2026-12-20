import { theme } from '../core/theme';

const READY_TIMEOUT_MS = 8000;

export function mountProjects(section: HTMLElement): void {
  let active: { button: HTMLButtonElement; close: () => void } | undefined;

  for (const card of section.querySelectorAll<HTMLElement>('.project')) {
    const button = card.querySelector<HTMLButtonElement>('button[data-demo-src]');
    if (!button) continue;
    button.hidden = false;
    button.addEventListener('click', () => {
      const closing = active?.button === button;
      active?.close();
      if (closing) return;

      const close = startDemo(card, button, () => {
        active = undefined;
      });
      active = { button, close };
    });
  }
}

function startDemo(card: HTMLElement, button: HTMLButtonElement, onClose: () => void): () => void {
  const host = card.querySelector<HTMLElement>('.demo')!;
  const preview = host.querySelector<HTMLElement>('.demo-preview')!;
  const loading = host.querySelector<HTMLElement>('.demo-loading')!;
  const error = host.querySelector<HTMLElement>('.demo-error')!;
  const url = new URL(button.dataset.demoSrc!);
  url.searchParams.set('theme', theme.name);

  const frame = document.createElement('iframe');
  frame.title = `${card.querySelector('h3')!.textContent} interactive demo`;
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
  frame.setAttribute('aria-hidden', 'true');
  button.textContent = 'Close demo';
  button.setAttribute('aria-expanded', 'true');
  preview.hidden = true;
  error.hidden = true;
  loading.hidden = false;

  let ready = false;
  let visible = true;
  const syncPlayback = (): void => {
    frame.contentWindow?.postMessage({ type: visible ? 'grapher:resume' : 'grapher:pause' }, url.origin);
  };
  const observer = new IntersectionObserver((entries) => {
    const inView = entries[entries.length - 1]!.isIntersecting;
    if (inView === visible) return;
    visible = inView;
    if (ready) syncPlayback();
  });

  // An iframe load event can also mean an error page. Wait for the demo itself.
  function receive(event: MessageEvent): void {
    if (event.origin !== url.origin || event.source !== frame.contentWindow || event.data?.type !== 'grapher:ready') return;
    window.clearTimeout(timeout);
    window.removeEventListener('message', receive);
    ready = true;
    frame.contentWindow?.postMessage({ type: 'grapher:theme', name: theme.name }, url.origin);
    if (!visible) syncPlayback();
    loading.hidden = true;
    frame.removeAttribute('aria-hidden');
  }

  function close(failed = false): void {
    window.clearTimeout(timeout);
    window.removeEventListener('message', receive);
    observer.disconnect();
    frame.remove();
    loading.hidden = true;
    preview.hidden = failed;
    error.hidden = !failed;
    button.textContent = 'Run demo';
    button.setAttribute('aria-expanded', 'false');
    onClose();
  }

  const timeout = window.setTimeout(() => close(true), READY_TIMEOUT_MS);
  window.addEventListener('message', receive);
  observer.observe(card);
  frame.src = url.href;
  host.append(frame);
  host.scrollIntoView({ block: 'nearest' });
  return close;
}
