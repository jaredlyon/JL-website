import type { AppFactory } from '../types';
import './docs.css';

const topics = [
  {
    title: 'Welcome to Waffle 98',
    text: '<p>You are on Jared Lyon’s personal site, dressed as a Windows 98 desktop. You can read about his work, explore projects, or just look around.</p><p>For the quickest route to his resume, open <strong>Start → Documents → Resume.doc</strong>. You can also type <strong>resume</strong> in Run.</p><p>Every program and document has its own address, so you can bookmark or share the one you are looking at.</p>',
  },
  {
    title: 'The Agent Transit strip',
    text: '<p>You are watching Jared’s AI coding agents running live on his home lab. Each train is one agent. Hover over a train, or select it, for details about its work.</p><p>You can read the departure board like this: <strong>ON TIME</strong> means working, <strong>DELAYED</strong> means blocked or waiting, and <strong>ARRIVED</strong> means the task is done. Idle agents stay in the yard.</p><p>The line under the trains counts who is working and says how old the update is. If the feed is out of date or cannot be reached, it says that instead.</p>',
  },
  {
    title: 'Windows and the taskbar',
    text: '<p>Double-click a desktop icon to open it. Drag a window by its title bar, and resize it from any edge or corner. Double-click the title bar to maximize it.</p><p>The button beside Start is <strong>Show Desktop</strong>: press it once to put every window away, and again to bring them back. When many windows are open, the <strong>»</strong> button lists the rest.</p><p>Right-click a title bar, a taskbar button, an icon or the desktop for more choices. Right-click an empty part of the taskbar to cascade or tile your windows. Click the clock for a calendar.</p><p>You can drag icons to rearrange them. Right-click the desktop and choose <strong>Arrange Icons</strong> to put them back.</p>',
  },
  {
    title: 'Art, photos and films',
    text: '<p>The <strong>ASCII Art Gallery</strong> holds seven moving pieces. Pick one from the list, copy a link to it, or view it full screen. Some answer to the mouse: feed the koi, draw in the sand, turn the rose. Any of them can be your screen saver in <strong>Display Properties</strong>.</p><p><strong>Photos</strong> is a contact sheet of Jared’s film and digital photos. <strong>Media Player</strong> lists short films he worked on. A film loads from YouTube only when you press Play.</p>',
  },
  {
    title: 'Winamp',
    text: '<p>Winamp plays eight of Jared’s playlists through Spotify’s own player, which lists the songs. Double-click a playlist to play it, or tap it on a phone. To skip to another song, pick it in the Spotify player. If you are not signed in to Spotify, you hear short previews.</p><p>If nothing starts, press Play in the Spotify player once. Your browser may ask for that first click. Closing Winamp stops the music; minimizing it does not.</p>',
  },
  {
    title: 'System tools',
    text: '<p><strong>System Monitor</strong> shows live readings from waffle, one of the two DGX Sparks in Jared’s home lab, and how busy his coding agents are.</p><p><strong>Disk Defragmenter</strong> sorts a year of his GitHub contributions into order, one block per day. Point at a block to see its date and count.</p><p><strong>Notepad</strong> keeps your text in this browser only.</p>',
  },
  {
    title: 'Minesweeper',
    text: '<p>Choose a level and see your best times in the <strong>Game</strong> menu. Right-click or hold to flag. Click an opened number to open its neighbours once you have flagged enough mines around it.</p><p>On the keyboard, use the arrow keys to move, Space to open and F to flag.</p>',
  },
  {
    title: 'Contacting Jared',
    text: '<p>Open <strong>Contact</strong>, write your message and press <strong>Send</strong>. It goes to his inbox, and your address is used only to reply to you. You can also copy the message or open it in your own mail app.</p>',
  },
  {
    title: 'The terminal',
    text: '<p>You can still use the original text site. Open the <strong>Terminal</strong> desktop icon or find it under <strong>Start → Programs → Accessories</strong>.</p><p>You can also visit <a href="https://terminal.jaredalyon.dev" target="_blank" rel="noopener noreferrer">terminal.jaredalyon.dev</a> directly. You get the same work and project write-ups in their original terminal setting.</p>',
  },
  {
    title: 'Run and Find',
    text: '<p>Open <strong>Start → Run…</strong> and type a program name, such as <strong>calfog</strong>, <strong>winamp</strong> or <strong>resume</strong>. You can also enter a full http:// or https:// address. Your last eight successful commands appear as suggestions.</p><p>Open <strong>Start → Find → Files or Folders…</strong> to search every document, photo, film and gallery piece. Use <strong>Named</strong> for a name and <strong>Containing text</strong> for words inside a document. If you fill both fields, a result must match both.</p><p>Double-click a result, or select it and press Enter. Choose <strong>New Search</strong> to clear the search.</p>',
  },
  {
    title: 'Keyboard shortcuts',
    text: '<ul><li>Press <strong>Ctrl+Esc</strong> to open Start.</li><li>Press <strong>Esc</strong> to close an open menu or picture first, then the focused window.</li><li>Use the <strong>arrow keys</strong> to move between desktop icons, then <strong>Enter</strong> to open one.</li><li>Press <strong>Shift+F10</strong> for the right-click menu.</li><li>In Start, use <strong>Up</strong> and <strong>Down</strong> to move, <strong>Right</strong> to open a submenu, and <strong>Left</strong> to go back one level.</li><li>Use <strong>Tab</strong> to move between controls. In this Contents list, move with the arrow keys and press <strong>Enter</strong> to read a topic.</li></ul>',
  },
  {
    title: 'On a phone',
    text: '<p>You start with the resume on a phone. Your windows fill the available screen so you can read without managing overlapping windows.</p><p>Tap an icon or a Find result once to open it, and tap <strong>Back</strong> to return. Use Start to explore. You can scroll inside a document to keep reading.</p>',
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
