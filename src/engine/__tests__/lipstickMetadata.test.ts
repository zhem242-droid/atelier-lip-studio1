import { describe, expect, it } from 'vitest';
import lipsticks from '../../data/lipsticks.json';
import lipstickImages from '../../data/lipstickImages.json';
import lipstickEditionImages from '../../data/lipstickEditionImages.json';
import {
  applyEditionToShade,
  findSimilarCrossBrandShades,
  getLipstickProductDetail,
  hasCuratedEditions
} from '../../data/lipstickMetadata';
import {
  CONTACT_ADMIN_QR_SRC,
  CONTACT_WECHAT_ID,
  CONTACT_WECHAT_IDS,
  getChannelPrice,
  getOfficialReferencePrice
} from '../../data/channelPricing';
import {
  getLipstickRealPhotoSlides,
  hasRealLipstickPhoto
} from '../../data/lipstickPhotoResolver';
import { FINISH_PRESETS } from '../colorScience';
import { resolveLipOpticalProfile } from '../lipOpticalProfile';
import {
  getLipTypeOpticalDefaults,
  inferLipProductType,
  LIP_PRODUCT_TYPES,
  type CosmeticProductShade,
  type LipProductType
} from '../CosmeticRegistry';

const ALL_LIPSTICKS = lipsticks as CosmeticProductShade[];

describe('lipstickMetadata & reformulation database', () => {
  it('provides valid product detail, casing shape, size, and launch year for every lipstick', () => {
    const validFinishes = new Set(Object.keys(FINISH_PRESETS));

    for (const shade of ALL_LIPSTICKS) {
      const detail = getLipstickProductDetail(shade);
      expect(detail.launchYear.trim().length).toBeGreaterThan(0);
      expect(detail.netWeight.trim().length).toBeGreaterThan(0);
      expect(detail.dimensions.trim().length).toBeGreaterThan(0);
      expect(detail.packagingDesc.trim().length).toBeGreaterThan(0);
      expect(detail.caseShape.trim().length).toBeGreaterThan(0);

      for (const ed of detail.editions) {
        expect(ed.id.trim().length).toBeGreaterThan(0);
        expect(ed.tag.trim().length).toBeGreaterThan(0);
        expect(ed.shortTag.trim().length).toBeGreaterThan(0);
        expect(ed.releaseDate.trim().length).toBeGreaterThan(0);
        expect(ed.netWeight.trim().length).toBeGreaterThan(0);
        expect(ed.changeSummary.trim().length).toBeGreaterThan(0);
        expect(ed.hex).toMatch(/^#[0-9A-F]{6}$/);
        expect(validFinishes.has(ed.finish)).toBe(true);
      }
    }
  });

  it('includes curated old/new/limited reformulation editions for iconic flagship shades', () => {
    const targets: Array<{ brandId: string; code: string }> = [
      { brandId: 'mac', code: '707' },
      { brandId: 'mac', code: '602' },
      { brandId: 'mac', code: '646' },
      { brandId: 'dior', code: '999V' },
      { brandId: 'dior', code: '720' },
      { brandId: 'dior', code: '001' },
      { brandId: 'ysl', code: '21' },
      { brandId: 'ysl', code: '416' },
      { brandId: 'ysl', code: '407' },
      { brandId: 'ysl', code: '12' },
      { brandId: 'lancome', code: '196' },
      { brandId: 'lancome', code: '274' },
      { brandId: 'armani', code: '405' },
      { brandId: 'chanel', code: '58' },
      { brandId: 'givenchy', code: 'N37' },
      { brandId: 'esteelauder', code: '420' },
      { brandId: 'guerlain', code: '214' },
      { brandId: 'romand', code: '06' },
      { brandId: 'intoyou', code: 'EM08' }
    ];

    for (const target of targets) {
      const match = ALL_LIPSTICKS.find(
        (s) => s.brandId === target.brandId && s.code === target.code
      );
      expect(match, `Missing shade ${target.brandId} #${target.code}`).toBeDefined();
      expect(hasCuratedEditions(match!)).toBe(true);

      const detail = getLipstickProductDetail(match!);
      expect(detail.hasReformulation).toBe(true);
      expect(detail.editions.length).toBeGreaterThanOrEqual(2);
      const kinds = new Set(detail.editions.map((e) => e.kind));
      expect(kinds.has('new')).toBe(true);
      expect(kinds.has('old')).toBe(true);
    }
  });

  it('applies edition overrides cleanly to produce an active shade variant', () => {
    const macChili = ALL_LIPSTICKS.find((s) => s.brandId === 'mac' && s.code === '602')!;
    const detail = getLipstickProductDetail(macChili);
    const oldEdition = detail.editions.find((e) => e.kind === 'old')!;
    const applied = applyEditionToShade(macChili, oldEdition);

    expect(applied.hex).toBe(oldEdition.hex);
    expect(applied.finish).toBe(oldEdition.finish);
    expect(applied.editionId).toBe(oldEdition.id);
    expect(applied.editionTag).toBe(oldEdition.shortTag);
  });

  it('resolves clean official/editorial photos with zero unofficial store ad domains', () => {
    const blockedHostRe =
      /(alicdn\.com|360buyimg\.com|suning\.cn|susercontent\.com|ebayimg\.com|walmartimages\.com|media-amazon\.com|lipstick\.vn|naheed\.pk|tamurad\.com|shoplineapp\.com|hstatic\.net|dktcdn\.net)/i;

    const checkRecordUrls = (rec: { p?: string[]; t?: string[]; s?: string[]; st?: string[] }) => {
      for (const arr of [rec.p, rec.t, rec.s, rec.st]) {
        for (const u of arr || []) {
          expect(u).toMatch(/^https:\/\//i);
          const host = new URL(u).hostname;
          expect(blockedHostRe.test(host), `Blocked ad domain found: ${u}`).toBe(false);
        }
      }
    };

    for (const rec of Object.values(lipstickImages as Record<string, { p?: string[]; t?: string[]; s?: string[]; st?: string[] }>)) {
      checkRecordUrls(rec);
    }
    for (const rec of Object.values(lipstickEditionImages as Record<string, { p?: string[]; t?: string[] }>)) {
      checkRecordUrls(rec);
    }

    let covered = 0;
    for (const shade of ALL_LIPSTICKS) {
      if (hasRealLipstickPhoto(shade.id)) {
        covered++;
        const slides = getLipstickRealPhotoSlides(shade.id);
        expect(slides.length).toBeGreaterThan(0);
      }
    }
    expect(covered).toBeGreaterThan(2500);
  });

  it('serves distinct real photos for new, old, and limited editions of flagship reformulated shades', () => {
    const flagshipChecks: Array<{ brandId: string; code: string }> = [
      { brandId: 'mac', code: '602' },
      { brandId: 'dior', code: '999V' },
      { brandId: 'lancome', code: '196' },
      { brandId: 'esteelauder', code: '420' },
      { brandId: 'ysl', code: '21' },
      { brandId: 'ysl', code: '416' },
      { brandId: 'chanel', code: '58' },
      { brandId: 'armani', code: '405' },
      { brandId: 'romand', code: '06' }
    ];

    for (const target of flagshipChecks) {
      const shade = ALL_LIPSTICKS.find(
        (s) => s.brandId === target.brandId && s.code === target.code
      )!;
      const detail = getLipstickProductDetail(shade);
      expect(detail.editions.length).toBeGreaterThanOrEqual(2);

      const primaryUrls = new Set<string>();
      for (const ed of detail.editions) {
        const slides = getLipstickRealPhotoSlides(shade.id, ed.id, ed.shortTag);
        if (slides.length > 0) {
          const primary = slides[0].candidates[0];
          expect(
            primaryUrls.has(primary),
            `Duplicate photo across editions for ${target.brandId} #${target.code} (${ed.id}): ${primary}`
          ).toBe(false);
          primaryUrls.add(primary);
        }
      }
      // At least 2 distinct edition photos per flagship shade
      expect(primaryUrls.size).toBeGreaterThanOrEqual(2);
    }
  });

  it('uses verified official launch dates for key shades and recommends diverse cross-brand similar shades', () => {
    const ysl314 = ALL_LIPSTICKS.find((s) => s.brandId === 'ysl' && s.code === '314')!;
    const mac707 = ALL_LIPSTICKS.find((s) => s.brandId === 'mac' && s.code === '707')!;
    const dior999 = ALL_LIPSTICKS.find((s) => s.brandId === 'dior' && s.code === '999V')!;

    expect(getLipstickProductDetail(ysl314).originalLaunchDate).toContain('2022年3月');
    expect(getLipstickProductDetail(mac707).originalLaunchDate).toContain('1999年');
    expect(getLipstickProductDetail(dior999).originalLaunchDate).toContain('1953年');

    const similarAll = findSimilarCrossBrandShades(ysl314, ysl314.hex, ysl314.finish, ALL_LIPSTICKS);
    expect(similarAll.length).toBeGreaterThan(6);
    const brands = new Set(similarAll.map((x) => x.shade.brandId));
    expect(brands.has(ysl314.brandId)).toBe(false);
    expect(brands.size).toBe(similarAll.length);
    for (const item of similarAll) {
      expect(item.similarityPct).toBeGreaterThanOrEqual(70);
      expect(item.similarityPct).toBeLessThanOrEqual(99);
    }

    const similarLimited = findSimilarCrossBrandShades(ysl314, ysl314.hex, ysl314.finish, ALL_LIPSTICKS, 6);
    expect(similarLimited).toHaveLength(6);
  });

  it('provides official reference prices, leaves channel prices unset by default, and exposes contact WeChat ID', () => {
    const dior999 = ALL_LIPSTICKS.find((s) => s.brandId === 'dior' && s.code === '999V')!;
    const refPrice = getOfficialReferencePrice(dior999);
    expect(refPrice.priceCny).toBeGreaterThan(300);
    expect(refPrice.priceText).toMatch(/^¥\d+$/);
    // Channel price must remain null until user populates src/data/channelPrices.json
    expect(getChannelPrice(dior999)).toBeNull();
    expect(CONTACT_WECHAT_ID).toBe('pipizhe66');
    expect(CONTACT_WECHAT_IDS.map((x) => x.id)).toEqual(['pipizhe66', '_wyc23333']);
    expect(CONTACT_ADMIN_QR_SRC).toBe('./wechat-admin-qr.png');
  });

  it('covers all 7 official lip product subtypes including Tom Ford 01 Ravageur and applies distinct optical defaults', () => {
    const counts: Record<LipProductType, number> = {
      lipstick: 0,
      liquid: 0,
      mud: 0,
      tint: 0,
      gloss: 0,
      oil: 0,
      balm: 0
    };
    for (const shade of ALL_LIPSTICKS) {
      counts[inferLipProductType(shade)]++;
    }
    for (const meta of LIP_PRODUCT_TYPES) {
      expect(counts[meta.id], `Expected shades for subtype ${meta.id}`).toBeGreaterThanOrEqual(10);
    }

    // Verify Tom Ford #01 Ravageur (2.7ml Lip Lacquer Liquid Patent)
    const tf01 = ALL_LIPSTICKS.find(
      (s) => s.brandId === 'tomford' && s.code === '01' && s.name.includes('Ravageur')
    );
    expect(tf01).toBeDefined();
    expect(inferLipProductType(tf01!)).toBe('liquid');
    const tfDetail = getLipstickProductDetail(tf01!);
    expect(tfDetail.netWeight).toContain('2.7ml');
    expect(tfDetail.originalLaunchDate).toContain('2018年');
    expect(getOfficialReferencePrice(tf01!).priceCny).toBe(430);

    // Verify Clarins Lip Comfort Oil & Prada Balm
    const clarinsOil = ALL_LIPSTICKS.find((s) => s.brandId === 'clarins' && s.code === '03');
    expect(clarinsOil).toBeDefined();
    expect(inferLipProductType(clarinsOil!)).toBe('oil');

    const pradaBalm = ALL_LIPSTICKS.find((s) => s.brandId === 'prada' && s.code === 'U000');
    expect(pradaBalm).toBeDefined();
    expect(inferLipProductType(pradaBalm!)).toBe('balm');

    // Verify distinct optical try-on calibration across lip subtypes
    const oilOpt = getLipTypeOpticalDefaults('oil', 'gloss', 0.35);
    const mudOpt = getLipTypeOpticalDefaults('mud', 'velvet', 0.8);
    const liquidOpt = getLipTypeOpticalDefaults('liquid', 'matte', 0.85);
    const balmOpt = getLipTypeOpticalDefaults('balm', 'sheer', 0.72);

    expect(oilOpt.glossOverride).toBeGreaterThanOrEqual(0.9);
    expect(oilOpt.intensity).toBeLessThan(liquidOpt.intensity);
    expect(mudOpt.applicationStyle).toBe('blurred');
    expect(mudOpt.glossOverride).toBeLessThan(0.1);
    expect(balmOpt.intensity).toBeLessThan(0.5);
  });

  it('matches all 6 finish slider presets (non-zero crease retention) and resolves optional SKU optical fields', () => {
    // Verify exact 6 finish presets requested
    expect(FINISH_PRESETS.matte).toMatchObject({
      defaultIntensity: 0.82,
      glossStrength: 0.0,
      creaseRetention: 0.4,
      defaultFeathering: 0.15,
      defaultAmbientMatch: 0.8
    });
    expect(FINISH_PRESETS.velvet).toMatchObject({
      defaultIntensity: 0.75,
      glossStrength: 0.05,
      creaseRetention: 0.35,
      defaultFeathering: 0.28,
      defaultAmbientMatch: 0.78
    });
    expect(FINISH_PRESETS.satin).toMatchObject({
      defaultIntensity: 0.72,
      glossStrength: 0.3,
      creaseRetention: 0.5,
      defaultFeathering: 0.18,
      defaultAmbientMatch: 0.82
    });
    expect(FINISH_PRESETS.gloss).toMatchObject({
      defaultIntensity: 0.58,
      glossStrength: 0.85,
      creaseRetention: 0.65,
      defaultFeathering: 0.25,
      defaultAmbientMatch: 0.85
    });
    expect(FINISH_PRESETS.sheer).toMatchObject({
      defaultIntensity: 0.35,
      glossStrength: 0.6,
      creaseRetention: 0.75,
      defaultFeathering: 0.3,
      defaultAmbientMatch: 0.9
    });
    expect(FINISH_PRESETS.shimmer).toMatchObject({
      defaultIntensity: 0.65,
      glossStrength: 0.55,
      creaseRetention: 0.5,
      defaultFeathering: 0.2,
      defaultAmbientMatch: 0.8
    });

    const matteMud = resolveLipOpticalProfile({ hex: '#A84A52', finish: 'velvet', lipType: 'mud' });
    const waterTint = resolveLipOpticalProfile({ hex: '#C63D55', finish: 'sheer', lipType: 'tint' });
    const mirrorOil = resolveLipOpticalProfile({ hex: '#C43242', finish: 'gloss', lipType: 'oil' });
    const dareYou = resolveLipOpticalProfile({ hex: '#8B1B2E', finish: 'shimmer', lipType: 'lipstick' });
    const nudeMatte = resolveLipOpticalProfile({ hex: '#D8A296', finish: 'matte', lipType: 'lipstick' });

    expect(mirrorOil.specularRoughness).toBeLessThan(0.15);
    expect(matteMud.specularRoughness).toBeGreaterThan(0.8);
    expect(waterTint.stainWeight).toBeGreaterThan(0.3);
    expect(nudeMatte.darkLipBoost).toBeGreaterThanOrEqual(0.05);
    expect(nudeMatte.darkLipBoost).toBeLessThanOrEqual(0.15);
    expect(dareYou.targetLabD65[0]).toBeLessThan(40); // Deep garnet stays genuinely dark in CIELAB

    // Verify optional SKU optical overrides work while remaining backward-compatible with Hex-only SKUs
    const customSku = resolveLipOpticalProfile({
      hex: '#8B1B2E',
      finish: 'velvet',
      skuOverrides: {
        lab_d65: [34.5, 48.0, 12.0],
        opacity_base: 0.88,
        specular_intensity: 0.16,
        specular_roughness: 0.68,
        stain_weight: 0.22
      }
    });
    expect(customSku.targetLabD65).toEqual([34.5, 48.0, 12.0]);
    expect(customSku.opacityBase).toBe(0.88);
    expect(customSku.specularIntensity).toBe(0.16);
    expect(customSku.specularRoughness).toBe(0.68);
    expect(customSku.stainWeight).toBe(0.22);

    const sliderDry = resolveLipOpticalProfile({ hex: '#A84A52', finish: 'matte', glossOverride: 0.0 });
    const sliderGlass = resolveLipOpticalProfile({ hex: '#A84A52', finish: 'matte', glossOverride: 1.0 });
    expect(sliderDry.specularRoughness).toBeGreaterThan(0.8);
    expect(sliderGlass.specularRoughness).toBeLessThan(0.15);
  });
});
