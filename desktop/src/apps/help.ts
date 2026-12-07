import type { AppFactory } from '../types';
import './docs.css';

const topics = [
  {
    title: 'Welcome to Waffle 98',
    text: '<p>You are on Jared Lyon’s personal site, dressed as a Windows 98 desktop. You can read about his work, explore projects, or just look around.</p><p>For the quickest route to his resume, open <strong>Start → Documents → Resume.doc</strong>. You can also type <strong>resume</strong> in Run.</p>',
  },
  {
    title: 'The Agent Transit strip',
    text: '<p>You are watching Jared’s AI coding agents running live on his home lab. Each train is one agent. Hover over a train for details about its work.</p><p>You can read the departure board like this: <strong>ON TIME</strong> means working, <strong>DELAYED</strong> means blocked or waiting, and <strong>ARRIVED</strong> means the task is done. Idle agents stay in the yard.</p><p>When the agents are idle, you see <strong>No service</strong>. If the connection is offline or the feed is stale, you cannot treat the strip as a current update.</p>',
  },
  {
    title: 'Opening programs',
    text: '<p>Double-click a desktop icon to open it. You can drag icons to rearrange them, or right-click the desktop and choose <strong>Arrange Icons</strong> to put them back.</p><p>Use the taskbar to return to an open window. You can drag a window by its title bar, minimize it, or close it with the title-bar buttons.</p><p>Open <strong>Start</strong> for programs, documents, hobbies and favorites. Follow a submenu arrow to see what is inside.</p>',
  },
  {
    title: 'The terminal',
    text: '<p>You can still use the original text site. Open the <strong>Terminal</strong> desktop icon or find it under <strong>Start → Programs → Accessories</strong>.</p><p>You can also visit <a href="https://terminal.jaredalyon.dev" target="_blank" rel="noopener noreferrer">terminal.jaredalyon.dev</a> directly. You get the same work and project write-ups in their original terminal setting.</p>',
  },
  {
    title: 'Run and Find',
    text: '<p>Open <strong>Start → Run…</strong> and type a program name, such as <strong>calfog</strong>, <strong>winamp</strong> or <strong>resume</strong>. You can also enter a full http:// or https:// address. Your last eight successful commands appear as suggestions.</p><p>Open <strong>Start → Find → Files or Folders…</strong> to search every write-up, including the archive. Use <strong>Named</strong> for a title or path and <strong>Containing text</strong> for words inside a document. If you fill both fields, a result must match both.</p><p>Double-click a result, or select it and press Enter. Choose <strong>New Search</strong> to clear the search.</p>',
  },
  {
    title: 'Keyboard shortcuts',
    text: '<ul><li>Press <strong>Ctrl+Esc</strong> to open Start.</li><li>Press <strong>Esc</strong> to close the focused window, or dismiss an open menu first.</li><li>Use the <strong>arrow keys</strong> to move between desktop icons, then <strong>Enter</strong> to open one.</li><li>In Start, use <strong>Up</strong> and <strong>Down</strong> to move, <strong>Right</strong> to open a submenu, and <strong>Left</strong> to go back one level.</li><li>Use <strong>Tab</strong> to move between controls. In this Contents list, move with the arrow keys and press <strong>Enter</strong> to read a topic.</li></ul>',
  },
  {
    title: 'On a phone',
    text: '<p>You start with the resume on a phone. Your windows fill the available screen so you can read without managing overlapping windows.</p><p>Tap an icon or a Find result once to open it. Use Start to explore, and the taskbar to return to a window you already opened. You can scroll inside a document to keep reading.</p>',
  },
];

export const helpApp: AppFactory = key => {
  if (key !== 'help') return null;
  return {
    key, route: '/help', title: 'Waffle 98 Help', icon: 'help', width: 680, height: 480, resizable: true, fill: { width: 0.45, height: 0.7 },
    render() {
      const root = document.createElement('div');
      root.className = 'doc-app help-app';
      root.innerHTML = '<div class="help-layout"><nav class="help-contents" aria-label="Help contents"><p>Contents</p><ul class="tree-view"><li class="help-book"><span>Waffle 98</span><ul></ul></li></ul></nav><section class="help-topic" aria-labelledby="help-topic-title" tabindex="0"><h1 id="help-topic-title"></h1><div></div></section></div>';
      const list = root.querySelector('.help-book > ul')!;
      const pane = root.querySelector<HTMLElement>('.help-topic')!;
      const heading = pane.querySelector('h1')!;
      const body = pane.querySelector('div')!;
      for (const [index, topic] of topics.entries()) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = topic.title;
        button.tabIndex = index === 0 ? 0 : -1;
        button.setAttribute('aria-pressed', String(index === 0));
        button.addEventListener('click', () => {
          for (const other of list.querySelectorAll('button')) {
            other.setAttribute('aria-pressed', String(other === button));
            other.tabIndex = other === button ? 0 : -1;
          }
          heading.textContent = topic.title;
          body.innerHTML = topic.text;
          pane.scrollTop = 0;
        });
        button.addEventListener('keydown', event => {
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? topics.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + topics.length) % topics.length;
          const buttons = list.querySelectorAll('button');
          for (const [at, other] of buttons.entries()) other.tabIndex = at === next ? 0 : -1;
          buttons[next]?.focus();
        });
        item.append(button);
        list.append(item);
      }
      heading.textContent = topics[0].title;
      body.innerHTML = topics[0].text;
      return root;
    },
  };
};
