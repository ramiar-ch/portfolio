import { writeupAnchor } from '../content/html';
import { SceneRunner, type SceneFactory } from '../core/runner';
import { sceneLabel } from './a11y';

const ROTATION_SECONDS = 12;

export function mountPlayback(host: HTMLElement, scenes: readonly SceneFactory[], schedule: () => void): SceneRunner {
  const number = host.querySelector('.figure-number')!;
  const title = host.querySelector('.scene-title')!;
  const description = host.querySelector('.scene-description')!;
  const writeup = host.querySelector<HTMLAnchorElement>('.scene-writeup')!;
  const toggle = host.querySelector<HTMLButtonElement>('.playback')!;
  const next = host.querySelector<HTMLButtonElement>('.next')!;
  const status = host.querySelector('[role="status"]')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pausedByPreference = motion.matches;

  const runner = new SceneRunner(
    scenes,
    (scene, index) => {
      number.textContent = `Fig. ${String(index + 1).padStart(2, '0')}`;
      title.textContent = scene.title;
      description.textContent = scene.description ?? '';
      const anchor = writeupAnchor(scene.id);
      writeup.hidden = !document.getElementById(anchor);
      writeup.href = `#${anchor}`;
    },
    ROTATION_SECONDS,
  );
  const refresh = (): void => {
    const action = runner.playing ? 'Pause' : 'Play';
    toggle.textContent = action;
    toggle.setAttribute('aria-label', `${action} animation`);
    toggle.classList.toggle('paused', !runner.playing);
  };

  toggle.addEventListener('click', () => {
    pausedByPreference = false;
    runner.toggle();
    refresh();
    schedule();
  });
  next.addEventListener('click', () => {
    runner.next();
    // Announce deliberate navigation, not every automatic rotation.
    if (runner.scene) status.textContent = sceneLabel(runner.scene);
    schedule();
  });
  motion.addEventListener('change', () => {
    if (motion.matches) {
      pausedByPreference = runner.playing;
      runner.pause();
    } else if (pausedByPreference) {
      pausedByPreference = false;
      runner.play();
    }
    refresh();
    schedule();
  });

  runner.select(0);
  if (motion.matches) runner.still();
  refresh();
  host.hidden = false;
  return runner;
}
