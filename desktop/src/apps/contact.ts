import { iconUrl, type AppFactory } from '../types';
import { wireContent } from './wordpad';
import './docs.css';

export const contactApp: AppFactory = (key, content) => {
  if (key !== 'contact') return null;
  return {
    key, route: '/contact', title: 'New Message - Outlook Express', icon: 'outlook', width: 560, height: 480, resizable: true, fill: { width: 0.4, height: 0.62 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app contact-app';
      root.innerHTML = '<form class="contact-form"><div class="doc-toolbar"><button class="contact-send" type="submit">Send</button></div><label class="contact-field">To:<input type="email" aria-label="To" readonly value="jaredalyon@gmail.com"><button type="button" data-copy="jaredalyon@gmail.com">Copy</button></label><label class="contact-field">Subject:<input name="subject" type="text"></label><div class="contact-body"><textarea name="body" aria-label="Message"></textarea></div></form><div class="contact-information"></div>';
      const icon = document.createElement('img');
      icon.src = iconUrl('outlook');
      icon.alt = '';
      icon.width = icon.height = 24;
      root.querySelector('.contact-send')!.prepend(icon);
      const form = root.querySelector('form')!;
      form.addEventListener('submit', event => {
        event.preventDefault();
        const subject = form.querySelector<HTMLInputElement>('[name="subject"]')!.value;
        const body = form.querySelector<HTMLTextAreaElement>('[name="body"]')!.value;
        location.href = `mailto:jaredalyon@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      });
      const article = content.docs.get('contact');
      if (article) root.querySelector('.contact-information')!.append(article.node.cloneNode(true));
      wireContent(root, host);
      return root;
    },
  };
};
