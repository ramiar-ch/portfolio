// @ts-check

// Play each card's cover while it is hovered or focused. Pausing keeps
// currentTime, so returning continues from the same point. On touch, where
// there is no hover, a tap toggles playback instead.
for (const card of document.querySelectorAll('.projects li')) {
  const video = /** @type {HTMLVideoElement | null} */ (card.querySelector('video.cover'));
  if (!video) continue;
  let touch = false;
  const play = () => void video.play().catch(() => {});
  card.addEventListener('pointerenter', (event) => {
    if (/** @type {PointerEvent} */ (event).pointerType !== 'touch') play();
  });
  card.addEventListener('pointerleave', () => video.pause());
  card.addEventListener('focusin', play);
  card.addEventListener('focusout', (event) => {
    const next = /** @type {FocusEvent} */ (event).relatedTarget;
    if (!card.contains(/** @type {Node | null} */ (next))) video.pause();
  });
  video.addEventListener('pointerdown', (event) => {
    touch = /** @type {PointerEvent} */ (event).pointerType === 'touch';
  });
  video.addEventListener('click', () => {
    if (touch) (video.paused ? play : () => video.pause())();
  });
}
