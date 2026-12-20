// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { projects } from '../content/projects';
import { renderProject } from '../src/content/project';
import { mountProjects } from '../src/ui/projects';

const grapher = projects[0]!;
const origin = new URL(grapher.demo!.src).origin;
let setVisible: (visible: boolean) => void;

function mount(...cards: typeof projects): HTMLButtonElement[] {
  document.body.innerHTML = cards.map(renderProject).join('');
  mountProjects(document.body);
  return [...document.querySelectorAll('button')];
}

function frame(): HTMLIFrameElement {
  return document.querySelector('iframe')!;
}

function open(button: HTMLButtonElement) {
  button.click();
  // The local srcdoc has an opaque origin. Record the intended remote destination instead.
  return vi.spyOn(frame().contentWindow!, 'postMessage').mockImplementation(() => {});
}

function ready(source = frame().contentWindow, from = origin): void {
  window.dispatchEvent(new MessageEvent('message', { origin: from, source, data: { type: 'grapher:ready' } }));
}

beforeEach(() => {
  vi.useFakeTimers();
  // srcdoc takes precedence over src: give each frame its own window without fetching the demo.
  vi.spyOn(HTMLIFrameElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLIFrameElement, src) {
    this.srcdoc = '<p>Demo</p>';
    this.setAttribute('src', src);
  });
  vi.stubGlobal('IntersectionObserver', class extends IntersectionObserver {
    constructor(callback: IntersectionObserverCallback) {
      super(callback);
      setVisible = (isIntersecting) => callback([{ isIntersecting } as IntersectionObserverEntry], this);
    }
  });
});

afterEach(() => {
  document.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.click();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('project demos', () => {
  it('only creates the themed iframe on demand and restores the preview on close', () => {
    const button = mount(grapher)[0]!;
    const preview = document.querySelector('pre')!;
    expect(preview.textContent).toBe(grapher.demo!.previewAscii);
    expect(preview.hidden).toBe(false);
    expect(document.querySelector('iframe')).toBeNull();

    open(button);
    expect(frame().src).toBe('https://ramiar-ch.github.io/ascii-grapher/?embed=1&theme=paper');
    expect(frame().title).toContain(grapher.title);
    expect(frame().getAttribute('sandbox')).toBe('allow-scripts allow-same-origin allow-popups');
    expect(button.textContent).toBe('Close demo');
    expect(preview.hidden).toBe(true);
    ready();
    button.click();
    expect(document.querySelector('iframe')).toBeNull();
    expect(preview.hidden).toBe(false);
    expect(button.textContent).toBe('Run demo');
  });

  it('accepts readiness only from the current frame at its own origin, then sends the theme once', () => {
    const send = open(mount(grapher)[0]!);
    const loading = document.querySelector<HTMLElement>('.demo-loading')!;
    ready(window);
    ready(frame().contentWindow, 'https://example.org');
    frame().dispatchEvent(new Event('load'));
    expect(loading.hidden).toBe(false);
    expect(send).not.toHaveBeenCalled();

    ready();
    ready();
    expect(loading.hidden).toBe(true);
    expect(send).toHaveBeenCalledExactlyOnceWith({ type: 'grapher:theme', name: 'paper' }, origin);
    vi.advanceTimersByTime(8000);
    expect(frame().isConnected).toBe(true);
  });

  it('pauses when the card leaves view and resumes on return', () => {
    const send = open(mount(grapher)[0]!);
    ready();
    send.mockClear();
    setVisible(false);
    setVisible(true);
    expect(send.mock.calls).toEqual([
      [{ type: 'grapher:pause' }, origin],
      [{ type: 'grapher:resume' }, origin],
    ]);
  });

  it('pauses a demo that finished loading offscreen', () => {
    const send = open(mount(grapher)[0]!);
    setVisible(false);
    expect(send).not.toHaveBeenCalled();
    ready();
    expect(send).toHaveBeenLastCalledWith({ type: 'grapher:pause' }, origin);
  });

  it('removes a stalled frame at eight seconds, links directly and allows a retry', () => {
    const button = mount(grapher)[0]!;
    const error = document.querySelector<HTMLElement>('.demo-error')!;
    button.click();
    vi.advanceTimersByTime(7999);
    expect(error.hidden).toBe(true);
    expect(frame().isConnected).toBe(true);
    vi.advanceTimersByTime(1);
    expect(document.querySelector('iframe')).toBeNull();
    expect(error.hidden).toBe(false);
    expect(error.textContent).toBe("Demo didn't load. Open it directly \u2197");
    expect(error.querySelector('a')!.href).toBe(grapher.liveUrl);
    open(button);
    ready();
    expect(error.hidden).toBe(true);
    expect(frame().isConnected).toBe(true);
  });

  it('closes the previous demo and cancels its pending timeout when switching cards', () => {
    const buttons = mount(grapher, { ...grapher, id: 'another' }, { ...grapher, id: 'soon', demo: undefined });
    expect(buttons).toHaveLength(2);
    buttons[0]!.click();
    const first = frame();
    vi.advanceTimersByTime(4000);
    open(buttons[1]!);
    expect(first.isConnected).toBe(false);
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
    expect(buttons[0]!.textContent).toBe('Run demo');
    ready();
    vi.advanceTimersByTime(8000);
    expect(document.querySelector('.demo-error:not([hidden])')).toBeNull();
    buttons[1]!.click();
    expect(document.querySelector('iframe')).toBeNull();
  });
});
