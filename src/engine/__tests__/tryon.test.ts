import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { buildAnatomicalLoft } from '../tryon/Avatar3DBuilder';
import { removeBackgroundFromImageData } from '../tryon/GarmentCutout';
import {
  detectAntiBotBlockClient,
  extractImageFromHtmlClient,
  validatePublicHttpUrlClient
} from '../tryon/GarmentUrlClient';
import {
  createDefaultFitConfig,
  GARMENT_SLOTS,
  sortEquippedByLayer,
  type GarmentSlot,
  type OutfitState
} from '../tryon/GarmentRegistry';

const require = createRequire(import.meta.url);
const {
  validatePublicHttpUrl,
  extractImageFromHtml,
  detectAntiBotBlock
} = require('../../../electron/extractGarment.cjs');

describe('GarmentRegistry 9-slot layering', () => {
  it('supports all 9 required body slots and sorts layers bottom-to-top', () => {
    const ids = GARMENT_SLOTS.map((s) => s.id);
    expect(ids).toEqual([
      'hat',
      'glasses',
      'scarf',
      'top',
      'outerwear',
      'belt',
      'pants',
      'socks',
      'shoes'
    ]);

    const outfit: OutfitState = {};
    for (const slot of ['hat', 'outerwear', 'belt', 'top', 'pants', 'socks', 'shoes'] as GarmentSlot[]) {
      outfit[slot] = {
        item: {
          id: `test-${slot}`,
          slot,
          name: slot,
          source: 'starter',
          originalDataUrl: 'data:image/png;base64,AA==',
          cutoutDataUrl: 'data:image/png;base64,AA==',
          dominantHex: '#333333',
          alreadyTransparent: true
        },
        fit: createDefaultFitConfig(slot),
        visible: true
      };
    }

    const sorted = sortEquippedByLayer(outfit).map((e) => e.item.slot);
    expect(sorted).toEqual(['socks', 'pants', 'shoes', 'top', 'belt', 'outerwear', 'hat']);
  });
});

describe('GarmentCutout background removal', () => {
  it('removes solid white studio backdrop while preserving inner colored garment pixels', () => {
    const w = 24;
    const h = 24;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const isGarment = x >= 6 && x <= 17 && y >= 5 && y <= 18;
        if (isGarment) {
          data[i] = 160;
          data[i + 1] = 36;
          data[i + 2] = 52;
          data[i + 3] = 255;
        } else {
          data[i] = 252;
          data[i + 1] = 252;
          data[i + 2] = 252;
          data[i + 3] = 255;
        }
      }
    }

    const result = removeBackgroundFromImageData({ data, width: w, height: h }, 0.42, true);
    expect(result.alreadyTransparent).toBe(false);
    // Corner pixel should be transparent
    expect(result.imageData.data[3]).toBe(0);
    // Center pixel inside garment should remain opaque
    const centerIdx = (12 * w + 12) * 4;
    expect(result.imageData.data[centerIdx + 3]).toBeGreaterThan(220);
    expect(result.bounds.x).toBeLessThanOrEqual(6);
    expect(result.bounds.w).toBeGreaterThanOrEqual(12);
    expect(result.dominantHex).toMatch(/^#9[E-F]|^#A0/);
  });
});

describe('extractGarment URL safety and HTML parsing', () => {
  it('blocks loopback/private URLs and non-HTTP schemes', () => {
    expect(validatePublicHttpUrl('http://127.0.0.1:8080/x.png').ok).toBe(false);
    expect(validatePublicHttpUrl('http://192.168.1.5/item').ok).toBe(false);
    expect(validatePublicHttpUrl('file:///c:/secret.txt').ok).toBe(false);
    expect(validatePublicHttpUrl('https://shop.example.com/coat.html').ok).toBe(true);
  });

  it('extracts og:image and JSON-LD Product image and detects anti-bot walls', () => {
    const html = `
      <html><head>
        <meta property="og:title" content="Classic Camel Trench Coat" />
        <meta property="og:image" content="/images/trench-front.jpg" />
      </head><body></body></html>
    `;
    const parsed = extractImageFromHtml(html, 'https://brand.example.com/p/trench');
    expect(parsed.title).toBe('Classic Camel Trench Coat');
    expect(parsed.imageUrl).toBe('https://brand.example.com/images/trench-front.jpg');

    const jsonLdHtml = `
      <html><head>
        <script type="application/ld+json">
          {"@type":"Product","name":"Raw Denim Jeans","image":["https://cdn.example.com/jeans.png"]}
        </script>
      </head></html>
    `;
    const parsedLd = extractImageFromHtml(jsonLdHtml, 'https://brand.example.com/jeans');
    expect(parsedLd.title).toBe('Raw Denim Jeans');
    expect(parsedLd.imageUrl).toBe('https://cdn.example.com/jeans.png');

    expect(detectAntiBotBlock(403, '', 'https://detail.tmall.com/item.htm')).toBe(true);
    expect(
      detectAntiBotBlock(200, '<div class="baxia-dialog">请完成滑动验证</div>', 'https://item.taobao.com')
    ).toBe(true);
    expect(detectAntiBotBlock(200, html, 'https://brand.example.com/p/trench')).toBe(false);

    // Client-side native Android extractor parity checks
    expect(validatePublicHttpUrlClient('http://10.0.0.5/a.png').ok).toBe(false);
    expect(validatePublicHttpUrlClient('https://shop.example.com/dress.html').ok).toBe(true);
    expect(extractImageFromHtmlClient(html, 'https://brand.example.com/p/trench').imageUrl).toBe(
      'https://brand.example.com/images/trench-front.jpg'
    );
    expect(detectAntiBotBlockClient(403, '', 'https://passport.jd.com')).toBe(true);
  });
});

describe('Avatar3DBuilder sculpted anatomical loft', () => {
  it('generates watertight BufferGeometry with finite positions, UVs, and normals', () => {
    const geo = buildAnatomicalLoft(
      [
        { y: 0.78, rx: 0.14, rz: 0.1, hipSculpt: 0.02 },
        { y: 1.04, rx: 0.11, rz: 0.085 },
        { y: 1.28, rx: 0.16, rz: 0.105, chestContour: 0.025 },
        { y: 1.42, rx: 0.06, rz: 0.055 }
      ],
      32,
      true
    );

    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
    expect(pos.count).toBeGreaterThan(100);
    expect(norm.count).toBe(pos.count);
    expect(uv.count).toBe(pos.count);

    for (let i = 0; i < pos.count; i++) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
      expect(Number.isFinite(norm.getX(i))).toBe(true);
      expect(Number.isFinite(norm.getY(i))).toBe(true);
      expect(Number.isFinite(norm.getZ(i))).toBe(true);
    }
    geo.dispose();
  });
});
