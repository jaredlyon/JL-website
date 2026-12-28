import { eggs } from './eggs';
import { iconUrl } from './types';

function showFullScreen(className: string, content: HTMLElement, onDone: () => void): void {
  const previous = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = className;
  overlay.tabIndex = -1;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', className === 'bsod-screen' ? 'Waffle 98 error' : 'Computer shut down');
  overlay.append(content);
  const finish = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    window.removeEventListener('keydown', finish, true);
    overlay.remove();
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    onDone();
  };
  overlay.addEventListener('click', finish, { once: true });
  window.addEventListener('keydown', finish, true);
  document.body.append(overlay);
  overlay.focus();
}

export function showShutdown(onDone: () => void): void {
  if (document.querySelector('.shutdown-dialog, .shutdown-screen')) return;
  const previous = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'window shell-dialog shutdown-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Shut Down Waffle 98');
  dialog.innerHTML = `<div class="title-bar"><div class="title-bar-text">Shut Down Waffle 98</div></div><form method="dialog"><div class="window-body shutdown-options"><img src="${iconUrl('shutdown')}" alt=""><fieldset><legend>What would you like the computer to do?</legend><div class="field-row"><input id="waffle-power-off" type="radio" name="power" value="off" checked><label for="waffle-power-off">Shut down</label></div><div class="field-row"><input id="waffle-power-restart" type="radio" name="power" value="restart"><label for="waffle-power-restart">Restart</label></div></fieldset></div><div class="dialog-buttons"><button value="ok" autofocus>OK</button><button value="cancel">Cancel</button></div></form>`;
  dialog.addEventListener('close', () => {
    const restart = dialog.querySelector<HTMLInputElement>('input[value="restart"]')!.checked;
    const accepted = dialog.returnValue === 'ok';
    dialog.remove();
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    if (!accepted) { onDone(); return; }
    if (restart) {
      try { localStorage.removeItem('waffle.booted'); } catch { /* Reload still restarts the desktop. */ }
      try { sessionStorage.setItem('waffle.restart', '1'); } catch { /* Reload still restarts the desktop. */ }
      location.reload();
      return;
    }
    eggs.found('shutdown');
    const content = document.createElement('div');
    const message = document.createElement('p');
    message.textContent = "It's now safe to turn off your computer.";
    const hint = document.createElement('small');
    hint.textContent = 'Click anywhere to turn it back on.';
    content.append(message, hint);
    showFullScreen('shutdown-screen', content, onDone);
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

export function showBsod(): void {
  if (document.querySelector('.bsod-screen')) return;
  eggs.found('konami');
  const content = document.createElement('div');
  const title = document.createElement('h1');
  title.textContent = 'Waffle 98';
  const message = document.createElement('p');
  message.textContent = 'A fatal exception 0E has occurred at 0028:C0FFEE in VXD WAFFLE(01) + 00001337. The current breakfast will be terminated.';
  const lines = document.createElement('ul');
  for (const text of ['Press any key to return to the desktop.', 'Pressing CTRL+ALT+DEL is more enthusiasm than this situation requires.']) {
    const line = document.createElement('li'); line.textContent = text; lines.append(line);
  }
  const hint = document.createElement('p');
  hint.className = 'bsod-hint';
  hint.textContent = 'Press any key to continue _';
  content.append(title, message, lines, hint);
  showFullScreen('bsod-screen', content, () => {});
}
