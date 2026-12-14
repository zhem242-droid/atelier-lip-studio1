import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const POSE_LANDMARKER_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const DEMO_FULLBODY_URL =
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85';

async function downloadCached(url, targetFile, minBytes, label) {
  await fs.mkdir(path.dirname(targetFile), { recursive: true });
  try {
    const stat = await fs.stat(targetFile);
    if (stat.size >= minBytes) {
      console.log(`[tryon-assets] ${label} already cached (${(stat.size / 1024).toFixed(1)} KB)`);
      return;
    }
  } catch {
    // not cached yet
  }

  console.log(`[tryon-assets] Downloading ${label}...`);
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    }
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${label}: HTTP ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < minBytes) {
    throw new Error(`${label} downloaded size unexpectedly small: ${buffer.length} bytes`);
  }
  await fs.writeFile(targetFile, buffer);
  console.log(`[tryon-assets] Saved ${label} (${(buffer.length / 1024).toFixed(1)} KB)`);
}

export async function fetchTryOnAssets() {
  await downloadCached(
    POSE_LANDMARKER_URL,
    path.join(ROOT, 'public', 'models', 'pose_landmarker_full.task'),
    1_000_000,
    'pose_landmarker_full.task'
  );
  await downloadCached(
    DEMO_FULLBODY_URL,
    path.join(ROOT, 'public', 'samples', 'demo-fullbody.jpg'),
    20_000,
    'demo-fullbody.jpg'
  );
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  fetchTryOnAssets().catch((err) => {
    console.error('[tryon-assets] Setup failed:', err);
    process.exit(1);
  });
}
