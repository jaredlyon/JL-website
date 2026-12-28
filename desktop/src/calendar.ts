export function monthGrid(year: number, month: number): Array<number | null> {
  const date = new Date(0);
  date.setUTCFullYear(year, month, 1);
  const first = date.getUTCDay();
  date.setUTCFullYear(year, month + 1, 0);
  const days = date.getUTCDate();
  return Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, i) => {
    const day = i - first + 1;
    return day < 1 || day > days ? null : day;
  });
}

export function mountCalendar(clock: HTMLButtonElement): void {
  clock.setAttribute('aria-haspopup', 'dialog');
  clock.setAttribute('aria-expanded', 'false');
  let hide: ((restore?: boolean) => void) | undefined;
  clock.addEventListener('click', () => {
    if (hide) { hide(); return; }
    const popup = document.createElement('div');
    popup.className = 'tray-calendar window';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', 'Date/Time Properties');
    popup.innerHTML = `
      <div class="title-bar">
        <div class="title-bar-text">Date/Time Properties</div>
        <div class="title-bar-controls"><button type="button" aria-label="Close"></button></div>
      </div>
      <div class="calendar-nav">
        <button type="button" aria-label="Previous month">‹</button>
        <strong aria-live="polite"></strong>
        <button type="button" aria-label="Next month">›</button>
      </div>
      <table aria-label="Month calendar"><thead><tr></tr></thead><tbody></tbody></table>
    `;
    const header = popup.querySelector('thead tr')!;
    const weeks = popup.querySelector('tbody')!;
    const monthLabel = popup.querySelector('strong')!;
    const previous = popup.querySelector<HTMLButtonElement>('[aria-label="Previous month"]')!;
    const next = popup.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!;
    const weekdays = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
    const heading = new Intl.DateTimeFormat(undefined, { calendar: 'gregory', month: 'long', year: 'numeric' });
    const numbers = new Intl.NumberFormat(undefined, { useGrouping: false });
    for (let day = 0; day < 7; day++) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = weekdays.format(new Date(2026, 6, 5 + day, 12)); // July 5 is Sunday.
      header.append(cell);
    }
    const view = new Date();
    view.setDate(1);
    let renderedDay: string;
    const render = (today = new Date()) => {
      renderedDay = today.toDateString();
      const year = view.getFullYear();
      const month = view.getMonth();
      const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();
      monthLabel.textContent = heading.format(view);
      weeks.replaceChildren();
      const grid = monthGrid(year, month);
      for (const [i, day] of grid.entries()) {
        if (i % 7 === 0) weeks.insertRow();
        const cell = weeks.rows[weeks.rows.length - 1]!.insertCell();
        if (day === null) continue;
        cell.textContent = numbers.format(day);
        if (isCurrentMonth && day === today.getDate()) cell.setAttribute('aria-current', 'date');
      }
    };
    previous.addEventListener('click', () => { view.setMonth(view.getMonth() - 1); render(); });
    next.addEventListener('click', () => { view.setMonth(view.getMonth() + 1); render(); });
    render();

    const listeners = new AbortController();
    const checkDay = window.setInterval(() => {
      const today = new Date();
      if (today.toDateString() !== renderedDay) render(today);
    }, 30_000);
    const close = (restore = true) => {
      hide = undefined;
      window.clearInterval(checkDay);
      listeners.abort();
      popup.remove();
      clock.setAttribute('aria-expanded', 'false');
      if (restore) clock.focus({ preventScroll: true });
    };
    hide = close;
    popup.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.addEventListener('click', () => close());
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    popup.addEventListener('keydown', onEscape);
    clock.addEventListener('keydown', onEscape, { signal: listeners.signal });
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && next !== clock && !popup.contains(next)) close(false);
    };
    popup.addEventListener('focusout', onFocusOut, { signal: listeners.signal });
    clock.addEventListener('focusout', onFocusOut, { signal: listeners.signal });
    document.addEventListener('pointerdown', event => {
      if (event.target instanceof Node && !popup.contains(event.target) && !clock.contains(event.target)) close();
    }, { capture: true, signal: listeners.signal });
    clock.setAttribute('aria-expanded', 'true');
    clock.after(popup);
    previous.focus();
  });
}
