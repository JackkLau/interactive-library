const node = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector));
const input = node<HTMLInputElement>('#search');
const category = node<HTMLSelectElement>('#category');
const sort = node<HTMLSelectElement>('#sort');
const container = node('#books');
const cards = all('.book');
const shelves = all('[data-shelf]');
const modes = all('button[data-view]');
const labels = { all: '全部书籍', saved: '我的收藏', recent: '最近阅读' };
let shelf: keyof typeof labels = 'all';

function read(key: string) {
  try { return localStorage.getItem('paper.' + key) } catch { return null }
}
function write(key: string, value: string) {
  try { localStorage.setItem('paper.' + key, value) } catch { /* Keep the current session usable. */ }
}
function ids(key: string): string[] {
  try {
    const value = JSON.parse(read(key) || '[]');
    if (Array.isArray(value)) return value.filter(id => typeof id === 'string');
  } catch { /* Ignore corrupt local history. */ }
  return [];
}

let saved = new Set(ids('saved'));
let recent = ids('recent');
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
const index = cards.map(card => ({
  card, id: card.dataset.id!, title: card.dataset.title!, text: normalize(card.dataset.search!),
}));

function update() {
  const query = normalize(input.value);
  const filtering = !!input.value || !!category.value;
  let total = 0;
  for (const { card, id, text, title } of index) {
    const button = card.querySelector('.save')!;
    const collected = saved.has(id);
    button.setAttribute('aria-pressed', String(collected));
    button.setAttribute('aria-label', (collected ? '取消收藏' : '收藏') + '《' + title + '》');
    button.setAttribute('title', collected ? '取消收藏' : '收藏');
    card.hidden = !text.includes(query) || (!!category.value && category.value !== card.dataset.category) ||
      (shelf === 'saved' && !collected) || (shelf === 'recent' && !recent.includes(id));
    if (!card.hidden) total++;
  }
  for (const tab of shelves) tab.setAttribute('aria-pressed', String(tab.dataset.shelf === shelf));
  node('#heading').textContent = input.value ? '搜索结果' : labels[shelf];
  node('#total').textContent = total + ' 本';
  node('#clear').hidden = !input.value;
  node('.search kbd').hidden = !!input.value;
  node('#category-text').textContent = category.selectedOptions[0].text;
  node('#sort-text').textContent = sort.selectedOptions[0].text;
  node('#empty').hidden = total > 0;
  node('#empty h3').textContent = filtering ? '没有找到匹配的书籍' :
    { all: '书屋还没有藏书', saved: '还没有收藏书籍', recent: '还没有阅读记录' }[shelf];
  node('#reset').hidden = !cards.length;
  node('#reset').textContent = filtering ? '清除筛选' : '查看全部书籍';
  history.replaceState({ shelf, query: input.value, category: category.value, sort: sort.value }, '');
}

function reorder() {
  const ordered = [...cards];
  if (sort.value === 'name') ordered.sort((a,b) => a.dataset.title!.localeCompare(b.dataset.title!, 'zh'));
  else if (sort.value === 'old') ordered.reverse();
  else if (sort.value === 'recent') ordered.sort((a,b) => recent.indexOf(a.dataset.id!) - recent.indexOf(b.dataset.id!));
  for (const card of ordered) container.append(card);
  update();
}
function setShelf(key: keyof typeof labels, restore = false) {
  shelf = key;
  const state = restore ? history.state : null;
  input.value = state?.query || '';
  category.value = state?.category || '';
  if (category.selectedIndex < 0) category.value = '';
  sort.querySelector('[value="recent"]')?.remove();
  if (key === 'recent') sort.add(new Option('最近阅读', 'recent'), 0);
  sort.value = state?.sort || sort.options[0].value;
  if (sort.selectedIndex < 0) sort.selectedIndex = 0;
  reorder();
}
for (const el of shelves) el.onclick = () => setShelf(el.dataset.shelf as keyof typeof labels);
for (const { card, id } of index) {
  const dialog = card.querySelector('dialog');
  if (dialog) {
    card.querySelector<HTMLButtonElement>('.browse')!.onclick = () => dialog.showModal();
    dialog.querySelector('button')!.onclick = () => dialog.close();
  }
  card.querySelector<HTMLButtonElement>('.save')!.onclick = () => {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    write('saved', JSON.stringify([...saved]));
    update();
  };
  const remember = (event: MouseEvent) => {
    if (!(event.target as Element).closest('a')) return;
    dialog?.close();
    try {
      sessionStorage.setItem('paper.return', JSON.stringify({ ...history.state, y: window.scrollY }));
    } catch { /* Storage may be disabled. */ }
    recent = [id, ...recent.filter(other => id !== other)].slice(0, 100);
    write('recent', JSON.stringify(recent));
  };
  card.addEventListener('click', remember);
  card.addEventListener('auxclick', e => { if (e.button === 1) remember(e) });
}
function view(value: string) {
  container.dataset.view = value;
  for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.view === value));
}
for (const el of modes) el.onclick = () => {
  view(el.dataset.view!);
  write('view', el.dataset.view!);
};
view(read('view') === 'grid' ? 'grid' : 'list');
input.oninput = update;
category.onchange = update;
sort.onchange = reorder;
node('#clear').onclick = () => { input.value = ''; update(); input.focus() };
node('#reset').onclick = () => setShelf(input.value || category.value ? shelf : 'all');
const info = node<HTMLDialogElement>('#info');
node('#about').onclick = () => info.showModal();
node('#info button').onclick = () => info.close();
node('#top').onclick = () => window.scrollTo(0, 0);
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
  if (e.key === '/' && e.target !== input) { e.preventDefault(); input.focus() }
  if (e.key === 'Escape' && e.target === input) { input.value = ''; update(); input.blur() }
  if (e.key === 'Enter' && e.target === input && node('#total').textContent === '1 本')
    node<HTMLAnchorElement>('.book:not([hidden]) .read').click();
});
const theme = node('#theme');
function themeLabel() {
  theme.title = document.documentElement.dataset.theme === 'dark' ? '切换浅色模式' : '切换深色模式';
  theme.setAttribute('aria-label', theme.title);
}
theme.onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  write('theme', root.dataset.theme);
  themeLabel();
};
themeLabel();
// A reader's "书库" link starts a new history entry, unlike the browser Back action.
if (!history.state && document.referrer.startsWith(location.origin + '/books/')) {
  try {
    const previous = JSON.parse(sessionStorage.getItem('paper.return') || 'null');
    if (previous) history.replaceState(previous, '');
  } catch { /* Start with the complete shelf. */ }
}
const previousY = history.state?.y;
setShelf(Object.hasOwn(labels, history.state?.shelf) ? history.state.shelf : 'all', true);
if (previousY) window.scrollTo(0, previousY);
function refresh() {
  saved = new Set(ids('saved'));
  recent = ids('recent');
  reorder();
}
window.addEventListener('pageshow', event => { if (event.persisted) refresh() });
window.addEventListener('storage', refresh);
