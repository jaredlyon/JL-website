import type { AppFactory } from '../types';
import { watchFeed } from '../feed';
import './sysmon.css';

const STALE_AFTER = 5 * 60_000;
const time = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' });
const number = new Intl.NumberFormat('en-US');
const chartNames = ['GPU load', 'Memory used'];

export const sysmonApp: AppFactory = key => {
  if (key !== 'sysmon') return null;
  let unsubscribe: (() => void) | undefined;
  let ageTimer = 0;
  return {
    key, route: '/sysmon', title: 'System Monitor', icon: 'sysmon', width: 460, height: 420, resizable: true,
    render() {
      const root = document.createElement('div');
      root.className = 'sysmon-app';
      root.innerHTML = `<fieldset class="sysmon-panel"><legend>waffle (DGX Spark)</legend>
          <p class="sysmon-empty" hidden>No readings from the machine yet.</p>
          <div class="sysmon-readings" hidden>
            <div class="sysmon-charts">${chartNames.map(name => `<figure>
              <figcaption>${name} · Last 60 minutes</figcaption>
              <svg viewBox="-0.5 -2 60 104" preserveAspectRatio="none" role="img"><polyline fill="none" stroke="currentColor"
                stroke-width="1.5" stroke-linecap="round" vector-effect="non-scaling-stroke" /></svg>
            </figure>`).join('')}</div>
            <dl class="sysmon-metrics">
              <dt>GPU load</dt><dd></dd><dt>GPU temperature</dt><dd></dd>
              <dt>Memory</dt><dd></dd><dt>Uptime</dt><dd></dd>
              <dt class="sysmon-requests" hidden>Agent requests today</dt><dd class="sysmon-requests" hidden></dd>
            </dl>
          </div>
          <dl class="sysmon-metrics sysmon-agents" hidden><dt>Agents</dt><dd></dd></dl>
        </fieldset>
        <div class="status-bar"><p class="status-bar-field" role="status"></p></div>`;
      const readings = root.querySelector<HTMLElement>('.sysmon-readings')!;
      const empty = root.querySelector<HTMLElement>('.sysmon-empty')!;
      const [gpu, temp, memory, uptime, requests] = readings.querySelectorAll('dd');
      const requestLabel = readings.querySelector<HTMLElement>('.sysmon-requests')!;
      const charts = readings.querySelectorAll('svg');
      const agents = root.querySelector<HTMLElement>('.sysmon-agents')!;
      const agentCounts = agents.querySelector('dd')!;
      const status = root.querySelector<HTMLElement>('[role="status"]')!;
      unsubscribe = watchFeed(view => {
        const { snapshot, lab } = view;
        const updateAge = () => {
          const remaining = lab ? lab.at + STALE_AFTER - Date.now() : 0;
          const stale = lab !== null && remaining <= 0;
          readings.classList.toggle('sysmon-stale', stale);
          const notes: string[] = [];
          if (view.state === 'connecting') notes.push('Connecting to the live feed…');
          if (view.state === 'unreachable') notes.push('The live feed is unreachable right now.');
          if (stale) notes.push(`Last reading ${time.format(lab.at)} PT`);
          if (snapshot && view.state === 'stale') notes.push('Agent counts may be out of date.');
          if (!notes.length) notes.push(lab ? 'Live readings' : 'Waiting for readings');
          const text = notes.join(' · ');
          if (status.textContent !== text) status.textContent = text;
          if (remaining > 0) ageTimer = window.setTimeout(updateAge, remaining);
        };
        window.clearTimeout(ageTimer);
        updateAge();
        readings.hidden = !lab;
        empty.hidden = !!lab;
        agents.hidden = !snapshot;
        if (snapshot) {
          let working = 0;
          let waiting = 0;
          for (const agent of view.agents) {
            if (agent.status === 'working') working++;
            if (agent.status === 'blocked') waiting++;
          }
          agentCounts.textContent = `${working} working, ${waiting} waiting`;
        }
        if (!lab) return;
        gpu.textContent = `${lab.gpu}%`;
        temp.textContent = `${lab.gpuTemp} °C`;
        memory.textContent = `${lab.ramUsed.toFixed(1)} of ${lab.ramTotal.toFixed(1)} GiB`;
        uptime.textContent = `${lab.uptimeDays} ${lab.uptimeDays === 1 ? 'day' : 'days'}`;
        requestLabel.hidden = requests.hidden = lab.requestsToday === null;
        if (lab.requestsToday !== null) requests.textContent = `about ${number.format(lab.requestsToday)}`;
        for (const [metric, chart] of charts.entries()) {
          const { history } = lab;
          const count = history.length;
          let low = 100;
          let high = 0;
          const points = history.map((pair, sample) => {
            const value = pair[metric];
            low = Math.min(low, value);
            high = Math.max(high, value);
            return `${60 - count + sample},${100 - value}`;
          });
          if (count === 1) points.unshift(`58.99,${100 - history[0][metric]}`);
          chart.querySelector('polyline')!.setAttribute('points', points.join(' '));
          const label = count
            ? `${chartNames[metric]}, last 60 minutes: ${count} ${count === 1 ? 'sample' : 'samples'}, latest ${history[count - 1][metric]}%, range ${low}% to ${high}%`
            : `${chartNames[metric]}: no history yet`;
          chart.setAttribute('aria-label', label);
        }
      });
      return root;
    },
    destroy() { unsubscribe?.(); window.clearTimeout(ageTimer); },
  };
};
