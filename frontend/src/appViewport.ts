// A full-screen iPhone PWA can retain Safari's shorter window/viewport height.
// Use the display height there so the content and navigation actually move down.
function installedWindowHeight(installed: boolean) {
  if (!installed || !/iPhone|iPod/.test(navigator.userAgent)) return window.innerHeight;
  const { width, height, orientation } = window.screen;
  const landscape = orientation?.type ? orientation.type.startsWith('landscape') : window.innerWidth > window.innerHeight;
  const displayWidth = landscape ? Math.max(width, height) : Math.min(width, height);
  const displayHeight = landscape ? Math.min(width, height) : Math.max(width, height);
  // Only expand a full-width phone window, never a narrower embedded window.
  return Math.abs(displayWidth - window.innerWidth) < 1
    ? Math.max(window.innerHeight, displayHeight) : window.innerHeight;
}

export function trackAppViewport() {
  const viewport = window.visualViewport;
  const standalone = window.matchMedia('(display-mode: standalone)');
  const resize = () => {
    if (viewport && viewport.scale !== 1) return;
    const installed = standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const windowHeight = installedWindowHeight(Boolean(installed));
    const editing = document.activeElement?.matches('input, textarea, [contenteditable="true"]');
    // A small difference can be system UI; a keyboard takes a substantial part
    // of the window. Keep external-keyboard focus from shortening the app.
    const keyboardOpen = editing && viewport && windowHeight - viewport.height > 150;
    document.documentElement.dataset.keyboardOpen = keyboardOpen ? 'true' : 'false';
    document.documentElement.dataset.viewportMode = installed && !keyboardOpen ? 'standalone' : 'visual';
    document.documentElement.style.setProperty('--app-height',
      `${installed && !keyboardOpen ? windowHeight : viewport?.height ?? window.innerHeight}px`);
    // The full display can extend below the usable web viewport. Paint the bar
    // through that area, but keep its controls above any native bottom overlay.
    const visibleBottom = (viewport?.height ?? window.innerHeight) + (viewport?.offsetTop ?? 0);
    document.documentElement.style.setProperty('--app-bottom-obstruction',
      `${installed && !keyboardOpen ? Math.max(0, windowHeight - visibleBottom) : 0}px`);
    // Keyboards can pan the visible area independently of resizing it. Keep
    // Coach aligned with that area rather than the top of the layout viewport.
    document.documentElement.style.setProperty('--app-offset-top',
      `${installed && !keyboardOpen ? 0 : viewport?.offsetTop ?? 0}px`);
  };
  resize();
  viewport?.addEventListener('resize', resize);
  viewport?.addEventListener('scroll', resize);
  window.addEventListener('resize', resize);
  window.addEventListener('pageshow', resize);
  standalone.addEventListener('change', resize);
  document.addEventListener('visibilitychange', resize);
  document.addEventListener('focusin', resize);
  document.addEventListener('focusout', resize);
  return () => {
    viewport?.removeEventListener('resize', resize);
    viewport?.removeEventListener('scroll', resize);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pageshow', resize);
    standalone.removeEventListener('change', resize);
    document.removeEventListener('visibilitychange', resize);
    document.removeEventListener('focusin', resize);
    document.removeEventListener('focusout', resize);
    document.documentElement.style.removeProperty('--app-height');
    document.documentElement.style.removeProperty('--app-offset-top');
    document.documentElement.style.removeProperty('--app-bottom-obstruction');
    delete document.documentElement.dataset.viewportMode;
    delete document.documentElement.dataset.keyboardOpen;
  };
}
