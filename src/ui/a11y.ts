import type { Scene } from '../scenes/scene';

export const KEY_HINT = 'Arrow keys pan, plus and minus zoom, 0 resets the view.';

export function sceneLabel(scene: Pick<Scene, 'title' | 'description'>, interactive: boolean): string {
  return [`${scene.title}.`, scene.description, interactive ? KEY_HINT : undefined]
    .filter((part) => part !== undefined && part !== '')
    .join(' ');
}

export interface SceneAnnouncer {
  update(scene: Scene, interactive: boolean): void;
}

export function mountSceneAnnouncer(canvas: HTMLCanvasElement, host: HTMLElement): SceneAnnouncer {
  const status = document.createElement('p');
  status.className = 'visually-hidden';
  status.setAttribute('role', 'status');
  host.append(status);
  let first = true;

  return {
    update(scene, interactive) {
      const label = sceneLabel(scene, interactive);
      canvas.setAttribute('role', interactive ? 'application' : 'img');
      canvas.setAttribute('aria-label', label);
      if (interactive) canvas.tabIndex = 0;
      else canvas.removeAttribute('tabindex');
      if (!first) status.textContent = `Now showing: ${label}`;
      first = false;
    },
  };
}
