export function runBoot(): Promise<void> {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.className = 'boot-screen';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    const logo = document.createElement('img');
    logo.src = '/boot/logo.svg';
    logo.alt = '';
    const title = document.createElement('h1');
    title.textContent = 'Waffle 98';
    const announcement = document.createElement('p');
    announcement.textContent = 'Starting Waffle 98';
    const progress = document.createElement('div');
    progress.className = 'boot-progress';
    progress.setAttribute('aria-hidden', 'true');
    progress.append(document.createElement('span'));
    const hint = document.createElement('small');
    hint.textContent = 'Press any key to skip.';
    overlay.append(logo, title, announcement, progress, hint);
    const finish = (event?: Event) => {
      event?.preventDefault();
      event?.stopImmediatePropagation();
      window.clearTimeout(timer);
      window.removeEventListener('keydown', finish, true);
      window.removeEventListener('pointerdown', finish, true);
      overlay.remove();
      resolve();
    };
    const timer = window.setTimeout(finish, 3000);
    window.addEventListener('keydown', finish, true);
    window.addEventListener('pointerdown', finish, true);
    document.body.append(overlay);
  });
}
