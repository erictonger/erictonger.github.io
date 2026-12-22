import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { publishedPosts } from '../data/posts';
import { site } from '../data/site';

export async function GET(context: APIContext) {
  return rss({
    site:context.site!, title:site.title, description:site.description,
    items:(await publishedPosts()).map(({id,data}) => ({
      title:data.title, description:data.summary, pubDate:data.date, link:'/posts/'+id+'/',
    })),
  });
}
