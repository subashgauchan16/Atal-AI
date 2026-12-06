// Phone chrome that reacts to scrolling: the top bar turns to glass once content passes under it, and
// the floating tab bar shrinks to icons on the way down and opens out again on the way up.
export function initChrome() {
  const canvas = document.getElementById('canvas'), top = document.getElementById('top');
  if (!canvas || !top) return;
  let lastY = 0, ticking = false;
  const tick = () => {
    ticking = false;
    const y = canvas.scrollTop, bar = document.querySelector('.tabbar');
    top.classList.toggle('glass', y > 6);
    if (bar) {
      if (y < 40) bar.classList.remove('mini');
      else if (y > lastY + 6) bar.classList.add('mini');
      else if (y < lastY - 6) bar.classList.remove('mini');
    }
    if (Math.abs(y - lastY) > 6 || y < 40) lastY = y;
  };
  canvas.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }, { passive: true });
  // a new screen starts with the full bar and a clear top
  window.addEventListener('hashchange', () => { lastY = 0; top.classList.remove('glass'); document.querySelector('.tabbar')?.classList.remove('mini'); });
}
