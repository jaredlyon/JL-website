import { iconUrl, type AppFactory } from '../types';
import { messageBox } from '../dialog';
import { wireContent } from './wordpad';
import './docs.css';
import './contact.css';

const ENDPOINT = 'https://feed.jaredalyon.dev/v1/contact';
const RECIPIENT = 'jaredalyon@gmail.com';
const DRAFT_KEY = 'waffle.contactDraft';
const SEND_AFTER = 3200;
const LIMITS = { name: 80, email: 200, subject: 150, message: 5000 };
const EMAIL = /^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/;

export const contactApp: AppFactory = (key, content) => {
  if (key !== 'contact') return null;
  const lifetime = new AbortController();
  return {
    key, route: '/contact', title: 'New Message - Outlook Express', icon: 'outlook', width: 560, height: 480, resizable: true, fill: { width: 0.4, height: 0.62 },
    render(host) {
      const openedAt = performance.now();
      const root = document.createElement('div');
      root.className = 'doc-app contact-app';
      root.innerHTML = `
        <form class="contact-form" novalidate>
          <div class="doc-toolbar contact-toolbar">
            <button class="contact-send" type="submit"><img src="${iconUrl('outlook')}" alt="" width="24" height="24">Send</button>
            <button class="contact-copy" type="button">Copy message</button>
            <button class="contact-mail" type="button">Open in mail app</button>
          </div>
          <div class="contact-fields">
            <div class="contact-field">
              <label for="contact-to">To:</label>
              <div class="contact-to"><input id="contact-to" type="email" readonly value="${RECIPIENT}"><button type="button" class="contact-copy-to" aria-label="Copy recipient address">Copy</button></div>
            </div>
            <div class="contact-field">
              <label for="contact-name">Your name:</label>
              <input id="contact-name" name="name" type="text" autocomplete="name" maxlength="${LIMITS.name}" aria-describedby="contact-name-error">
              <small id="contact-name-error" hidden></small>
            </div>
            <div class="contact-field">
              <label for="contact-email">Your email:</label>
              <input id="contact-email" name="email" type="email" autocomplete="email" maxlength="${LIMITS.email}" required aria-describedby="contact-email-error">
              <small id="contact-email-error" hidden></small>
            </div>
            <div class="contact-field">
              <label for="contact-subject">Subject:</label>
              <input id="contact-subject" name="subject" type="text" maxlength="${LIMITS.subject}" aria-describedby="contact-subject-error">
              <small id="contact-subject-error" hidden></small>
            </div>
            <div class="contact-field contact-body">
              <label for="contact-message">Message:</label>
              <textarea id="contact-message" name="message" minlength="10" maxlength="${LIMITS.message}" required aria-describedby="contact-message-error"></textarea>
              <small id="contact-message-error" hidden></small>
            </div>
            <label hidden>Website <input name="website" type="text" autocomplete="off" tabindex="-1"></label>
            <div class="contact-information"></div>
          </div>
        </form>
        <div class="status-bar"><p class="status-bar-field" role="status">Ready</p></div>`;
      const form = root.querySelector('form')!;
      const send = root.querySelector<HTMLButtonElement>('.contact-send')!;
      const status = root.querySelector<HTMLElement>('[role="status"]')!;
      const to = root.querySelector<HTMLInputElement>('#contact-to')!;
      const name = root.querySelector<HTMLInputElement>('#contact-name')!;
      const email = root.querySelector<HTMLInputElement>('#contact-email')!;
      const subject = root.querySelector<HTMLInputElement>('#contact-subject')!;
      const message = root.querySelector<HTMLTextAreaElement>('#contact-message')!;
      const website = root.querySelector<HTMLInputElement>('[name="website"]')!;
      const fields = { name, email, subject, message };
      type Field = keyof typeof fields;
      const fieldNames = Object.keys(fields) as Field[];

      try {
        const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null') as Partial<Record<Field, unknown>> | null;
        for (const key of fieldNames) {
          const value = draft?.[key];
          if (typeof value === 'string') fields[key].value = value;
        }
      } catch { /* The form still works without storage. */ }
      const saveDraft = () => {
        const draft = { name: name.value, email: email.value, subject: subject.value, message: message.value };
        try {
          if (Object.values(draft).some(Boolean)) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
          else sessionStorage.removeItem(DRAFT_KEY);
        } catch { /* The form still works without storage. */ }
      };

      const setError = (key: Field, text: string) => {
        const hint = root.querySelector<HTMLElement>(`#contact-${key}-error`)!;
        hint.textContent = text;
        hint.hidden = !text;
        if (text) fields[key].setAttribute('aria-invalid', 'true');
        else fields[key].removeAttribute('aria-invalid');
      };
      for (const key of fieldNames) {
        fields[key].addEventListener('input', () => { setError(key, ''); saveDraft(); });
      }

      const copy = async (field: HTMLInputElement | HTMLTextAreaElement, copied: string) => {
        try {
          await navigator.clipboard.writeText(field.value);
          if (!send.disabled) status.textContent = copied;
        } catch {
          field.focus();
          field.select();
          if (!send.disabled) status.textContent = 'Clipboard access is unavailable. The text is selected for you to copy.';
        }
      };
      root.querySelector('.contact-copy-to')!.addEventListener('click', () => void copy(to, 'Address copied.'));
      root.querySelector('.contact-copy')!.addEventListener('click', () => void copy(message, 'Message copied.'));
      root.querySelector('.contact-mail')!.addEventListener('click', () => {
        location.href = `mailto:${RECIPIENT}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(message.value)}`;
      });

      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (send.disabled || lifetime.signal.aborted) return;
        const draft = {
          name: name.value.trim(), email: email.value.trim(), subject: subject.value.trim(), message: message.value.trim(),
          website: website.value,
        };
        let firstInvalid: Field | undefined;
        for (const key of fieldNames) {
          const error = fields[key].value.length > LIMITS[key] ? `Use at most ${LIMITS[key]} characters.`
            : key === 'email' && !EMAIL.test(draft.email) ? 'Enter a valid email address.'
            : key === 'message' && draft.message.length < 10 ? 'Write at least 10 characters.' : '';
          setError(key, error);
          if (error) firstInvalid ??= key;
        }
        if (firstInvalid) {
          status.textContent = 'Check the marked fields, then try again.';
          fields[firstInvalid].focus();
          return;
        }

        send.disabled = true;
        for (const field of Object.values(fields)) field.readOnly = true;
        status.textContent = 'Sending…';
        const remaining = SEND_AFTER - (performance.now() - openedAt);
        if (remaining > 0) {
          await new Promise<void>(resolve => {
            const cancel = () => { window.clearTimeout(timer); resolve(); };
            const timer = window.setTimeout(() => {
              lifetime.signal.removeEventListener('abort', cancel);
              resolve();
            }, Math.ceil(remaining));
            lifetime.signal.addEventListener('abort', cancel, { once: true });
          });
        }
        if (lifetime.signal.aborted) return;

        let result = 0;
        try {
          const response = await fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...draft, elapsed: Math.round(performance.now() - openedAt) }),
            signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(15_000)]),
          });
          result = response.status;
        } catch { /* No HTTP response; keep the draft and offer the mail app. */ }
        if (lifetime.signal.aborted) return;
        for (const field of Object.values(fields)) field.readOnly = false;
        send.disabled = false;

        if (result === 204) {
          form.reset();
          saveDraft();
          status.textContent = 'Sent';
          void messageBox({ title: 'Outlook Express', text: 'Your message has been sent.' });
        } else {
          status.textContent = result === 400 ? 'The form was not accepted. Check your address and message before trying again.'
            : result === 429 ? 'The mail service is busy. Try later or use your mail app.'
            : result === 0 ? 'Could not reach the mail service. Your draft is still here.'
            : 'The mail service could not send your message. Your draft is still here.';
        }
      });
      const article = content.docs.get('contact');
      if (article) root.querySelector('.contact-information')!.append(article.node.cloneNode(true));
      wireContent(root, host);
      return root;
    },
    destroy() { lifetime.abort(); },
  };
};
