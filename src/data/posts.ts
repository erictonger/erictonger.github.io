import { getCollection } from 'astro:content';

export async function publishedPosts() {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return posts.sort((a,b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const postDate = (date: Date) => date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
