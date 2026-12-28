export function messageBox(opts: { title: string; text: string; icon?: 'info' | 'warning' | 'error'; returnFocus?: HTMLElement }): Promise<void> {
  return new Promise(resolve => {
    const previous = opts.returnFocus ?? document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'window shell-dialog message-box';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', opts.title);
    const title = document.createElement('div');
    title.className = 'title-bar';
    const label = document.createElement('div');
    label.className = 'title-bar-text';
    label.textContent = opts.title;
    title.append(label);
    const body = document.createElement('div');
    body.className = 'window-body message-body';
    const icon = document.createElement('span');
    icon.className = `message-symbol message-${opts.icon ?? 'info'}`;
    icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('p');
    text.textContent = opts.text;
    const form = document.createElement('form');
    form.method = 'dialog';
    form.className = 'dialog-buttons';
    const ok = document.createElement('button');
    ok.textContent = 'OK';
    ok.autofocus = true;
    form.append(ok);
    body.append(icon, text);
    dialog.append(title, body, form);
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); dialog.close(); }
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
      resolve();
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}
