// The page of a share link. The key is the part after #: it must not reach any request.
import { parseShareLink, readRecord, type ShareLink, type SharedQuery } from './record';

const SENT = 'Someone sent you a FetchXML query.';
const DOES_NOT_RUN = 'The query does not run until you press Execute.';
const INTRO = {
  extension: `${SENT} ${DOES_NOT_RUN}`,
  install: `${SENT} Open it in Power Explorer, a free query builder for Microsoft Dataverse. ${DOES_NOT_RUN}`,
  phone: `${SENT} Power Explorer runs on a computer: open this link there to use it.`,
};
const PROBLEMS = {
  gone: ['This link no longer works', 'A shared query is deleted after one day. Ask the person who sent the link for a new one.'],
  incomplete: [
    'This link is not complete',
    'Part of the address is missing or changed. Copy the whole link from the message, with everything after the # sign, and open it again.',
  ],
  failed: ['The query did not load', 'The link may still be good. Check your connection and try again.'],
} as const;

type Problem = keyof typeof PROBLEMS;
/** `absent`: nothing took the message. `silent`: something did and has not answered. */
type Reply = 'absent' | 'silent' | { answer: any };

const main = document.querySelector('main')!;
const part = <T extends HTMLElement = HTMLElement>(name: string) => main.querySelector<T>(`[data-${name}]`)!;
const extensionId = main.dataset.extensionId!;
// Set by the script in the head of Layout.astro
const visitor = document.documentElement.dataset.visitor;
const address = location.href;

// The default action would replace the key in the address with #main
document.querySelector('a.skip')!.addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});
// A link with another key, pasted into the same tab
addEventListener('hashchange', () => location.reload());
for (const control of [part('retry'), part('again-link')]) {
  control.addEventListener('click', (event) => {
    event.preventDefault();
    location.reload();
  });
}

load();

async function load() {
  part('intro').textContent = 'Loading…';
  part('intro').hidden = false;

  const link = parseShareLink(location.pathname, location.hash);
  if (!link) return showProblem('incomplete');

  let record: { data: string; expiresAt: string };
  try {
    const response = await fetch(`/api/share/${link.id}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (response.status === 404) return showProblem('gone');
    if (response.status === 400) return showProblem('incomplete');
    if (!response.ok) return showProblem('failed');
    record = await response.json();
  } catch {
    return showProblem('failed');
  }

  let query: SharedQuery;
  try {
    query = await readRecord(record.data, link.key);
  } catch {
    return showProblem('incomplete');
  }

  await showActions(link);
  showQuery(query, record.expiresAt);
}

function showProblem(problem: Problem) {
  const [title, text] = PROBLEMS[problem];
  part('title').textContent = title;
  part('intro').textContent = text;
  part('again').hidden = problem !== 'gone';
  part('retry-row').hidden = problem !== 'failed';
}

async function showActions(link: ShareLink) {
  if (visitor === 'phone') {
    part('intro').textContent = INTRO.phone;
    const copy = part<HTMLButtonElement>('copy-link');
    copy.hidden = false;
    copy.addEventListener('click', () => copyText(address, copy, 'Link copied'));
    part('actions').hidden = false;
    return;
  }

  const desktop = part<HTMLAnchorElement>('open-desktop');
  desktop.href = `powerexplorer://q/${link.id}#${link.key}`;
  desktop.addEventListener('click', () => (part('desktop-note').hidden = false));

  if (visitor === 'chrome' || visitor === 'edge') {
    await offerExtension(link);
  } else {
    part('intro').textContent = INTRO.install;
    part('unsupported-note').hidden = false;
    desktop.classList.replace('line', 'accent');
  }
  desktop.hidden = false;
  part('actions').hidden = false;
}

async function offerExtension(link: ShareLink) {
  const open = part<HTMLButtonElement>('open-extension');
  const install = part<HTMLAnchorElement>('install');

  const showFound = (found: boolean) => {
    part('intro').textContent = found ? INTRO.extension : INTRO.install;
    open.hidden = !found;
    install.hidden = part('install-note').hidden = found;
  };
  const isFound = (reply: Reply) => reply !== 'absent';

  open.addEventListener('click', async () => {
    if (open.ariaDisabled) return;
    open.ariaDisabled = 'true';
    part('no-answer').hidden = true;
    const reply = await askExtension({ type: 'open-shared-query', id: link.id, key: link.key }, 15_000);
    part('no-answer').hidden = typeof reply === 'object' && reply.answer?.ok === true;
    open.ariaDisabled = null;
  });

  // After the visit to the store: an open page does not always see a new extension, so reload it once
  let left = false;
  let checking = false;
  install.addEventListener('click', () => (left = true));
  const lookAgain = async () => {
    if (!left || checking || document.visibilityState !== 'visible') return;
    checking = true;
    if (isFound(await ping())) {
      left = false;
      showFound(true);
    } else if (!history.state?.reloaded) {
      history.replaceState({ reloaded: true }, '');
      location.reload();
    }
    checking = false;
  };
  addEventListener('focus', lookAgain);
  document.addEventListener('visibilitychange', lookAgain);

  const reply = await ping();
  showFound(isFound(reply));
  part('no-answer').hidden = reply !== 'silent';
}

function ping() {
  return askExtension({ type: 'ping' }, 3_000);
}

function askExtension(message: object, timeout: number): Promise<Reply> {
  // Chrome gives a page `chrome.runtime` only when an installed extension lists this site
  const runtime = (window as any).chrome?.runtime;
  if (!runtime?.sendMessage) return Promise.resolve('absent');
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('silent'), timeout);
    runtime.sendMessage(extensionId, message, (answer: unknown) => {
      clearTimeout(timer);
      resolve(runtime.lastError ? 'absent' : { answer });
    });
  });
}

function showQuery(query: SharedQuery, expiresAt: string) {
  const until = new Date(expiresAt);
  const day = until.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const time = until.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  part('expires').textContent = `Works until ${day}, ${time}`;
  part('environment').textContent = query.environmentHost ? `For ${query.environmentHost}` : '';
  // textContent only: this is text from another person
  part('xml').textContent = query.xml;

  const copy = part<HTMLButtonElement>('copy-xml');
  copy.addEventListener('click', () => copyText(query.xml, copy, 'XML copied'));
  part('query').hidden = false;
}

async function copyText(text: string, button: HTMLButtonElement, done: string) {
  const label = (button.dataset.label ??= button.textContent!);
  let copied = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    copied = false;
  }
  button.textContent = copied ? 'Copied' : 'Could not copy';
  part('announce').textContent = copied ? done : 'Could not copy';
  setTimeout(() => {
    button.textContent = label;
    part('announce').textContent = '';
  }, 2_000);
}
