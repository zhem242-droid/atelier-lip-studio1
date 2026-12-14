import type { GarmentItem, GarmentSlot } from './GarmentRegistry';

interface StarterSpec {
  id: string;
  slot: GarmentSlot;
  name: string;
  brand: string;
  dominantHex: string;
  fabricNote: string;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

function addFabricTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha = 0.045,
  step = 3
) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let y = 0; y < h; y += step) {
    ctx.fillStyle = y % (step * 2) === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += step * 2) {
    ctx.fillStyle = `rgba(0,0,0,${alpha * 0.5})`;
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.restore();
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const STARTER_SPECS: StarterSpec[] = [
  // ==================== HAT ====================
  {
    id: 'starter-hat-cap-black',
    slot: 'hat',
    name: '经典黑街头棒球帽',
    brand: 'Atelier Studio',
    dominantHex: '#242529',
    fabricNote: '斜纹全棉 · 硬挺帽檐',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.85);
      grad.addColorStop(0, '#3D4047');
      grad.addColorStop(0.55, '#242529');
      grad.addColorStop(1, '#16171A');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.66);
      ctx.bezierCurveTo(w * 0.17, h * 0.15, w * 0.83, h * 0.15, w * 0.84, h * 0.66);
      ctx.closePath();
      ctx.fill();

      // Crown seam lines + top button
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.24);
      ctx.quadraticCurveTo(w * 0.36, h * 0.45, w * 0.34, h * 0.66);
      ctx.moveTo(w * 0.5, h * 0.24);
      ctx.quadraticCurveTo(w * 0.64, h * 0.45, w * 0.66, h * 0.66);
      ctx.stroke();

      ctx.fillStyle = '#3B3D44';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.24, w * 0.04, h * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curved visor brim
      const brim = ctx.createLinearGradient(0, h * 0.6, 0, h * 0.9);
      brim.addColorStop(0, '#121316');
      brim.addColorStop(0.55, '#2E3036');
      brim.addColorStop(1, '#101113');
      ctx.fillStyle = brim;
      ctx.beginPath();
      ctx.moveTo(w * 0.13, h * 0.66);
      ctx.quadraticCurveTo(w * 0.5, h * 0.53, w * 0.87, h * 0.66);
      ctx.quadraticCurveTo(w * 0.92, h * 0.88, w * 0.5, h * 0.84);
      ctx.quadraticCurveTo(w * 0.08, h * 0.88, w * 0.13, h * 0.66);
      ctx.closePath();
      ctx.fill();

      // Metallic minimal emblem
      ctx.strokeStyle = '#C9A86A';
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.455, h * 0.43, w * 0.09, h * 0.09);
      addFabricTexture(ctx, w, h, 0.035);
    }
  },
  {
    id: 'starter-hat-beret-camel',
    slot: 'hat',
    name: '驼色法式羊毛贝雷帽',
    brand: 'Parisian Atelier',
    dominantHex: '#C29366',
    fabricNote: '100% 澳大利亚羊毛',
    draw: (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w * 0.42, h * 0.4, w * 0.06, w * 0.5, h * 0.5, w * 0.42);
      grad.addColorStop(0, '#DAB084');
      grad.addColorStop(0.6, '#C29366');
      grad.addColorStop(1, '#8D613A');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * 0.14, h * 0.68);
      ctx.bezierCurveTo(w * 0.04, h * 0.34, w * 0.32, h * 0.18, w * 0.58, h * 0.22);
      ctx.bezierCurveTo(w * 0.88, h * 0.26, w * 0.94, h * 0.52, w * 0.82, h * 0.72);
      ctx.quadraticCurveTo(w * 0.5, h * 0.78, w * 0.14, h * 0.68);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#6A4426';
      ctx.beginPath();
      ctx.ellipse(w * 0.54, h * 0.22, w * 0.025, h * 0.045, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(70,42,20,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.68);
      ctx.quadraticCurveTo(w * 0.5, h * 0.75, w * 0.8, h * 0.71);
      ctx.stroke();
      addFabricTexture(ctx, w, h, 0.05);
    }
  },
  {
    id: 'starter-hat-bucket-oat',
    slot: 'hat',
    name: '燕麦亚麻渔夫帽',
    brand: 'Nordic Loom',
    dominantHex: '#DFD3C3',
    fabricNote: '棉麻混纺 · 遮阳宽檐',
    draw: (ctx, w, h) => {
      const crown = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.65);
      crown.addColorStop(0, '#EDE4D7');
      crown.addColorStop(1, '#D2C2AE');
      ctx.fillStyle = crown;
      ctx.beginPath();
      ctx.moveTo(w * 0.28, h * 0.24);
      ctx.quadraticCurveTo(w * 0.5, h * 0.19, w * 0.72, h * 0.24);
      ctx.lineTo(w * 0.77, h * 0.58);
      ctx.lineTo(w * 0.23, h * 0.58);
      ctx.closePath();
      ctx.fill();

      const brim = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.86);
      brim.addColorStop(0, '#DFD3C3');
      brim.addColorStop(1, '#B8A590');
      ctx.fillStyle = brim;
      ctx.beginPath();
      ctx.moveTo(w * 0.23, h * 0.56);
      ctx.lineTo(w * 0.77, h * 0.56);
      ctx.lineTo(w * 0.94, h * 0.8);
      ctx.quadraticCurveTo(w * 0.5, h * 0.88, w * 0.06, h * 0.8);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(130,112,92,0.38)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const yOff = i * 9;
        ctx.beginPath();
        ctx.moveTo(w * (0.2 - i * 0.03), h * 0.61 + yOff);
        ctx.quadraticCurveTo(w * 0.5, h * 0.67 + yOff, w * (0.8 + i * 0.03), h * 0.61 + yOff);
        ctx.stroke();
      }
      addFabricTexture(ctx, w, h, 0.04);
    }
  },

  // ==================== GLASSES ====================
  {
    id: 'starter-glasses-aviator-dark',
    slot: 'glasses',
    name: '经典黑金飞行员墨镜',
    brand: 'Lumière Optique',
    dominantHex: '#2C2A29',
    fabricNote: '钛金镜腿 · 偏光墨片',
    draw: (ctx, w, h) => {
      // Gold bridge & top bar
      ctx.strokeStyle = '#C9A25B';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.14, h * 0.34);
      ctx.lineTo(w * 0.86, h * 0.34);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w * 0.44, h * 0.46);
      ctx.quadraticCurveTo(w * 0.5, h * 0.4, w * 0.56, h * 0.46);
      ctx.stroke();

      // Left & right tinted lenses
      const drawLens = (cx: number, flip: number) => {
        const lGrad = ctx.createLinearGradient(cx - w * 0.15, h * 0.32, cx + w * 0.15, h * 0.72);
        lGrad.addColorStop(0, 'rgba(30, 32, 38, 0.88)');
        lGrad.addColorStop(0.55, 'rgba(42, 39, 36, 0.76)');
        lGrad.addColorStop(1, 'rgba(72, 62, 54, 0.64)');
        ctx.fillStyle = lGrad;
        ctx.strokeStyle = '#C9A25B';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.16, h * 0.35);
        ctx.lineTo(cx + w * 0.16, h * 0.35);
        ctx.quadraticCurveTo(cx + w * 0.18, h * 0.69, cx + flip * w * 0.02, h * 0.72);
        ctx.quadraticCurveTo(cx - w * 0.17, h * 0.7, cx - w * 0.16, h * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Diagonal lens reflection highlight
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.1, h * 0.39);
        ctx.lineTo(cx - w * 0.02, h * 0.39);
        ctx.lineTo(cx - w * 0.12, h * 0.64);
        ctx.lineTo(cx - w * 0.15, h * 0.58);
        ctx.closePath();
        ctx.fill();
      };
      drawLens(w * 0.28, -1);
      drawLens(w * 0.72, 1);

      // Subtle temples
      ctx.strokeStyle = '#C9A25B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.05, h * 0.37);
      ctx.lineTo(w * 0.12, h * 0.37);
      ctx.moveTo(w * 0.88, h * 0.37);
      ctx.lineTo(w * 0.95, h * 0.37);
      ctx.stroke();
    }
  },
  {
    id: 'starter-glasses-tortoise-clear',
    slot: 'glasses',
    name: '玳瑁金丝文艺圆框镜',
    brand: 'Kyoto Craft',
    dominantHex: '#6F4428',
    fabricNote: '板材玳瑁 · 防蓝光镜片',
    draw: (ctx, w, h) => {
      ctx.strokeStyle = '#6A4024';
      ctx.lineWidth = 10;
      const drawCircleLens = (cx: number) => {
        ctx.fillStyle = 'rgba(228, 240, 250, 0.24)';
        ctx.beginPath();
        ctx.ellipse(cx, h * 0.5, w * 0.15, h * 0.21, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#D5B073';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.strokeStyle = '#6A4024';
        ctx.lineWidth = 10;
      };
      drawCircleLens(w * 0.29);
      drawCircleLens(w * 0.71);

      ctx.strokeStyle = '#D5B073';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.44, h * 0.47);
      ctx.quadraticCurveTo(w * 0.5, h * 0.42, w * 0.56, h * 0.47);
      ctx.moveTo(w * 0.06, h * 0.45);
      ctx.lineTo(w * 0.14, h * 0.45);
      ctx.moveTo(w * 0.86, h * 0.45);
      ctx.lineTo(w * 0.94, h * 0.45);
      ctx.stroke();
    }
  },

  // ==================== SCARF ====================
  {
    id: 'starter-scarf-camel-plaid',
    slot: 'scarf',
    name: '焦糖经典格纹羊绒围巾',
    brand: 'Highland Heritage',
    dominantHex: '#C59A6B',
    fabricNote: '苏格兰羊绒 · 流苏尾摆',
    draw: (ctx, w, h) => {
      // Draped vertical tail
      const tailGrad = ctx.createLinearGradient(w * 0.52, h * 0.2, w * 0.78, h * 0.92);
      tailGrad.addColorStop(0, '#D2A97B');
      tailGrad.addColorStop(1, '#A97E52');
      ctx.fillStyle = tailGrad;
      roundedRect(ctx, w * 0.5, h * 0.26, w * 0.26, h * 0.64, 14);
      ctx.fill();

      // Wrapped neck collar
      const neckGrad = ctx.createLinearGradient(w * 0.18, h * 0.1, w * 0.82, h * 0.45);
      neckGrad.addColorStop(0, '#BA8E5F');
      neckGrad.addColorStop(0.5, '#D7B084');
      neckGrad.addColorStop(1, '#AC7F52');
      ctx.fillStyle = neckGrad;
      roundedRect(ctx, w * 0.16, h * 0.12, w * 0.68, h * 0.34, 44);
      ctx.fill();

      // Plaid stripes clipped to neck + tail
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(28,24,23,0.42)';
      ctx.fillRect(0, h * 0.25, w, 10);
      ctx.fillRect(w * 0.6, 0, 10, h);
      ctx.fillStyle = 'rgba(158,42,59,0.45)';
      ctx.fillRect(w * 0.32, 0, 7, h);
      ctx.fillRect(0, h * 0.58, w, 6);
      ctx.fillStyle = 'rgba(255,248,240,0.45)';
      ctx.fillRect(w * 0.46, 0, 6, h);
      ctx.restore();

      // Fringe tassels
      ctx.strokeStyle = '#B88D60';
      ctx.lineWidth = 3;
      for (let x = w * 0.52; x <= w * 0.74; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.89);
        ctx.lineTo(x + (Math.random() - 0.5) * 3, h * 0.96);
        ctx.stroke();
      }
      addFabricTexture(ctx, w, h, 0.045);
    }
  },
  {
    id: 'starter-scarf-burgundy-knit',
    slot: 'scarf',
    name: '勃艮第红罗纹针织围脖',
    brand: 'Atelier Knit',
    dominantHex: '#7D2230',
    fabricNote: '软糯马海毛针织',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(w * 0.15, h * 0.1, w * 0.85, h * 0.7);
      grad.addColorStop(0, '#962E3E');
      grad.addColorStop(0.55, '#7A202E');
      grad.addColorStop(1, '#581420');
      ctx.fillStyle = grad;
      roundedRect(ctx, w * 0.26, h * 0.34, w * 0.26, h * 0.55, 16);
      ctx.fill();
      roundedRect(ctx, w * 0.14, h * 0.12, w * 0.72, h * 0.36, 46);
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.strokeStyle = 'rgba(255,220,225,0.16)';
      ctx.lineWidth = 3;
      for (let x = w * 0.14; x < w * 0.86; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.restore();
      addFabricTexture(ctx, w, h, 0.04);
    }
  },

  // ==================== TOP ====================
  {
    id: 'starter-top-ivory-knit',
    slot: 'top',
    name: '象牙白法式方领针织衫',
    brand: 'Maison Blanche',
    dominantHex: '#EFECE6',
    fabricNote: '精梳冰丝棉 · 修身垂感',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(w * 0.2, 0, w * 0.8, h);
      grad.addColorStop(0, '#F8F5EF');
      grad.addColorStop(0.55, '#EBE6DC');
      grad.addColorStop(1, '#D6CFC2');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * 0.36, h * 0.08);
      ctx.quadraticCurveTo(w * 0.24, h * 0.1, w * 0.17, h * 0.18);
      ctx.bezierCurveTo(w * 0.09, h * 0.32, w * 0.05, h * 0.48, w * 0.05, h * 0.62);
      ctx.lineTo(w * 0.16, h * 0.63);
      ctx.quadraticCurveTo(w * 0.21, h * 0.45, w * 0.25, h * 0.32);
      ctx.bezierCurveTo(w * 0.26, h * 0.56, w * 0.29, h * 0.72, w * 0.27, h * 0.92);
      ctx.quadraticCurveTo(w * 0.5, h * 0.96, w * 0.73, h * 0.92);
      ctx.bezierCurveTo(w * 0.71, h * 0.72, w * 0.74, h * 0.56, w * 0.75, h * 0.32);
      ctx.quadraticCurveTo(w * 0.79, h * 0.45, w * 0.84, h * 0.63);
      ctx.lineTo(w * 0.95, h * 0.62);
      ctx.bezierCurveTo(w * 0.95, h * 0.48, w * 0.91, h * 0.32, w * 0.83, h * 0.18);
      ctx.quadraticCurveTo(w * 0.76, h * 0.1, w * 0.64, h * 0.08);
      ctx.quadraticCurveTo(w * 0.62, h * 0.21, w * 0.5, h * 0.21);
      ctx.quadraticCurveTo(w * 0.38, h * 0.21, w * 0.36, h * 0.08);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      // 3D cylindrical volume + drape fold shadows
      const cyl = ctx.createLinearGradient(0, 0, w, 0);
      cyl.addColorStop(0, 'rgba(60,52,44,0.22)');
      cyl.addColorStop(0.28, 'rgba(255,255,255,0.08)');
      cyl.addColorStop(0.5, 'rgba(255,255,255,0.14)');
      cyl.addColorStop(0.72, 'rgba(255,255,255,0.04)');
      cyl.addColorStop(1, 'rgba(60,52,44,0.24)');
      ctx.fillStyle = cyl;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(130,120,108,0.12)';
      ctx.lineWidth = 2;
      for (let x = w * 0.1; x < w * 0.9; x += 9) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(110,100,90,0.34)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.36, h * 0.08);
      ctx.quadraticCurveTo(w * 0.38, h * 0.21, w * 0.5, h * 0.21);
      ctx.quadraticCurveTo(w * 0.62, h * 0.21, w * 0.64, h * 0.08);
      ctx.stroke();
      ctx.restore();
      addFabricTexture(ctx, w, h, 0.03);
    }
  },
  {
    id: 'starter-top-navy-stripe',
    slot: 'top',
    name: '海军蓝法式条纹长袖T恤',
    brand: 'Saint-Malo',
    dominantHex: '#283A54',
    fabricNote: '重磅纯棉 · 经典海魂纹',
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#F3F1EC';
      ctx.beginPath();
      ctx.moveTo(w * 0.37, h * 0.07);
      ctx.quadraticCurveTo(w * 0.25, h * 0.09, w * 0.17, h * 0.17);
      ctx.bezierCurveTo(w * 0.09, h * 0.31, w * 0.04, h * 0.49, w * 0.04, h * 0.64);
      ctx.lineTo(w * 0.15, h * 0.66);
      ctx.quadraticCurveTo(w * 0.2, h * 0.46, w * 0.25, h * 0.31);
      ctx.bezierCurveTo(w * 0.26, h * 0.56, w * 0.28, h * 0.72, w * 0.26, h * 0.93);
      ctx.quadraticCurveTo(w * 0.5, h * 0.96, w * 0.74, h * 0.93);
      ctx.bezierCurveTo(w * 0.72, h * 0.72, w * 0.74, h * 0.56, w * 0.75, h * 0.31);
      ctx.quadraticCurveTo(w * 0.8, h * 0.46, w * 0.85, h * 0.66);
      ctx.lineTo(w * 0.96, h * 0.64);
      ctx.bezierCurveTo(w * 0.96, h * 0.49, w * 0.91, h * 0.31, w * 0.83, h * 0.17);
      ctx.quadraticCurveTo(w * 0.75, h * 0.09, w * 0.63, h * 0.07);
      ctx.quadraticCurveTo(w * 0.5, h * 0.19, w * 0.37, h * 0.07);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = '#1E2F4A';
      for (let y = h * 0.17; y < h * 0.95; y += 22) {
        ctx.fillRect(0, y, w, 8);
      }
      // Curved neckline rib trim
      ctx.strokeStyle = '#1E2F4A';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(w * 0.37, h * 0.07);
      ctx.quadraticCurveTo(w * 0.5, h * 0.19, w * 0.63, h * 0.07);
      ctx.stroke();

      const shade = ctx.createLinearGradient(0, 0, w, 0);
      shade.addColorStop(0, 'rgba(0,0,0,0.22)');
      shade.addColorStop(0.5, 'rgba(255,255,255,0.08)');
      shade.addColorStop(1, 'rgba(0,0,0,0.24)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      addFabricTexture(ctx, w, h, 0.03);
    }
  },
  {
    id: 'starter-top-charcoal-tee',
    slot: 'top',
    name: '炭黑高支莫代尔打底衫',
    brand: 'Minimal Lab',
    dominantHex: '#2B2B2E',
    fabricNote: '260g 高弹力莫代尔',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(w * 0.2, 0, w * 0.8, h);
      grad.addColorStop(0, '#3D3E42');
      grad.addColorStop(0.5, '#27282C');
      grad.addColorStop(1, '#1A1B1E');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * 0.37, h * 0.08);
      ctx.lineTo(w * 0.19, h * 0.13);
      ctx.lineTo(w * 0.12, h * 0.42);
      ctx.lineTo(w * 0.23, h * 0.45);
      ctx.lineTo(w * 0.26, h * 0.3);
      ctx.lineTo(w * 0.28, h * 0.92);
      ctx.lineTo(w * 0.72, h * 0.92);
      ctx.lineTo(w * 0.74, h * 0.3);
      ctx.lineTo(w * 0.77, h * 0.45);
      ctx.lineTo(w * 0.88, h * 0.42);
      ctx.lineTo(w * 0.81, h * 0.13);
      ctx.lineTo(w * 0.63, h * 0.08);
      ctx.quadraticCurveTo(w * 0.5, h * 0.2, w * 0.37, h * 0.08);
      ctx.closePath();
      ctx.fill();
      addFabricTexture(ctx, w, h, 0.03);
    }
  },

  // ==================== OUTERWEAR ====================
  {
    id: 'starter-outer-khaki-trench',
    slot: 'outerwear',
    name: '英伦卡其双排扣长风衣',
    brand: 'London Trench',
    dominantHex: '#C5A880',
    fabricNote: '防泼水华达呢 · 大翻领',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(w * 0.15, 0, w * 0.85, h);
      grad.addColorStop(0, '#D7BE98');
      grad.addColorStop(0.5, '#C09F75');
      grad.addColorStop(1, '#9E7D54');
      ctx.fillStyle = grad;

      // Left coat panel + curved shoulder sleeve
      ctx.beginPath();
      ctx.moveTo(w * 0.39, h * 0.06);
      ctx.quadraticCurveTo(w * 0.25, h * 0.08, w * 0.16, h * 0.16);
      ctx.bezierCurveTo(w * 0.08, h * 0.3, w * 0.03, h * 0.48, w * 0.03, h * 0.64);
      ctx.lineTo(w * 0.15, h * 0.65);
      ctx.quadraticCurveTo(w * 0.2, h * 0.45, w * 0.24, h * 0.31);
      ctx.bezierCurveTo(w * 0.25, h * 0.52, w * 0.23, h * 0.72, w * 0.2, h * 0.95);
      ctx.quadraticCurveTo(w * 0.33, h * 0.97, w * 0.46, h * 0.95);
      ctx.lineTo(w * 0.46, h * 0.27);
      ctx.closePath();
      ctx.fill();

      // Right coat panel + curved shoulder sleeve
      ctx.beginPath();
      ctx.moveTo(w * 0.61, h * 0.06);
      ctx.quadraticCurveTo(w * 0.75, h * 0.08, w * 0.84, h * 0.16);
      ctx.bezierCurveTo(w * 0.92, h * 0.3, w * 0.97, h * 0.48, w * 0.97, h * 0.64);
      ctx.lineTo(w * 0.85, h * 0.65);
      ctx.quadraticCurveTo(w * 0.8, h * 0.45, w * 0.76, h * 0.31);
      ctx.bezierCurveTo(w * 0.75, h * 0.52, w * 0.77, h * 0.72, w * 0.8, h * 0.95);
      ctx.quadraticCurveTo(w * 0.67, h * 0.97, w * 0.54, h * 0.95);
      ctx.lineTo(w * 0.54, h * 0.27);
      ctx.closePath();
      ctx.fill();

      // Tailored drape shadows, storm flaps & folded lapels
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const cyl = ctx.createLinearGradient(0, 0, w, 0);
      cyl.addColorStop(0, 'rgba(65,48,30,0.22)');
      cyl.addColorStop(0.32, 'rgba(255,248,236,0.08)');
      cyl.addColorStop(0.68, 'rgba(255,248,236,0.06)');
      cyl.addColorStop(1, 'rgba(65,48,30,0.24)');
      ctx.fillStyle = cyl;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Rolled lapels with underside crease shadow
      ctx.fillStyle = '#AE8B62';
      ctx.beginPath();
      ctx.moveTo(w * 0.39, h * 0.06);
      ctx.quadraticCurveTo(w * 0.3, h * 0.18, w * 0.32, h * 0.27);
      ctx.lineTo(w * 0.46, h * 0.31);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * 0.61, h * 0.06);
      ctx.quadraticCurveTo(w * 0.7, h * 0.18, w * 0.68, h * 0.27);
      ctx.lineTo(w * 0.54, h * 0.31);
      ctx.closePath();
      ctx.fill();

      // Horn buttons + cuffs straps
      ctx.fillStyle = '#4B3624';
      for (const y of [0.38, 0.49, 0.6]) {
        ctx.beginPath();
        ctx.arc(w * 0.41, h * y, 5.5, 0, Math.PI * 2);
        ctx.arc(w * 0.59, h * y, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      addFabricTexture(ctx, w, h, 0.03);
    }
  },
  {
    id: 'starter-outer-black-blazer',
    slot: 'outerwear',
    name: '曜石黑高定收腰西装',
    brand: 'Savile Atelier',
    dominantHex: '#202124',
    fabricNote: '精纺羊毛 · 立体垫肩',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#32343A');
      grad.addColorStop(0.5, '#1F2024');
      grad.addColorStop(1, '#121316');
      ctx.fillStyle = grad;

      // Left blazer panel
      ctx.beginPath();
      ctx.moveTo(w * 0.37, h * 0.07);
      ctx.lineTo(w * 0.16, h * 0.11);
      ctx.lineTo(w * 0.04, h * 0.61);
      ctx.lineTo(w * 0.15, h * 0.64);
      ctx.lineTo(w * 0.24, h * 0.3);
      ctx.lineTo(w * 0.23, h * 0.9);
      ctx.quadraticCurveTo(w * 0.35, h * 0.93, w * 0.46, h * 0.9);
      ctx.lineTo(w * 0.46, h * 0.32);
      ctx.closePath();
      ctx.fill();

      // Right blazer panel
      ctx.beginPath();
      ctx.moveTo(w * 0.63, h * 0.07);
      ctx.lineTo(w * 0.84, h * 0.11);
      ctx.lineTo(w * 0.96, h * 0.61);
      ctx.lineTo(w * 0.85, h * 0.64);
      ctx.lineTo(w * 0.76, h * 0.3);
      ctx.lineTo(w * 0.77, h * 0.9);
      ctx.quadraticCurveTo(w * 0.65, h * 0.93, w * 0.54, h * 0.9);
      ctx.lineTo(w * 0.54, h * 0.32);
      ctx.closePath();
      ctx.fill();

      // Satin notch lapels
      ctx.fillStyle = '#3B3D45';
      ctx.beginPath();
      ctx.moveTo(w * 0.37, h * 0.07);
      ctx.lineTo(w * 0.33, h * 0.29);
      ctx.lineTo(w * 0.46, h * 0.36);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * 0.63, h * 0.07);
      ctx.lineTo(w * 0.67, h * 0.29);
      ctx.lineTo(w * 0.54, h * 0.36);
      ctx.closePath();
      ctx.fill();

      // Pocket flaps
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.27, h * 0.65, w * 0.13, h * 0.03);
      ctx.strokeRect(w * 0.6, h * 0.65, w * 0.13, h * 0.03);
      addFabricTexture(ctx, w, h, 0.03);
    }
  },
  {
    id: 'starter-outer-denim-jacket',
    slot: 'outerwear',
    name: '复古水洗廓形牛仔夹克',
    brand: 'Indigo 1978',
    dominantHex: '#4F6F92',
    fabricNote: '13oz 丹宁牛仔 · 铜质纽扣',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#6284A8');
      grad.addColorStop(0.55, '#4A698A');
      grad.addColorStop(1, '#364F6B');
      ctx.fillStyle = grad;

      // Left + right open denim jacket
      ctx.beginPath();
      ctx.moveTo(w * 0.37, h * 0.07);
      ctx.lineTo(w * 0.16, h * 0.12);
      ctx.lineTo(w * 0.04, h * 0.58);
      ctx.lineTo(w * 0.15, h * 0.61);
      ctx.lineTo(w * 0.24, h * 0.3);
      ctx.lineTo(w * 0.24, h * 0.84);
      ctx.lineTo(w * 0.45, h * 0.84);
      ctx.lineTo(w * 0.45, h * 0.2);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * 0.63, h * 0.07);
      ctx.lineTo(w * 0.84, h * 0.12);
      ctx.lineTo(w * 0.96, h * 0.58);
      ctx.lineTo(w * 0.85, h * 0.61);
      ctx.lineTo(w * 0.76, h * 0.3);
      ctx.lineTo(w * 0.76, h * 0.84);
      ctx.lineTo(w * 0.55, h * 0.84);
      ctx.lineTo(w * 0.55, h * 0.2);
      ctx.closePath();
      ctx.fill();

      // Contrast caramel denim stitching + copper buttons
      ctx.strokeStyle = 'rgba(218,162,92,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.28, h * 0.32, w * 0.12, h * 0.16);
      ctx.strokeRect(w * 0.6, h * 0.32, w * 0.12, h * 0.16);

      ctx.fillStyle = '#C98F4B';
      for (const y of [0.3, 0.44, 0.58, 0.72]) {
        ctx.beginPath();
        ctx.arc(w * 0.425, h * y, 4.5, 0, Math.PI * 2);
        ctx.arc(w * 0.575, h * y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      addFabricTexture(ctx, w, h, 0.045);
    }
  },

  // ==================== BELT ====================
  {
    id: 'starter-belt-caramel-gold',
    slot: 'belt',
    name: '焦糖小牛皮镀金扣腰带',
    brand: 'Milan Leather',
    dominantHex: '#8E532E',
    fabricNote: '头层植鞣牛皮 · 金属马衔扣',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, h * 0.35, 0, h * 0.65);
      grad.addColorStop(0, '#A5633B');
      grad.addColorStop(0.5, '#8A4E2A');
      grad.addColorStop(1, '#68381B');
      ctx.fillStyle = grad;
      roundedRect(ctx, w * 0.04, h * 0.34, w * 0.92, h * 0.32, 12);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,224,185,0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.06, h * 0.38, w * 0.88, h * 0.24);

      // Gold rectangular buckle
      ctx.strokeStyle = '#D7AF5A';
      ctx.lineWidth = 9;
      roundedRect(ctx, w * 0.42, h * 0.26, w * 0.16, h * 0.48, 8);
      ctx.stroke();

      ctx.strokeStyle = '#F2D68A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.29);
      ctx.lineTo(w * 0.5, h * 0.71);
      ctx.stroke();
    }
  },
  {
    id: 'starter-belt-black-silver',
    slot: 'belt',
    name: '经典黑荔枝纹银扣腰带',
    brand: 'Minimal Lab',
    dominantHex: '#232326',
    fabricNote: '全粒面牛皮 · 拉丝镍扣',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, h * 0.35, 0, h * 0.65);
      grad.addColorStop(0, '#36373B');
      grad.addColorStop(0.5, '#1F2023');
      grad.addColorStop(1, '#121215');
      ctx.fillStyle = grad;
      roundedRect(ctx, w * 0.04, h * 0.35, w * 0.92, h * 0.3, 12);
      ctx.fill();

      ctx.strokeStyle = '#C6CBD4';
      ctx.lineWidth = 8;
      roundedRect(ctx, w * 0.43, h * 0.27, w * 0.14, h * 0.46, 8);
      ctx.stroke();
    }
  },

  // ==================== PANTS ====================
  {
    id: 'starter-pants-vintage-jeans',
    slot: 'pants',
    name: '复古蓝高腰直筒牛仔裤',
    brand: 'Indigo 1978',
    dominantHex: '#4E7096',
    fabricNote: '猫须水洗 · 高腰直筒版型',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(w * 0.2, 0, w * 0.8, h);
      grad.addColorStop(0, '#5E83AC');
      grad.addColorStop(0.45, '#4A6C91');
      grad.addColorStop(1, '#365170');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.04);
      ctx.lineTo(w * 0.78, h * 0.04);
      ctx.lineTo(w * 0.84, h * 0.25);
      ctx.lineTo(w * 0.82, h * 0.95);
      ctx.lineTo(w * 0.56, h * 0.95);
      ctx.lineTo(w * 0.52, h * 0.35);
      ctx.lineTo(w * 0.48, h * 0.35);
      ctx.lineTo(w * 0.44, h * 0.95);
      ctx.lineTo(w * 0.18, h * 0.95);
      ctx.lineTo(w * 0.16, h * 0.25);
      ctx.closePath();
      ctx.fill();

      // Denim wash highlights along thighs + fly stitching
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(215, 232, 250, 0.16)';
      ctx.beginPath();
      ctx.ellipse(w * 0.34, h * 0.44, w * 0.08, h * 0.24, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.66, h * 0.44, w * 0.08, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(215,165,92,0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.04);
      ctx.lineTo(w * 0.5, h * 0.26);
      ctx.stroke();
      ctx.fillStyle = '#C99552';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.075, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      addFabricTexture(ctx, w, h, 0.04);
    }
  },
  {
    id: 'starter-pants-charcoal-wide',
    slot: 'pants',
    name: '深灰垂感西装阔腿裤',
    brand: 'Savile Atelier',
    dominantHex: '#3A3B40',
    fabricNote: '抗皱醋酸羊毛 · 中缝压褶',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#4A4C52');
      grad.addColorStop(0.5, '#37383D');
      grad.addColorStop(1, '#26272B');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(w * 0.21, h * 0.04);
      ctx.lineTo(w * 0.79, h * 0.04);
      ctx.lineTo(w * 0.87, h * 0.26);
      ctx.lineTo(w * 0.88, h * 0.96);
      ctx.lineTo(w * 0.56, h * 0.96);
      ctx.lineTo(w * 0.51, h * 0.34);
      ctx.lineTo(w * 0.49, h * 0.34);
      ctx.lineTo(w * 0.44, h * 0.96);
      ctx.lineTo(w * 0.12, h * 0.96);
      ctx.lineTo(w * 0.13, h * 0.26);
      ctx.closePath();
      ctx.fill();

      // Tailored front crease lines
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.33, h * 0.12);
      ctx.lineTo(w * 0.29, h * 0.94);
      ctx.moveTo(w * 0.67, h * 0.12);
      ctx.lineTo(w * 0.71, h * 0.94);
      ctx.stroke();
      addFabricTexture(ctx, w, h, 0.03);
    }
  },
  {
    id: 'starter-pants-khaki-cargo',
    slot: 'pants',
    name: '卡其工装休闲直筒裤',
    brand: 'Nordic Utility',
    dominantHex: '#A78B6A',
    fabricNote: '水洗斜纹布 · 立体风琴口袋',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#BA9E7B');
      grad.addColorStop(0.5, '#A08360');
      grad.addColorStop(1, '#846949');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.04);
      ctx.lineTo(w * 0.78, h * 0.04);
      ctx.lineTo(w * 0.84, h * 0.26);
      ctx.lineTo(w * 0.83, h * 0.95);
      ctx.lineTo(w * 0.56, h * 0.95);
      ctx.lineTo(w * 0.52, h * 0.36);
      ctx.lineTo(w * 0.48, h * 0.36);
      ctx.lineTo(w * 0.44, h * 0.95);
      ctx.lineTo(w * 0.17, h * 0.95);
      ctx.lineTo(w * 0.16, h * 0.26);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      roundedRect(ctx, w * 0.15, h * 0.42, w * 0.11, h * 0.16, 6);
      ctx.fill();
      roundedRect(ctx, w * 0.74, h * 0.42, w * 0.11, h * 0.16, 6);
      ctx.fill();
      addFabricTexture(ctx, w, h, 0.04);
    }
  },

  // ==================== SOCKS ====================
  {
    id: 'starter-socks-ivory-ribbed',
    slot: 'socks',
    name: '象牙白精梳棉罗纹中筒袜',
    brand: 'Atelier Essential',
    dominantHex: '#EDE8DE',
    fabricNote: '双针罗纹 · 运动学院风',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#F6F3EC');
      grad.addColorStop(0.6, '#EAE4D8');
      grad.addColorStop(1, '#D3CCC0');
      ctx.fillStyle = grad;

      roundedRect(ctx, w * 0.26, h * 0.1, w * 0.48, h * 0.78, 22);
      ctx.fill();

      // Athletic top stripes
      ctx.fillStyle = '#2B3A4E';
      ctx.fillRect(w * 0.26, h * 0.2, w * 0.48, h * 0.045);
      ctx.fillStyle = '#9E2A3B';
      ctx.fillRect(w * 0.26, h * 0.28, w * 0.48, h * 0.045);
      addFabricTexture(ctx, w, h, 0.03);
    }
  },
  {
    id: 'starter-socks-charcoal-wool',
    slot: 'socks',
    name: '炭灰美利奴羊毛长袜',
    brand: 'Nordic Loom',
    dominantHex: '#43454A',
    fabricNote: '美利奴保暖 · 细密针织',
    draw: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#55575D');
      grad.addColorStop(1, '#34353A');
      ctx.fillStyle = grad;
      roundedRect(ctx, w * 0.26, h * 0.1, w * 0.48, h * 0.8, 20);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 3;
      for (let x = w * 0.3; x <= w * 0.7; x += 10) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.14);
        ctx.lineTo(x, h * 0.86);
        ctx.stroke();
      }
    }
  },

  // ==================== SHOES ====================
  {
    id: 'starter-shoes-white-trainer',
    slot: 'shoes',
    name: '复古麂皮拼接德训小白鞋',
    brand: 'Atelier Footwear',
    dominantHex: '#EAE5DC',
    fabricNote: '牛皮 + 灰色麂皮鞋头 · 焦糖生胶底',
    draw: (ctx, w, h) => {
      // Gum rubber sole
      ctx.fillStyle = '#9C734B';
      ctx.beginPath();
      ctx.moveTo(w * 0.1, h * 0.72);
      ctx.lineTo(w * 0.9, h * 0.72);
      ctx.quadraticCurveTo(w * 0.92, h * 0.87, w * 0.82, h * 0.88);
      ctx.lineTo(w * 0.16, h * 0.88);
      ctx.quadraticCurveTo(w * 0.08, h * 0.87, w * 0.1, h * 0.72);
      ctx.closePath();
      ctx.fill();

      // Leather upper
      const upper = ctx.createLinearGradient(0, h * 0.22, 0, h * 0.74);
      upper.addColorStop(0, '#F5F3EE');
      upper.addColorStop(1, '#DED9CE');
      ctx.fillStyle = upper;
      ctx.beginPath();
      ctx.moveTo(w * 0.18, h * 0.28);
      ctx.quadraticCurveTo(w * 0.34, h * 0.34, w * 0.46, h * 0.26);
      ctx.lineTo(w * 0.76, h * 0.5);
      ctx.quadraticCurveTo(w * 0.92, h * 0.58, w * 0.88, h * 0.73);
      ctx.lineTo(w * 0.12, h * 0.73);
      ctx.closePath();
      ctx.fill();

      // Grey suede T-toe cap
      ctx.fillStyle = '#A8A59E';
      ctx.beginPath();
      ctx.moveTo(w * 0.68, h * 0.52);
      ctx.quadraticCurveTo(w * 0.9, h * 0.58, w * 0.87, h * 0.72);
      ctx.lineTo(w * 0.62, h * 0.72);
      ctx.closePath();
      ctx.fill();

      // Laces
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const y = h * (0.37 + i * 0.055);
        const x = w * (0.48 + i * 0.045);
        ctx.beginPath();
        ctx.moveTo(x - 10, y);
        ctx.lineTo(x + 12, y - 5);
        ctx.stroke();
      }
    }
  },
  {
    id: 'starter-shoes-chelsea-black',
    slot: 'shoes',
    name: '黑色哑光牛皮切尔西短靴',
    brand: 'Savile Footwear',
    dominantHex: '#212124',
    fabricNote: '弹力松紧侧片 · 厚底增高',
    draw: (ctx, w, h) => {
      // Chunky lug sole
      ctx.fillStyle = '#141417';
      roundedRect(ctx, w * 0.14, h * 0.74, w * 0.74, h * 0.16, 8);
      ctx.fill();

      const bootGrad = ctx.createLinearGradient(0, h * 0.14, w, h * 0.78);
      bootGrad.addColorStop(0, '#36373D');
      bootGrad.addColorStop(0.55, '#222327');
      bootGrad.addColorStop(1, '#161619');
      ctx.fillStyle = bootGrad;
      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.14);
      ctx.lineTo(w * 0.5, h * 0.14);
      ctx.lineTo(w * 0.56, h * 0.5);
      ctx.quadraticCurveTo(w * 0.88, h * 0.56, w * 0.86, h * 0.75);
      ctx.lineTo(w * 0.16, h * 0.75);
      ctx.closePath();
      ctx.fill();

      // Elastic gusset
      ctx.fillStyle = '#2E3036';
      roundedRect(ctx, w * 0.31, h * 0.22, w * 0.12, h * 0.36, 10);
      ctx.fill();
    }
  },
  {
    id: 'starter-shoes-loafer-camel',
    slot: 'shoes',
    name: '焦糖复古油蜡皮乐福鞋',
    brand: 'Milan Footwear',
    dominantHex: '#7E4728',
    fabricNote: '复古马衔扣 · 叠层皮跟',
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#3B2012';
      roundedRect(ctx, w * 0.12, h * 0.72, w * 0.78, h * 0.14, 8);
      ctx.fill();

      const leather = ctx.createLinearGradient(0, h * 0.35, 0, h * 0.74);
      leather.addColorStop(0, '#9A5A35');
      leather.addColorStop(1, '#68361B');
      ctx.fillStyle = leather;
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.42);
      ctx.quadraticCurveTo(w * 0.32, h * 0.54, w * 0.48, h * 0.4);
      ctx.lineTo(w * 0.76, h * 0.52);
      ctx.quadraticCurveTo(w * 0.92, h * 0.6, w * 0.88, h * 0.73);
      ctx.lineTo(w * 0.12, h * 0.73);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#DFBA68';
      ctx.lineWidth = 4;
      ctx.strokeRect(w * 0.52, h * 0.47, w * 0.14, h * 0.05);
    }
  }
];

let cachedStarterItems: GarmentItem[] | null = null;

function renderSpecToItem(spec: StarterSpec): GarmentItem {
  const w = 360;
  const h = spec.slot === 'belt' ? 140 : spec.slot === 'glasses' ? 160 : spec.slot === 'hat' ? 260 : 420;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  spec.draw(ctx, w, h);

  // Tightly crop transparent margins so garments map 1:1 to anatomical body proportions
  const pixels = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (pixels[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  let dataUrl = '';
  if (maxX >= minX && maxY >= minY) {
    const pad = 4;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
    const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);
    const cropped = document.createElement('canvas');
    cropped.width = cw;
    cropped.height = ch;
    cropped.getContext('2d')!.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
    dataUrl = cropped.toDataURL('image/png');
  } else {
    dataUrl = canvas.toDataURL('image/png');
  }

  return {
    id: spec.id,
    slot: spec.slot,
    name: spec.name,
    brand: spec.brand,
    source: 'starter',
    originalDataUrl: dataUrl,
    cutoutDataUrl: dataUrl,
    dominantHex: spec.dominantHex,
    alreadyTransparent: true,
    fabricNote: spec.fabricNote
  };
}

export function getStarterWardrobe(): GarmentItem[] {
  if (!cachedStarterItems) {
    cachedStarterItems = STARTER_SPECS.map(renderSpecToItem);
  }
  return cachedStarterItems;
}
