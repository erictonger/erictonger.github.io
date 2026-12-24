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
  assert.deepEqual([...blogSection.matchAll(/class="post-title"[^>]*><a href="\/posts\/([^/]+)\/"/g)].map(([,slug]) => slug),[
    'network-delivery','monitoring-lifecycle','router-forwarding','network-acceptance-framework',
  ]);
  assert.match(read('posts/index.html'),/href="\/posts\/network-delivery\//);
  const workItems = [...workSection.matchAll(/<li>(.*?)<\/li>/gs)].map(([,item]) => item);
  for (const [highlight,slug] of [
    ['客户成功管理（CSM）','customer-success-platform'],['网络管理平台研发','monitoring-lifecycle'],
    ['网络上线验收标准化','network-acceptance-framework'],['后端服务重构与迁移','approval-service'],
  ]) {
    const item = workItems.find(item => item.includes(`<b>${highlight}</b>`));
    assert.ok(item?.includes(`href="/posts/${slug}/"`),highlight);
  }
  const troubleshootingIndex = workItems.findIndex(item => item.includes('<b>复杂网络故障攻坚</b>'));
  assert.ok(troubleshootingIndex >= 0 && workItems[troubleshootingIndex+1]?.includes('href="/posts/network-acceptance-framework/"'));
  assert.match(projectSection,/开发智能网络运营分析和配置自动化 Skill。\s*<a[^>]*href="\/posts\/network-operations-ai-skills\/">AI 网络运维的五项技能/);
  assert.doesNotMatch(projectSection,/核心工作与成果|相关技术博客/);
  assert.doesNotMatch(projectSection,/项目成果目录/);
  for (const file of ['index.html','posts/index.html']) {
    const picker = read(file).match(/<div id="project-picker" inert[^>]*>(.*?)<\/ul>/s)?.[1];
    assert.ok(picker,file);
    const projectLinks = [...picker.matchAll(/<a href="([^"]+)"><svg[^>]*aria-hidden="true"[^>]*>[^]*?<\/svg>\s*<span>([^<]+)<\/span><\/a>/g)];
    const prefix = file === 'index.html' ? '#' : '/#';
    assert.deepEqual(projectLinks.map(([,href,label]) => [href,label]),[
      [prefix+'delivery','Network'],[prefix+'operations','NetDevOps'],[prefix+'agent','AI'],
    ]);
    const blogPicker = read(file).match(/<div id="blog-picker" inert[^>]*>(.*?)<\/ul>/s)?.[1];
    assert.ok(blogPicker,file);
    const blogLinks = [...blogPicker.matchAll(/<a href="([^"]+)" data-blog-category="[^"]+"><svg[^>]*aria-hidden="true"[^>]*>[^]*?<\/svg>\s*<span>([^<]+)<\/span><\/a>/g)];
    assert.deepEqual(blogLinks.map(([,href,label]) => [href,label.replaceAll('&amp;','&')]),[
      ['/posts/?category=routing-switching','Routing & Switching'],
      ['/posts/?category=network-automation','Network Automation'],['/posts/?category=observability','Observability'],
      ['/posts/?category=backend-engineering','Backend Engineering'],['/posts/?category=customer-success','Customer Success'],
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
    assert.match(html,/<header class="site-header">[^]*?<img src="\/_astro\/avatar\.[^"]+\.webp"/);
    assert.equal(html.includes('/_astro/portrait.'),file === 'index.html');
  }
});

test('Award wording is shared by the homepage and awards page', () => {
  for (const file of ['index.html','awards/index.html']) {
    const html = read(file);
    for (const detail of [
      '3A认证与Dot1X技术建设 提升服务稳定性加强',
      '网络服务申请产品化，全流程、全生命周期闭环',
      '海外xx业务网络建设，xx个站点在预定周期内完成建设，达成里程碑',
      '从0到1 搭建企业网络，保障业务平滑使用与稳定连续',
    ]) assert.ok(html.includes(detail),file+': '+detail);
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
  const routing = read('posts/router-forwarding/index.html');
  assert.match(routing,/ip route-static 203\.0\.113\.0 24 198\.51\.100\.3/);
  assert.match(routing,/data-original="images\/recursive-lookup\.svg"/);
  const acceptance = read('posts/network-acceptance-framework/index.html');
  assert.equal(acceptance.match(/data-original="images\/fig-/g)?.length,8);
});

test('Every published article has an archive card with an illustration, overview and tags', () => {
  const archive = read('posts/index.html');
  const cards = [...archive.matchAll(/<article class="post-card"[^>]*>(.*?)<\/article>/gs)].map(([,card]) => card);
  const articlePages = pages.filter(file => /^posts\/[^/]+\/index\.html$/.test(file));
  assert.equal(cards.length,articlePages.length);
  const topicIds = [...archive.matchAll(/data-category-filter="([^"]+)"/g)].map(([,id]) => id);
  const cardTopics = [...archive.matchAll(/<article class="post-card" data-category="([^"]+)"/g)].map(([,id]) => id);
  assert.equal(cardTopics.length,cards.length);
  assert.ok(cardTopics.every(id => topicIds.includes(id)));
  const routingCard = cards.findIndex(card => card.includes('href="/posts/router-forwarding/"'));
  assert.equal(cardTopics[routingCard],'routing-switching');
  for (const file of articlePages) {
    const card = cards.find(card => card.includes(`href="/${file.replace('index.html','')}"`));
    assert.ok(card,file);
    assert.match(card,/<img src="\//);
    assert.match(card,/class="post-category"/);
    assert.match(card,/class="post-takeaway"[^>]*><strong[^>]*>[^<]+/);
    assert.match(card,/class="tags" aria-label="技术标签"/);
  }
});
