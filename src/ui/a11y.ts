import type { Scene } from '../scenes/scene';

export function sceneLabel({ title, description }: Pick<Scene, 'title' | 'description'>): string {
  return description ? `${title}. ${description}` : `${title}.`;
}

export function mountSceneAnnouncer(canvas: HTMLCanvasElement, host: HTMLElement): (scene: Scene) => void {
  canvas.setAttribute('role', 'img');
  const status = document.createElement('p');
  status.className = 'visually-hidden';
  status.setAttribute('role', 'status');
  host.append(status);
  let first = true;

  return (scene) => {
    const label = sceneLabel(scene);
    canvas.setAttribute('aria-label', label);
    if (!first) status.textContent = `Now showing: ${label}`;
    first = false;
  };
}
