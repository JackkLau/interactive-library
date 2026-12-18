import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, parse } from 'node:path';
import { load, type CheerioAPI } from 'cheerio';
import { editions } from './editions.ts';

export const library = '纸间书屋';
const shortTitles = ['工作伦理', '消费美学', '福利国家', '底层阶级', '全球化', '生活道德'];
const clean = (value: string) => value.replace(/\s+/g, ' ').trim();
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const trimTitle = (s: string) => clean(s).replace(/\s*[-·丨｜|—_]+\s*(全书图解|全[本文]互动阅读|交互式阅读|交互图解|互动阅读)\s*$/, '');

// Read only the JSON chapter list from the offline reader, never execute uploaded JS.
function transcriptIndex($: CheerioAPI) {
  const texts = $('#transcript details pre[id^="text"]');
  if (!texts.length || !$('.mast .brand').length) return;
  const script = $('body > script:not([type])').last().text();
  const data = script.match(/\bCH\s*=\s*(\[[\s\S]*?\])\s*,\s*BIO\s*=/)?.[1];
  if (!data || !script.includes('function run(action)')) return;
  try {
    const rows = JSON.parse(data);
    if (!Array.isArray(rows) || rows.length !== texts.length ||
      !rows.every((row, i) => row?.n === i + 1 && typeof row.title === 'string' &&
        typeof row.label === 'string' && texts.eq(i).attr('id') === 'text' + row.n)) return;
    return {
      titles: rows.map(row => String(row.title)),
      labels: rows.map(row => String(row.label)),
      preface: $('#transcript details summary').first().text().trim() === '序',
    };
  } catch {
    // An unfamiliar reader can still be opened from its cover.
    return;
  }
}

function describe(path: string) {
  const { name } = parse(path);
  const $ = load(readFileSync(path, 'utf8'));
  const meta = (key: string) => clean($(`meta[name="${key}"],meta[property="${key}"]`).first().attr('content') || '');
  const edition = Object.hasOwn(editions, name) ? editions[name] : undefined;
  const byline = clean($('.kicker, header .brand small, header .mast .brand span').first().text());
  const author = meta('author') || meta('book:author') || clean($('[rel="author"], .author').first().text()) ||
    byline.match(/^(.{1,50}?)\s*著(?:\s|$)/)?.[1] || '';
  const titleFromHead = trimTitle($('head title').first().text());
  const parts = titleFromHead.split(/\s+[·|｜]\s+/);
  const title = meta('book:title') || (author && parts.at(-1) === author ? parts.slice(0,-1).join(' · ') : titleFromHead) ||
    clean($('h1').first().text()) || trimTitle(name) || name;
  const translator = meta('book:translator') || byline.match(/著\s+(.+?)\s*译/)?.[1] || '';
  const description = meta('description') || meta('og:description') || edition?.description ||
    clean($('main p, article p, body p').first().text()).slice(0, 150) || `阅读《${title}》${author ? '，' + author + ' 著' : ''}。`;
  const category = meta('book:category') || meta('category') || meta('article:section') || edition?.category || '未分类';
  const slug = (meta('book:slug') || edition?.slug || name).normalize('NFC')
    .toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '');
  if (!slug) throw new Error(`${path} 的文件名需要包含文字或数字，或指定 book:slug`);
  const encoded = encodeURIComponent(slug);
  const href = '/books/' + encoded + '/';
  const image = meta('book:cover') || meta('og:image') || meta('twitter:image') ||
    $('img.cover,img[data-cover]').first().attr('src') || edition?.cover || '';
  const fallback = '/covers/' + encoded + '.svg';
  const cover = /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpe?g|webp|avif|gif);base64,)/i.test(image) ? image : fallback;
  const illustrated = edition?.slug === 'work-consumerism-and-the-new-poor' && !!$('#bundle').length;
  const novel = edition?.slug === 'tian-mu-hong-chen' && !!$('#data[type="application/json"]').length;
  const transcript = transcriptIndex($);
  let chapters = illustrated ? shortTitles : transcript?.titles || [];
  if (novel) {
    const { C, S } = JSON.parse($('#data').text());
    chapters = C.slice(1).map((c: { ids: number[] }) => S[c.ids[0]].title);
  }
  return {
    path, slug, href, title, author, translator, description, category, cover,
    generated: cover === fallback, lang: $('html').attr('lang') || 'zh-CN',
    added: Date.parse(meta('book:added') || edition?.added || '') || statSync(path).mtimeMs,
    aliases: meta('book:aliases') || edition?.aliases || '',
    format: meta('book:format') || edition?.format, isbn: meta('book:isbn') || edition?.isbn,
    chapters, novel, chapterLabels: transcript?.labels, hasPreface: transcript?.preface,
    illustrations: illustrated ? $('body > svg').first().prop('outerHTML') || '' : '',
  };
}

export type Book = ReturnType<typeof describe>;
const cache = new Map<string, { mtime: number; size: number; book: Book }>();

// The HTML files are the catalog. Read only the two drop locations, never build output.
export function catalog(root = process.cwd()): Book[] {
  const books = new Map<string, Book>();
  for (const dir of [root, join(root, 'books')]) {
    for (const file of readdirSync(dir, { withFileTypes: true })) {
      if (!file.isFile() || !/^[^.].*\.html?$/i.test(file.name)) continue;
      if (dir === root && /^(index|404)\.html?$/i.test(file.name)) continue;
      const path = join(dir, file.name);
      const stat = statSync(path);
      let entry = cache.get(path);
      if (!entry || entry.mtime !== stat.mtimeMs || entry.size !== stat.size) {
        entry = { mtime: stat.mtimeMs, size: stat.size, book: describe(path) };
        cache.set(path, entry);
      }
      const { book } = entry;
      const previous = books.get(book.slug);
      if (previous) throw new Error(`书籍路径重复：${previous.path} 和 ${path}。请改文件名或 book:slug。`);
      books.set(book.slug, book);
    }
  }
  return [...books.values()].sort((a, b) => b.added - a.added || a.title.localeCompare(b.title, 'zh'));
}

// Keep the original reader intact locally. Its account-only links live inside a JS template.
export function renderBook(book: Book, site: URL, publishing = false): string {
  let source = readFileSync(book.path, 'utf8');
  if (publishing && book.slug === 'work-consumerism-and-the-new-poor') {
    source = source
      .replace('以下两项延伸阅读需联网并登录原账户。', '')
      .replace(/<div class="picker">(?:<a [^>]*href="https:\/\/chatgpt\.com\/space\/page_[^"]+">[^<]+<\/a>){2}<\/div>/g, '');
  }
  const $ = load(source);
  const head = $('head');
  const canonical = new URL(book.href, site).href;
  const cover = book.cover.startsWith('data:') ? undefined : new URL(book.cover, site).href;
  const addMeta = (key: string, content: string) => {
    if (!content || head.find(`meta[name="${key}"],meta[property="${key}"]`).length) return;
    head.append($('<meta>').attr(key.startsWith('og:') ? 'property' : 'name', key).attr('content', content));
  };
  if (!$('html').attr('lang')) $('html').attr('lang', book.lang);
  if (!head.find('meta[charset]').length) head.prepend('<meta charset="utf-8">');
  addMeta('viewport', 'width=device-width, initial-scale=1');
  if (!clean(head.find('title').text())) {
    head.find('title').remove();
    head.append($('<title>').text(`${book.title} · ${library}`));
  }
  head.find('link[rel="canonical"],meta[property="og:url"]').remove();
  head.append($('<link rel="canonical">').attr('href', canonical));
  addMeta('description', book.description);
  addMeta('author', book.author);
  addMeta('og:type', 'book');
  addMeta('og:url', canonical);
  addMeta('og:title', book.title);
  addMeta('og:description', book.description);
  addMeta('og:image', cover || '');
  addMeta('twitter:card', 'summary_large_image');
  if (!head.find('link[rel~="icon"]').length) head.append('<link rel="icon" href="/favicon.svg">');
  if (!$('script[type="application/ld+json"]').toArray().some(el => /"@type"\s*:\s*"Book"/.test($(el).text()))) {
    const schema = {
      '@context': 'https://schema.org', '@type': 'Book', name: book.title, url: canonical,
      author: book.author ? { '@type': 'Person', name: book.author } : undefined,
      translator: book.translator ? { '@type': 'Person', name: book.translator } : undefined,
      description: book.description, image: cover, inLanguage: book.lang,
      isbn: book.isbn,
    };
    head.append('<script type="application/ld+json">' + JSON.stringify(schema).replaceAll('<', '\\u003c') + '</script>');
  }

  const back = '<a id="paper-home" href="/" aria-label="返回书库"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>书库</a>';
  const nav = $('header .bar .brand, header .headin .brand, header .mast .brand').first();
  if (book.chapters.length && nav.length) {
    nav.wrap('<div class="paper-brand"></div>');
    nav.parent().prepend(back);
    if (book.chapterLabels) {
      // Use the same actions as the reader's own table of contents.
      nav.parent().find('#paper-home').attr('referrerpolicy', 'same-origin');
      $('body').append(`<script>(() => {
        const match = /^#chapter[/]([0-9]+)$/.exec(location.hash);
        if (match && +match[1] >= 1 && +match[1] <= ${book.chapters.length}) {
          run('ch:' + match[1]);
        } else if (${book.hasPreface} && location.hash === '#preface') {
          run('preface');
        } else return;
        history.replaceState(history.state, '', location.pathname + location.search);
      })()</script>`);
      head.append(`<style>
        .mast #nav{position:static;transform:none;align-self:stretch}
        @media(max-width:1250px){.mast .brand span{display:none}}
        @media(max-width:980px) and (min-width:801px),(max-width:450px){.mast .brand svg{display:none}}
        @media(max-width:360px){.mast #paper-home{font-size:0;gap:0}}
      </style>`);
    } else if (book.novel) {
      // Reuse the reader's own table of contents, including its progress handling.
      $('body').append(`<script>(() => {
        const match = /^#chapter[/]([0-9]+)$/.exec(location.hash);
        if (match && +match[1] >= 1 && +match[1] <= ${book.chapters.length}) {
          document.querySelector('#actions [data-act="toc"]')?.click();
          document.querySelectorAll('#inside button.chapter')[+match[1] - 1]?.click();
          history.replaceState(history.state, '', location.pathname + location.search);
        }
      })()</script>`);
      $('noscript').first().prepend('<h1>' + escape(book.title) + '</h1><p>' + escape(book.description) + '</p>');
      head.append('<style>@media(max-width:1250px){.paper-brand .brand small{display:none}}@media(max-width:500px){#head .paper-brand .brand svg{display:none}#head #paper-home{padding-right:6px;margin-right:6px}}@media(max-width:365px){#head #paper-home{font-size:0;gap:0}}</style>');
    }
    head.append(`<style>.paper-brand,#paper-home{display:flex;align-items:center}#paper-home{color:inherit;text-decoration:none;gap:5px;font:500 14px/1.5 sans-serif;border-right:1px solid #9cac9f;padding-right:14px;margin-right:14px;white-space:nowrap}@media(max-width:1100px){.bar .paper-brand .brand span{display:none}}@media(max-width:400px){#paper-home{margin-right:8px;padding-right:8px}.paper-brand .brand svg{display:none}}</style>`);
  } else {
    $('body').prepend(back);
    head.append('<style>#paper-home{display:flex;gap:6px;align-items:center;width:fit-content;margin:8px 16px;padding:5px 12px;background:#f4f4ec;color:#194f40;border-radius:5px;font:500 14px/1.6 sans-serif;text-decoration:none}</style>');
  }
  return $.html();
}

export function renderCover(book: Book) {
  const colors = ['#214e43', '#99442e', '#38536a', '#73543b'];
  const ink = colors[book.slug.codePointAt(0)! % colors.length];
  const lines = Array.from(book.title).join('').match(/.{1,7}/gu) || [];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="720" viewBox="0 0 480 720">
    <rect width="480" height="720" fill="${ink}"/><g fill="#f8edd8" font-family="serif">
    <text x="45" y="72" font-size="21" letter-spacing="5">${library}</text>
    <path stroke="#f8edd8" d="M45 100H435"/>
    ${lines.slice(0, 4).map((s, i) => `<text x="42" y="${193+i*70}" font-weight="bold" font-size="52">${escape(s)}</text>`).join('')}
    <text x="45" y="470" font-size="25">${escape(Array.from(book.author).slice(0, 14).join(''))}</text></g>
    <circle fill="#d96a42" cx="348" cy="565" r="63"/>
    <g fill="none" stroke="#f8edd8" stroke-width="2">${Array.from({length: 22}, (_, i) =>
      `<path d="M0 ${610+i*6} Q110 ${465+i*9} 240 ${609+i*6} Q360 ${725+i*4} 480 ${570+i*8}"/>`).join('')}</g>
    </svg>`;
}
