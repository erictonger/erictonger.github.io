import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const origin = 'https://erictonger.github.io';
const read = path => readFileSync('dist/'+path,'utf8');
const pages = readdirSync('dist', {recursive:true}).filter(file => file.endsWith('index.html'));
const asFile = path => decodeURIComponent(path.slice(1))+(path.endsWith('/') ? 'index.html' : '');

test('Homepage, article archive, feed and sitemap exist', () => {
  for (const file of ['index.html','posts/index.html','sitemap-index.xml','rss.xml','og.png'])
    assert.ok(existsSync('dist/'+file),file);
  for (const page of pages.filter(p => p.startsWith('posts/') && p !== 'posts/index.html'))
    assert.ok(read('rss.xml').includes(page.replace('index.html','')),page);
});

test('Hero uses a responsive priority image and excludes the original photo folder', () => {
  const hero = read('index.html').match(/<section class="hero"[^>]*>(.*?)<\/section>/s)?.[1];
  const image = hero?.match(/<img\b[^>]*>/)?.[0];
  assert.ok(image);
  assert.match(image,/fetchpriority="high"/);
  assert.match(image,/srcset="[^"]+\.webp \d+w,/);
  assert.equal(existsSync('dist/photos'),false);
});

for (const file of pages) {
  const html = read(file);
  const url = new URL('/'+file.replace('index.html',''),origin);
  test(file+' headings, metadata and links', () => {
    assert.equal(html.match(/<h1\b/g)?.length,1);
    assert.ok(html.includes('rel="canonical" href="'+url.href+'"'));
    assert.match(html,/name="description" content="[^"]+"/);
    assert.match(html,/application\/ld\+json/);
    for (const [,raw] of html.matchAll(/<(?:a|link|script|img)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
      const u = new URL(raw,url);
      if (u.origin !== origin) continue;
      const target = asFile(u.pathname);
      assert.ok(existsSync('dist/'+target),raw);
      if (u.hash) assert.ok(read(target).includes('id="'+decodeURIComponent(u.hash.slice(1))+'"'),raw);
    }
  });
  test(file+' has local, described images and working responsive sources', () => {
    for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
      assert.match(img,/alt="[^"]+"/);
      assert.match(img,/width="\d+"/);
      assert.match(img,/height="\d+"/);
      assert.equal(new URL(img.match(/src="([^"]+)"/)[1],url).origin,origin);
    }
    for (const [,srcset] of html.matchAll(/\ssrcset="([^"]+)"/g)) {
      for (const src of srcset.split(',')) {
        const u = new URL(src.trim().split(' ')[0],url);
        assert.equal(u.origin,origin);
        assert.ok(existsSync('dist/'+asFile(u.pathname)),src);
      }
    }
  });
}

test('Home navigation follows the four sections, with work, featured posts and bilingual projects', () => {
  const home = read('index.html');
  const order = ['work','projects','experience','about'];
  assert.deepEqual([...home.matchAll(/<section id="([^"]+)"/g)].map(m => m[1]),order);
  assert.deepEqual([...home.matchAll(/<a data-id="([^"]+)"/g)].map(m => m[1]),order);
  assert.ok(home.includes('class="job"'));
  assert.match(home,/<h3><a href="\/posts\/[^/"]+\/"/);
  assert.ok(!home.includes('**'));
  const zh = [...home.matchAll(/<a href="#([^"]+)">[^<]*<\/a>/g)].map(m=>m[1]);
  for (const id of ['delivery','operations','agent','dhcp']) {
    assert.ok(zh.includes(id));
    const entry = home.split('<article id="'+id+'"')[1]?.split('</article>')[0];
    assert.ok(entry?.includes('data-timeline="zh"') && entry.includes('data-timeline="en"'),id);
  }
});

test('Every header uses the independent avatar, and the portrait stays on the home page', () => {
  for (const file of pages) {
    const html = read(file);
    assert.match(html,/<header>[^]*?<img src="\/_astro\/avatar\.[^"]+\.webp"/);
    assert.equal(html.includes('/_astro/portrait.'),file === 'index.html');
  }
});
