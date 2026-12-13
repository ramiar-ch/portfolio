import './content-panel.css';

// Provisional chrome: how visitors reach the portfolio content is an open decision in SPEC.md.
// This single "about" control shows the plain-HTML content layer that is already in index.html.
// Everything about it lives in this file and content-panel.css so it can be replaced wholesale.

export interface ContentPanel {
  readonly isOpen: boolean;
  open(targetId?: string): void;
  close(): void;
  dispose(): void;
}

function button(className: string, text: string): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = text;
  return node;
}

export function mountContentPanel(
  host: HTMLElement,
  panel: HTMLElement,
  background: readonly HTMLElement[],
  onToggle: (open: boolean) => void = () => {},
): ContentPanel {
  const toggle = button('content-toggle', 'about');
  toggle.setAttribute('aria-controls', panel.id);
  toggle.setAttribute('aria-expanded', 'false');
  const close = button('content-close', 'close');
  panel.prepend(close);
  panel.tabIndex = -1;
  host.append(toggle);

  let opener: HTMLElement | undefined;
  let isOpen = false;

  const setOpen = (open: boolean): void => {
    isOpen = open;
    panel.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    for (const node of background) node.inert = open;
    onToggle(open);
  };

  const api: ContentPanel = {
    get isOpen() {
      return isOpen;
    },
    open(targetId) {
      if (!isOpen) opener = document.activeElement instanceof HTMLElement ? document.activeElement : toggle;
      setOpen(true);
      const target = targetId === undefined ? null : document.getElementById(targetId);
      if (target && panel.contains(target)) {
        target.scrollIntoView({ block: 'start' });
        target.focus({ preventScroll: true });
      } else {
        panel.scrollTop = 0;
        panel.focus({ preventScroll: true });
      }
    },
    close() {
      if (!isOpen) return;
      setOpen(false);
      (opener?.isConnected ? opener : toggle).focus();
      opener = undefined;
    },
    dispose() {
      setOpen(false);
      toggle.remove();
      close.remove();
    },
  };

  toggle.addEventListener('click', () => api.open());
  close.addEventListener('click', () => api.close());
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') api.close();
  });

  return api;
}
