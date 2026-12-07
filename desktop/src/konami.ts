export function watchKonami(onCode: () => void): void {
  const sequence = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  let pending: string[] = [];
  window.addEventListener('keydown', event => {
    if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]')) {
      pending = [];
      return;
    }
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    pending.push(event.key.toLowerCase());
    while (pending.length && !pending.every((key, index) => key === sequence[index])) pending.shift();
    if (pending.length === sequence.length) { pending = []; onCode(); }
  });
}
