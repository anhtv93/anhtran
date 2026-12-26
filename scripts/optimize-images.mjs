// Đổi ảnh JPEG/PNG trong public/assets và public/Logos sang WebP.
// Dùng khi thêm ảnh mới:  chép ảnh vào thư mục đó  →  npm run images  →  xoá ảnh gốc.
//   assets/*.jpeg  →  *.webp (1400px, máy tính) và *-800.webp (điện thoại)
//   Logos/*.png    →  *.webp (480px)
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const convert = async (dir, pattern, outputs) => {
  const files = (await readdir(dir)).filter((name) => pattern.test(name));
  await Promise.all(files.flatMap((file) => outputs.map(async ({ width, suffix = '', quality }) => {
    const target = path.join(dir, `${path.parse(file).name}${suffix}.webp`);
    const { size } = await sharp(path.join(dir, file)).rotate().resize({ width, withoutEnlargement: true }).webp({ quality }).toFile(target);
    console.log(`${target}  ${(size / 1024).toFixed(0)} KB`);
  })));
};

await convert('public/assets', /\.jpe?g$/i, [{ width: 1400, quality: 78 }, { width: 800, suffix: '-800', quality: 74 }]);
await convert('public/Logos', /\.png$/i, [{ width: 480, quality: 86 }]);
