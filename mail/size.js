// Only the display size is shared by the open rooms. Learning goals stay in the form.
export function mountSize(onChoose = () => {}) {
  const choices = ['small', 'medium', 'large'];
  const buttons = [...document.querySelectorAll('.sizing button')];
  function apply(value) {
    if (choices.includes(value)) onChoose(value);
    const size = choices.includes(value) ? value : 'medium';
    document.documentElement.dataset.size = size;
    for (const button of buttons)
      button.setAttribute('aria-pressed', String(button.textContent.toLowerCase() === size));
  }
  let stored;
  try {
    stored = localStorage.getItem('gold.open.display-size');
  } catch {}
  apply(stored);
  for (const button of buttons)
    button.onclick = () => {
      const size = button.textContent.toLowerCase();
      apply(size);
      try {
        localStorage.setItem('gold.open.display-size', size);
      } catch {}
    };
}
