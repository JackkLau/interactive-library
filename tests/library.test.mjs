import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { load } from 'cheerio';
import { catalog, renderBook, renderCover } from '../src/lib/books.ts';

const site = new URL('https://library.test/');
const folder = t => {
  const root = mkdtempSync(join(tmpdir(), 'paper-library-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'books'));
  return root;
};

test('a single HTML file becomes a searchable standalone book without a manifest', t => {
  const dir = folder(t);
  assert.deepEqual(catalog(dir), []);
  const file = join(dir, 'books', '山 海.html');
  writeFileSync(file, '<h1>山与海</h1><p>一段导读</p><script>window.x = 1 < 2</script>');
  const [book] = catalog(dir);
  assert.equal(book.title, '山与海');
  assert.equal(book.description, '一段导读');
  assert.equal(decodeURI(book.href), '/books/山-海/');
  assert.match(renderCover(book), /山与海/);
  const $ = load(renderBook(book, site));
  assert.equal($('head title').length, 1);
  assert.match($('title').text(), /山与海/);
  assert.equal($('meta[name=description]').attr('content'), '一段导读');
  assert.equal($('link[rel=canonical]').attr('href'), site.origin + book.href);
  assert.equal($('a[href="/"]').length, 1);
  assert.ok($('script').text().includes('window.x = 1 < 2'));
  writeFileSync(file, '<title>新标题</title>');
  assert.equal(catalog(dir)[0].title, '新标题');
  rmSync(file);
  assert.deepEqual(catalog(dir), []);
});

test('existing author metadata and scripts survive, no duplicate SEO fields', t => {
  const dir = folder(t);
  const html = `<!doctype html><html><head><title>书名 · 全书图解</title>
    <meta name="author" content="作者"><meta name="category" content="文学">
    <meta name="description" content="文本 &amp; 文本">
    <meta name="book:slug" content="demo"><meta property="og:image" content="https://library.test/pic.jpg">
    <link rel="canonical" href="https://old.test/"></head>
    <body><script>const fn = () => '<h1>读书</h1>'</script></body></html>`;
  writeFileSync(join(dir, 'demo.html'), html);
  const [book] = catalog(dir);
  assert.equal(book.title, '书名');
  assert.equal(book.author, '作者');
  assert.equal(book.category, '文学');
  assert.equal(book.cover, 'https://library.test/pic.jpg');
  const rendered = renderBook(book, site);
  const $ = load(rendered);
  for (const selector of ['title', 'meta[name=description]', 'link[rel=canonical]', 'meta[property="og:image"]']) {
    assert.equal($(selector).length, 1);
  }
  assert.equal($('meta[name=description]').attr('content'), '文本 & 文本');
  assert.equal($('link[rel=canonical]').attr('href'), 'https://library.test/books/demo/');
  assert.equal(JSON.parse($('script[type="application/ld+json"]').text()).author.name, '作者');
  assert.ok(rendered.includes("<script>const fn = () => '<h1>读书</h1>'</script>"));
  assert.equal(readFileSync(book.path, 'utf8'), html);
  writeFileSync(join(dir, 'books', 'demo.html'), '<h1>冲突</h1>');
  assert.throws(() => catalog(dir), /重复/);
});

test('the supplied book retains every original script, data bundle and chapter anchor', () => {
  const book = catalog().find(b => b.slug === 'work-consumerism-and-the-new-poor');
  assert.equal(book.title, '工作、消费主义和新穷人');
  assert.equal(book.author, '齐格蒙特·鲍曼');
  const original = load(readFileSync(book.path, 'utf8'));
  const result = load(renderBook(book, site));
  assert.deepEqual(result('script:not([type="application/ld+json"])').map((_, e) => result(e).html()).get(),
    original('script').map((_, e) => original(e).html()).get());
  assert.equal(result('#nav a[href="#chapter/1"]').length, 1);
  assert.equal(result('#nav a[href="#read/106"]').length, 1);
  assert.ok(book.chapters.length === 6);
  const published = renderBook(book, site, true);
  assert.ok(!published.includes('chatgpt.com/space/'));
  assert.ok(!published.includes('以下两项延伸阅读'));
  assert.equal(load(published)('#bundle').text(), original('#bundle').text());
});

test('novel keeps its images, source text and reader while exposing chapter links', () => {
  const novel = catalog().find(book => book.slug === 'tian-mu-hong-chen');
  assert.equal(novel.title, '天幕红尘');
  assert.equal(novel.author, '豆豆');
  assert.equal(novel.chapters.length, 51);
  assert.equal(novel.chapters[2], '后座上的梦');
  const source = readFileSync(novel.path, 'utf8');
  const rendered = renderBook(novel, site);
  const scripts = source.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi);
  assert.equal(scripts.length, 3);
  for (const original of scripts) assert.ok(rendered.includes(original));
  assert.ok(rendered.includes('href="https://library.test/books/tian-mu-hong-chen/"'));
  assert.ok(rendered.includes('aria-label="返回书库"'));
});

test('offline novels keep all text, artwork and original controls with chapter links', () => {
  for (const [slug, title, count, last, preface] of [
    ['bei-pan', '背叛', 15, '两份空白的决定书', false],
    ['yao-yuan-de-jiu-shi-zhu', '遥远的救世主', 46, '隔窗相送', true],
  ]) {
    const book = catalog().find(b => b.slug === slug);
    assert.equal(book.title, title);
    assert.equal(book.author, '豆豆');
    assert.equal(book.category, '长篇小说');
    assert.equal(book.chapters.length, count);
    assert.equal(book.chapters.at(-1), last);
    assert.equal(book.hasPreface, preface);
    assert.equal(book.chapterLabels.at(-1), preface ? '尾声' : '第十五章');
    const original = load(readFileSync(book.path, 'utf8'));
    const $ = load(renderBook(book, site, true));
    assert.equal($('#transcript pre').length, count + Number(preface));
    assert.ok($('#transcript').text() === original('#transcript').text());
    assert.ok($('style').first().text() === original('style').first().text());
    assert.ok($('body script').first().text() === original('body script').first().text());
    assert.equal($('header #paper-home[href="/"]').length, 1);
    assert.equal($('link[rel=canonical]').attr('href'), site.origin + book.href);
    assert.equal($('meta[property="og:image"]').attr('content'), site.origin + book.cover);
    assert.ok(readFileSync(join('public', book.cover)).length > 0);
  }
});
