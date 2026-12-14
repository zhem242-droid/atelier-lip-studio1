import { describe, expect, it } from 'vitest';
import lipsticks from '../../data/lipsticks.json';
import blushes from '../../data/blushes.json';
import eyeshadows from '../../data/eyeshadows.json';
import brows from '../../data/brows.json';
import foundations from '../../data/foundations.json';
import {
  classifySkinUndertone,
  FINISH_PRESETS,
  labToRgb,
  rgbToLab
} from '../colorScience';
import { CATEGORY_FAMILY_META, type CosmeticProductShade } from '../CosmeticRegistry';
import { catmullRomClosedSpline } from '../LipMaskGenerator';

describe('colorScience', () => {
  it('converts RGB -> CIELAB -> RGB within 2 channel units', () => {
    const samples = [
      { r: 169, g: 17, b: 36 },
      { r: 185, g: 52, b: 31 },
      { r: 196, g: 119, b: 107 },
      { r: 242, g: 214, b: 196 },
      { r: 140, g: 92, b: 70 }
    ];

    for (const s of samples) {
      const lab = rgbToLab(s.r, s.g, s.b);
      const back = labToRgb(lab.L, lab.a, lab.b);
      expect(Math.abs(back.r - s.r)).toBeLessThanOrEqual(2);
      expect(Math.abs(back.g - s.g)).toBeLessThanOrEqual(2);
      expect(Math.abs(back.b - s.b)).toBeLessThanOrEqual(2);
    }
  });

  it('classifies warm and cool skin undertones sensibly', () => {
    const warmSkin = classifySkinUndertone({ r: 224, g: 182, b: 140 });
    expect(warmSkin.undertone).toBe('warm');

    const coolSkin = classifySkinUndertone({ r: 235, g: 205, b: 202 });
    expect(coolSkin.undertone).toBe('cool');
  });
});

describe('LipMaskGenerator spline geometry', () => {
  it('generates smooth closed Catmull-Rom subdivisions without NaN', () => {
    const square = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 150 },
      { x: 100, y: 150 }
    ];
    const smooth = catmullRomClosedSpline(square, 8);
    expect(smooth).toHaveLength(32);
    for (const pt of smooth) {
      expect(Number.isFinite(pt.x)).toBe(true);
      expect(Number.isFinite(pt.y)).toBe(true);
    }
  });
});

describe('Full 5-category global cosmetics catalogs integrity', () => {
  it('validates lipsticks, blushes, eyeshadows, brows, and foundations', () => {
    const datasets: Array<{
      category: keyof typeof CATEGORY_FAMILY_META;
      items: CosmeticProductShade[];
      minCount: number;
      minBrands: number;
    }> = [
      { category: 'lipstick', items: lipsticks as CosmeticProductShade[], minCount: 3800, minBrands: 65 },
      { category: 'blush', items: blushes as CosmeticProductShade[], minCount: 500, minBrands: 35 },
      { category: 'eyeshadow', items: eyeshadows as CosmeticProductShade[], minCount: 1000, minBrands: 35 },
      { category: 'brow', items: brows as CosmeticProductShade[], minCount: 150, minBrands: 10 },
      { category: 'foundation', items: foundations as CosmeticProductShade[], minCount: 3000, minBrands: 50 }
    ];

    const validFinishes = new Set(Object.keys(FINISH_PRESETS));
    const globalIds = new Set<string>();

    for (const ds of datasets) {
      expect(ds.items.length).toBeGreaterThanOrEqual(ds.minCount);
      const brands = new Map<string, number>();
      const validFamilies = new Set(Object.keys(CATEGORY_FAMILY_META[ds.category]));

      for (const item of ds.items) {
        expect(globalIds.has(item.id)).toBe(false);
        globalIds.add(item.id);
        brands.set(item.brandId, (brands.get(item.brandId) || 0) + 1);
        expect(item.hex).toMatch(/^#[0-9A-F]{6}$/);
        expect(validFinishes.has(item.finish)).toBe(true);
        expect(validFamilies.has(item.colorFamily)).toBe(true);
        expect(item.recommendedUndertones.length).toBeGreaterThan(0);
      }
      expect(brands.size).toBeGreaterThanOrEqual(ds.minBrands);
    }

    // Verify expanded flagship lipstick coverage (including Lancôme >= 70 shades)
    const lipBrands = new Map<string, number>();
    for (const item of lipsticks) {
      lipBrands.set(item.brandId, (lipBrands.get(item.brandId) || 0) + 1);
    }
    expect(lipBrands.get('lancome') || 0).toBeGreaterThanOrEqual(70);
    expect(lipBrands.get('mac') || 0).toBeGreaterThanOrEqual(400);
    expect(lipBrands.get('armani') || 0).toBeGreaterThanOrEqual(70);
    expect(lipBrands.get('bobbibrown') || 0).toBeGreaterThanOrEqual(300);
    expect(lipBrands.get('esteelauder') || 0).toBeGreaterThanOrEqual(200);
  });
});
