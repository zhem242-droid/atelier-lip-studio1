import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

/**
 * Draws an editorial luxury lipstick/lips emblem icon on RGBA buffer.
 */
function renderAtelierIcon(size, opaqueSquare = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const cornerR = size * 0.22;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Rounded square mask (disabled for Apple AppIcon opaque 1024x1024)
      const dx = Math.max(0, Math.abs(x + 0.5 - cx) - (size / 2 - cornerR));
      const dy = Math.max(0, Math.abs(y + 0.5 - cy) - (size / 2 - cornerR));
      const distCorner = Math.hypot(dx, dy);

      if (!opaqueSquare && distCorner > cornerR) {
        rgba[idx + 3] = 0;
        continue;
      }

      // Rich crimson-burgundy studio gradient
      const t = (x + y) / (2 * size);
      let r = Math.round(176 - t * 62);
      let g = Math.round(42 - t * 20);
      let b = Math.round(62 - t * 24);
      let a = opaqueSquare
        ? 255
        : distCorner > cornerR - 1.2
        ? Math.round(((cornerR - distCorner) / 1.2) * 255)
        : 255;

      // Normalized coordinates [-1, 1] for stylized lips silhouette
      const nx = (x + 0.5 - cx) / (size * 0.34);
      const ny = (y + 0.5 - cy) / (size * 0.24);

      if (Math.abs(nx) <= 1.05 && Math.abs(ny) <= 1.35) {
        const ax = Math.abs(nx);
        const upperOuter = -0.68 * Math.cos(ax * Math.PI * 0.52) - 0.16 * Math.exp(-Math.pow((ax - 0.38) / 0.22, 2)) + 0.08 * Math.exp(-Math.pow(ax / 0.16, 2));
        const lowerOuter = 0.85 * Math.cos(ax * Math.PI * 0.48);
        const parting = 0.05 * Math.cos(ax * Math.PI);

        const inUpper = ny >= upperOuter && ny <= parting && ax <= 1.0;
        const inLower = ny >= parting && ny <= lowerOuter && ax <= 1.0;

        if (inUpper || inLower) {
          // Cream-ivory silk lip silhouette with subtle specular glint
          const glint = Math.exp(-Math.pow((nx + 0.18) / 0.25, 2) - Math.pow((ny - 0.36) / 0.14, 2));
          r = Math.min(255, Math.round(252));
          g = Math.min(255, Math.round(238 + glint * 17));
          b = Math.min(255, Math.round(236 + glint * 19));
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = Math.max(0, Math.min(255, a));
    }
  }
  return encodePng(size, size, rgba);
}

function buildIcoFromPngs(entries) {
  // ICO header: 6 bytes
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(entries.length, 4);

  const dirSize = entries.length * 16;
  let offset = 6 + dirSize;
  const dirs = [];

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirs.push(dir);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirs, ...entries.map((e) => e.png)]);
}

async function main() {
  const pubIcons = path.join(ROOT, 'public', 'icons');
  const buildDir = path.join(ROOT, 'build');
  await fs.mkdir(pubIcons, { recursive: true });
  await fs.mkdir(buildDir, { recursive: true });

  const png512 = renderAtelierIcon(512);
  const png256 = renderAtelierIcon(256);
  const png192 = renderAtelierIcon(192);
  const png64 = renderAtelierIcon(64);
  const png32 = renderAtelierIcon(32);

  await fs.writeFile(path.join(pubIcons, 'icon-512.png'), png512);
  await fs.writeFile(path.join(pubIcons, 'icon-192.png'), png192);
  await fs.writeFile(path.join(buildDir, 'icon.png'), png512);

  const ico = buildIcoFromPngs([
    { size: 256, png: png256 },
    { size: 64, png: png64 },
    { size: 32, png: png32 }
  ]);
  await fs.writeFile(path.join(buildDir, 'icon.ico'), ico);

  const iosIconDir = path.join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset');
  try {
    await fs.access(iosIconDir);
    const png1024 = renderAtelierIcon(1024, true);
    await fs.writeFile(path.join(iosIconDir, 'AppIcon-512@2x.png'), png1024);
    console.log('[icons] Generated opaque 1024x1024 iOS AppIcon.');
  } catch {
    // ios directory not initialized yet
  }
  console.log('[icons] Generated PWA PNG icons (192, 512) and Windows ICO (256/64/32).');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
