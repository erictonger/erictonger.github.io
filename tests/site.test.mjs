import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const origin = 'https://erictonger.github.io';
const read = path => readFileSync('dist/'+path,'utf8');
const pages = readdirSync('dist', {recursive:true}).filter(file => file.endsWith('index.html'));
const asFile = path => decodeURIComponent(path.slice(1))+(path.endsWith('/') ? 'index.html' : '');

test('Homepage, article archive, feed and sitemap exist', () => {
  for (const file of ['index.html','posts/index.html','certifications/index.html','awards/index.html','sitemap-index.xml','rss.xml','og.png'])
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

test('Projects lists the original destinations in the header and keeps featured reading separate', () => {
  const home = read('index.html');
  assert.deepEqual([...home.matchAll(/<section id="([^"]+)"/g)].map(m => m[1]),['work','projects','blog','certifications','awards','about']);
  assert.deepEqual([...home.matchAll(/<a data-id="([^"]+)"/g)].map(m => m[1]),['work','projects','blog','certifications','awards']);
  assert.match(home,/<a data-id="blog" href="\/posts\/">/);
  assert.ok(home.includes('class="job"'));
  const workSection = home.split('<section id="work">')[1]?.split('</section>')[0];
  const projectSection = home.split('<section id="projects">')[1]?.split('</section>')[0];
  const blogSection = home.split('<section id="blog">')[1]?.split('</section>')[0];
  assert.match(home,/<a class="secondary" href="#blog">/);
  assert.match(blogSection,/href="\/posts\/network-delivery\//);
  assert.match(read('posts/index.html'),/href="\/posts\/network-delivery\//);
  const workItems = [...workSection.matchAll(/<li>(.*?)<\/li>/gs)].map(([,item]) => item);
  for (const [highlight,slug] of [['客户成功管理（CSM）','customer-success-platform'],['网络管理平台研发','monitoring-lifecycle']]) {
    const item = workItems.find(item => item.includes(`<b>${highlight}</b>`));
    assert.ok(item?.includes(`href="/posts/${slug}/"`),highlight);
  }
  assert.match(blogSection,/href="\/posts\/monitoring-lifecycle\//);
  assert.match(blogSection,/href="\/posts\/approval-service\//);
  assert.doesNotMatch(projectSection,/核心工作与成果|相关技术博客|href="\/posts\//);
  assert.doesNotMatch(projectSection,/项目成果目录/);
  for (const file of ['index.html','posts/index.html']) {
    const picker = read(file).match(/<div id="project-picker" inert>(.*?)<\/ul>/s)?.[1];
    assert.ok(picker,file);
    const projectLinks = [...picker.matchAll(/<a href="([^"]+)"><svg[^>]*aria-hidden="true"[^>]*>[^]*?<\/svg>\s*<span>([^<]+)<\/span><\/a>/g)];
    const prefix = file === 'index.html' ? '#' : '/#';
    assert.deepEqual(projectLinks.map(([,href,label]) => [href,label]),[
      [prefix+'delivery','Network'],[prefix+'operations','NetDevOps'],[prefix+'agent','AI'],
    ]);
  }
  assert.ok(!home.includes('**'));
  for (const id of ['delivery','operations','agent','dhcp']) {
    const entry = projectSection.split('<article id="'+id+'"')[1]?.split('</article>')[0];
    assert.ok(entry?.includes('class="highlights"') && !entry.includes('<details'),id);
  }
});

test('Every header uses the independent avatar, and the portrait stays on the home page', () => {
  for (const file of pages) {
    const html = read(file);
    assert.match(html,/<header>[^]*?<img src="\/_astro\/avatar\.[^"]+\.webp"/);
    assert.equal(html.includes('/_astro/portrait.'),file === 'index.html');
  }
});

test('Article image triggers use local originals and open in the article viewer', () => {
  const articles = pages.filter(file => /^posts\/[^/]+\/index\.html$/.test(file));
  for (const file of articles) {
    const html = read(file);
    assert.match(html,/<dialog id="article-image-viewer"/);
    assert.doesNotMatch(html,/<a[^>]+href="images\/[^"]+"[^>]+target="_blank"/);
    for (const [,src] of html.matchAll(/<button[^>]+class="article-image-trigger"[^>]+data-original="([^"]+)"/g)) {
      assert.ok(existsSync('dist/'+file.replace('index.html',src)),src);
    }
  }
  assert.match(read('posts/network-delivery/index.html'),/class="article-image-trigger"/);
});
