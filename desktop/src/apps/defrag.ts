import type { AppFactory } from '../types';
import { DAILY, FIRST_DAY } from '../data/commits';
import { activityLevel, contributionStats, orderSteps, shuffledDays } from '../defrag-layout';
import './defrag.css';

const DURATION = 20_000;
const number = new Intl.NumberFormat('en-US');
const fullDate = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', dateStyle: 'medium' });
const dayDate = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
const monthName = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short' });
const dayCount = (count: number) => `${number.format(count)} ${count === 1 ? 'contribution' : 'contributions'}`;

export const defragApp: AppFactory = key => {
  if (key !== 'defrag') return null;
  let frame = 0;
  return {
    key, route: '/defrag', title: 'Defragmenting Drive C:', icon: 'defrag', width: 560, height: 440, resizable: true,
    render(host) {
      const root = document.createElement('div');
      root.className = 'defrag-app';
      root.innerHTML = `<fieldset class="defrag-map"><legend>Drive C: contribution map</legend>
          <div class="defrag-scroll"><div class="defrag-calendar"><div class="defrag-months" aria-hidden="true"></div>
            <div class="defrag-grid" role="group" aria-label="Daily contributions. Use arrow keys to inspect each day."></div>
          </div></div><p class="defrag-day">Choose a block to see its date and count.</p>
        </fieldset>
        <label class="defrag-progress"><progress max="100" value="0" aria-label="Defragmentation progress"></progress><span>0% Complete</span></label>
        <div class="defrag-controls"><button type="button" title="Stop the animation and show the ordered year">Stop</button>
          <button type="button">Pause</button><button type="button" aria-expanded="false" aria-controls="defrag-legend">Show Legend</button>
        </div>
        <ul id="defrag-legend" class="defrag-legend" aria-label="Contributions per day" hidden></ul>
        <dl class="defrag-totals"></dl>
        <div class="status-bar"><p class="status-bar-field defrag-source"></p></div>`;
      const months = root.querySelector<HTMLElement>('.defrag-months')!;
      const calendar = root.querySelector<HTMLElement>('.defrag-calendar')!;
      const grid = root.querySelector<HTMLElement>('.defrag-grid')!;
      const dayInfo = root.querySelector<HTMLElement>('.defrag-day')!;
      const progress = root.querySelector('progress')!;
      const percent = root.querySelector('.defrag-progress span')!;
      const [stop, pause, legendButton] = root.querySelectorAll<HTMLButtonElement>('.defrag-controls button');
      const legend = root.querySelector<HTMLElement>('.defrag-legend')!;
      const first = new Date(FIRST_DAY);
      const start = first.getTime();
      const offset = first.getUTCDay();
      const dates = DAILY.map((_, day) => new Date(start + day * 86_400_000));
      const labels = DAILY.map((count, day) => `${dayDate.format(dates[day])}: ${dayCount(count)}`);
      const { total, busiestDay, longestStreak, currentStreak } = contributionStats(DAILY);
      calendar.style.setProperty('--weeks', String(Math.ceil((offset + DAILY.length) / 7)));
      months.style.visibility = 'hidden';
      for (const [day, date] of dates.entries()) {
        if (date.getUTCDate() !== 1 && (day !== 0 || date.getUTCDate() > 21)) continue;
        const label = document.createElement('span');
        label.style.gridColumn = String(1 + Math.floor((day + offset) / 7));
        label.textContent = monthName.format(date);
        months.append(label);
      }
      for (const [level, label] of ['0', '1–9', '10–29', '30–99', '100+'].entries()) {
        const item = document.createElement('li');
        const block = document.createElement('span');
        block.className = 'defrag-block';
        block.dataset.level = String(level);
        block.setAttribute('aria-hidden', 'true');
        item.append(block, label);
        legend.append(item);
      }
      root.querySelector('.defrag-totals')!.innerHTML = `<dt>Total contributions</dt><dd>${number.format(total)}</dd>
        <dt>Busiest day</dt><dd>${fullDate.format(dates[busiestDay])}: ${number.format(DAILY[busiestDay])}</dd>
        <dt>Longest streak</dt><dd>${longestStreak} ${longestStreak === 1 ? 'day' : 'days'}</dd>
        <dt>Current streak</dt><dd>${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}</dd>`;
      root.querySelector('.defrag-source')!.textContent = `Daily contributions from my public GitHub profile, ${fullDate.format(first)} to ${fullDate.format(dates[dates.length - 1])}.`;

      const order = host.reducedMotion ? DAILY.map((_, day) => day) : shuffledDays(DAILY.length);
      const swaps = orderSteps(order);
      let done = 0;
      let cursor = 0;
      let inspected = -1;
      let elapsed = 0;
      let startedAt = performance.now();
      const cells = order.map((_, index) => {
        const block = document.createElement('button');
        block.type = 'button';
        block.className = 'defrag-block';
        block.tabIndex = index === 0 ? 0 : -1;
        const slot = index + offset;
        block.style.gridArea = `${1 + slot % 7} / ${1 + Math.floor(slot / 7)}`;
        const inspect = () => {
          inspected = index;
          dayInfo.textContent = labels[order[index]];
        };
        block.addEventListener('pointerenter', inspect);
        block.addEventListener('focus', () => {
          cells[cursor].tabIndex = -1;
          block.tabIndex = 0;
          cursor = index;
          inspect();
        });
        block.addEventListener('click', () => { block.focus(); inspect(); });
        grid.append(block);
        return block;
      });
      const paint = (index: number) => {
        const day = order[index];
        cells[index].dataset.level = String(activityLevel(DAILY[day]));
        cells[index].setAttribute('aria-label', labels[day]);
        if (inspected === index) dayInfo.textContent = labels[day];
      };
      cells.forEach((_, index) => paint(index));
      grid.addEventListener('keydown', event => {
        const row = (cursor + offset) % 7;
        let next = cursor;
        switch (event.key) {
          case 'ArrowLeft': next -= 7; break;
          case 'ArrowRight': next += 7; break;
          case 'ArrowUp': if (row > 0) next--; break;
          case 'ArrowDown': if (row < 6) next++; break;
          case 'Home': next = 0; break;
          case 'End': next = cells.length - 1; break;
          default: return;
        }
        event.preventDefault();
        cells[next]?.focus();
      });
      const update = (ratio: number) => {
        const goal = Math.floor(swaps.length * ratio);
        while (done < goal) {
          const [a, b] = swaps[done++];
          [order[a], order[b]] = [order[b], order[a]];
          paint(a);
          paint(b);
        }
        const value = Math.floor(100 * ratio);
        if (progress.value !== value) {
          progress.value = value;
          percent.textContent = `${value}% Complete`;
        }
        if (ratio === 1) {
          cancelAnimationFrame(frame);
          frame = 0;
          months.style.visibility = 'visible';
          if (document.activeElement === pause || document.activeElement === stop) legendButton.focus();
          stop.disabled = pause.disabled = true;
        }
      };
      const tick = (now: number) => {
        const ratio = Math.min(1, (elapsed + now - startedAt) / DURATION);
        update(ratio);
        if (ratio < 1) frame = requestAnimationFrame(tick);
      };
      if (swaps.length) frame = requestAnimationFrame(tick);
      else update(1);
      stop.addEventListener('click', () => update(1));
      pause.addEventListener('click', () => {
        if (frame) {
          cancelAnimationFrame(frame);
          frame = 0;
          elapsed += performance.now() - startedAt;
          pause.textContent = 'Resume';
        } else {
          startedAt = performance.now();
          frame = requestAnimationFrame(tick);
          pause.textContent = 'Pause';
        }
      });
      legendButton.addEventListener('click', () => {
        legend.hidden = !legend.hidden;
        legendButton.setAttribute('aria-expanded', String(!legend.hidden));
        legendButton.textContent = legend.hidden ? 'Show Legend' : 'Hide Legend';
      });
      return root;
    },
    destroy() { cancelAnimationFrame(frame); },
  };
};
