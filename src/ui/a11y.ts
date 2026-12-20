import type { Scene } from '../scenes/scene';

export function sceneLabel({ title, description }: Pick<Scene, 'title' | 'description'>): string {
  return description ? `${title}. ${description}` : `${title}.`;
}
