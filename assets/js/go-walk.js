document.querySelectorAll('[data-walk]').forEach(root => {
  const frames = [...root.querySelectorAll('[data-frame]')];
  const controls = root.querySelector('.go-viz__toolbar');
  let current = 0;
  function show(step) {
    current = Math.max(0, Math.min(step, frames.length - 1));
    frames.forEach((frame, i) => { frame.hidden = i !== current; });
    controls.querySelector('[data-delta="-1"]').disabled = current === 0;
    controls.querySelector('[data-delta="1"]').disabled = current === frames.length - 1;
  }
  controls.addEventListener('click', event => {
    const button = event.target.closest('button[data-delta]');
    if (!button) return;
    const delta = Number(button.dataset.delta);
    show(delta ? current + delta : 0);
  });
  show(0);
  controls.hidden = false;
});
