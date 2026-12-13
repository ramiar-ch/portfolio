import './scene-menu.css';

// Provisional chrome: navigation between the grapher, presets and showcases is an open decision in SPEC.md.
// Everything about it lives in this file and scene-menu.css so it can be replaced wholesale.

export interface SceneMenuItem {
  id: string;
  title: string;
}

export interface SceneMenuHandlers {
  select(index: number): void;
  toggle(): void;
  restart(): void;
}

export interface SceneMenu {
  update(current: number, playing: boolean): void;
  dispose(): void;
}

function button(className: string, text: string): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = text;
  return node;
}

export function mountSceneMenu(
  host: HTMLElement,
  items: readonly SceneMenuItem[],
  handlers: SceneMenuHandlers,
): SceneMenu {
  const nav = document.createElement('nav');
  nav.className = 'scene-menu';
  nav.setAttribute('aria-label', 'Scenes');

  const toggle = button('scene-menu-toggle', 'menu');
  toggle.setAttribute('aria-controls', 'scene-menu-list');
  const playPause = button('scene-menu-button', 'pause');
  const restart = button('scene-menu-button', 'restart');
  const bar = document.createElement('div');
  bar.className = 'scene-menu-bar';
  bar.append(toggle, playPause, restart);

  const list = document.createElement('ul');
  list.id = 'scene-menu-list';
  list.className = 'scene-menu-list';

  const setOpen = (open: boolean): void => {
    list.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };

  const entries = items.map((item, index) => {
    const entry = button('scene-menu-item', item.title);
    entry.addEventListener('click', () => {
      setOpen(false);
      handlers.select(index);
      toggle.focus();
    });
    const row = document.createElement('li');
    row.append(entry);
    list.append(row);
    return entry;
  });

  toggle.addEventListener('click', () => {
    setOpen(list.hidden !== false);
    if (!list.hidden) (entries.find((entry) => entry.hasAttribute('aria-current')) ?? entries[0])?.focus();
  });
  playPause.addEventListener('click', () => handlers.toggle());
  restart.addEventListener('click', () => handlers.restart());
  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || list.hidden) return;
    setOpen(false);
    toggle.focus();
  });

  setOpen(false);
  nav.append(bar, list);
  host.append(nav);

  return {
    update(current, playing) {
      entries.forEach((entry, index) => {
        if (index === current) entry.setAttribute('aria-current', 'true');
        else entry.removeAttribute('aria-current');
      });
      playPause.textContent = playing ? 'pause' : 'play';
    },
    dispose() {
      nav.remove();
    },
  };
}
