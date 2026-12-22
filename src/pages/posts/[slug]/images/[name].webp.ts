// Keep the full-size original available via the figure link. Only render the
// preview sizes referenced by the author, including still frames for GIFs.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { publishedPosts } from '../../../../data/posts';

interface Preview { source: string; width: number }

export async function getStaticPaths() {
  const paths = [];
  for (const {id:slug, body} of await publishedPosts()) {
    const files = new Set(body?.match(/images\/[\w-]+\.(?:png|gif)\.(?:720|1440)\.webp/g));
    for (const file of files) {
      const name = file.slice('images/'.length, -'.webp'.length);
      const [base, ext, width] = name.split('.');
      paths.push({
        params:{slug,name},
        props:{source:'public/posts/'+slug+'/images/'+base+'.'+ext, width:Number(width)},
      });
    }
  }
  return paths;
}

export async function GET({props}: {props:Preview}) {
  const bytes = await readFile(props.source);
  const image = await sharp(bytes).resize({width:props.width, withoutEnlargement:true})
    .webp({quality:88, smartSubsample:true}).toBuffer();
  return new Response(new Uint8Array(image), {headers:{'Content-Type':'image/webp'}});
}
