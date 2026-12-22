import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

// Convert one chosen original. The unprocessed photos directory stays local.
const args = process.argv.slice(2);
const avatar = args[0] === '--avatar';
if (avatar) args.shift();
const [source, ...extra] = args;
if (!source || extra.length) {
  console.error('用法：npm run hero:photo -- [--avatar] "照片路径"');
  process.exit(1);
}

async function readPhoto(file) {
  if (!/\.hei[cf]$/i.test(file)) return readFile(file);
  if (process.platform !== 'darwin') {
    throw new Error('HEIC 转换需要 macOS。其他系统请先导出为 JPEG、PNG 或 WebP。');
  }
  const dir = await mkdtemp(join(tmpdir(), 'hero-photo-'));
  try {
    const jpeg = join(dir, 'image.jpg');
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '96',
      '-Z', '2200', resolve(file), '--out', jpeg]);
    return await readFile(jpeg);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// Resolve EXIF orientation before dropping the original metadata (Sharp default).
const size = avatar ? 320 : 2200;
const photo = await sharp(await readPhoto(source)).autoOrient()
  .resize(size, size, {fit:'inside', withoutEnlargement:true})
  .webp({quality:91}).toBuffer();
const folder = new URL('../src/assets/hero/', import.meta.url);
await mkdir(folder, { recursive:true });
const file = avatar ? 'avatar.webp' : 'portrait.webp';
await writeFile(new URL(file, folder), photo);
console.log('已更新 src/assets/hero/' + file);
