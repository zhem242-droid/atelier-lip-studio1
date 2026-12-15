import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const JAVA_HOME = 'C:\\Users\\Administrator\\.jdks\\temurin-21\\jdk-21.0.13.1+2';
const ANDROID_SDK = 'C:\\Users\\Administrator\\AppData\\Local\\Android\\Sdk';

const buildEnv = {
  ...process.env,
  JAVA_HOME,
  ANDROID_HOME: ANDROID_SDK,
  ANDROID_SDK_ROOT: ANDROID_SDK,
  PATH: `${JAVA_HOME}\\bin;${ANDROID_SDK}\\platform-tools;${process.env.PATH || ''}`
};

function run(cmd, cwd = ROOT, extraEnv = {}) {
  console.log(`\n[build] > ${cmd}`);
  execSync(cmd, {
    cwd,
    env: { ...buildEnv, ...extraEnv },
    stdio: 'inherit',
    shell: true
  });
}

async function stripNonLipAssets(distDir) {
  const assetsDir = path.join(distDir, 'assets');
  try {
    const entries = await fs.readdir(assetsDir);
    for (const file of entries) {
      if (/^(WardrobeStudio|blushes|eyeshadows|brows|foundations)-.*\.js$/i.test(file)) {
        await fs.rm(path.join(assetsDir, file), { force: true });
        console.log(`[strip] Removed non-lip chunk: ${file}`);
      }
    }
  } catch {
    // ignore missing assets dir
  }

  for (const rel of ['models/pose_landmarker_full.task', 'samples/demo-fullbody.jpg']) {
    const p = path.join(distDir, rel);
    await fs.rm(p, { force: true });
    console.log(`[strip] Removed unused asset: ${rel}`);
  }
}

async function copyDirClean(src, dest) {
  await fs.rm(dest, { recursive: true, force: true });
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.cp(src, dest, { recursive: true });
}

async function main() {
  const distDir = path.join(ROOT, 'dist');
  const androidDir = path.join(ROOT, 'android');
  const apkOutput = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  const fullApkDest = path.join(ROOT, 'dist-android', 'Atelier-Studio-1.0.0-Android.apk');
  const fullWebDest = path.join(ROOT, 'dist-web');
  const initialRoot = path.join(ROOT, '初版app');
  const initialApkDest = path.join(initialRoot, 'Atelier-Lip-初版-Android.apk');
  const initialWebDest = path.join(initialRoot, '网页版');
  const lipOnlyFlag = process.argv.includes('--lip-only');

  // 1. Icons (PNG/ICO)
  run('node scripts/generate-icons.mjs');

  if (!lipOnlyFlag) {
    // 2. Full Edition (Atelier Studio: Makeup + 3D Wardrobe + Offline Key)
    console.log('\n=== Phase 1: Building Full Edition (Android APK + Web Edition) ===');
    run('npm run build', ROOT, { VITE_APP_EDITION: 'full', VITE_FORCE_LICENSE_GATE: 'true' });
    await copyDirClean(distDir, fullWebDest);
    console.log(`[ok] Full Web Edition saved -> ${fullWebDest}`);

    run('npx cap sync android', ROOT);
    run('gradlew.bat assembleDebug --no-daemon', androidDir);

    await fs.mkdir(path.dirname(fullApkDest), { recursive: true });
    await fs.copyFile(apkOutput, fullApkDest);
    console.log(`[ok] Full APK saved -> ${fullApkDest}`);
  } else {
    console.log('\n[skip] --lip-only flag set: skipping Full Edition build.');
  }

  // 3. Initial Lip-Only Edition (Atelier Lip 初版: Lipstick-Only + Offline Key)
  console.log('\n=== Phase 2: Building Lip-Only Edition (初版app APK + 网页版) ===');
  const backupFiles = [
    path.join(ROOT, 'capacitor.config.ts'),
    path.join(ROOT, 'android', 'app', 'build.gradle'),
    path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml')
  ];
  const backups = new Map();
  for (const file of backupFiles) {
    backups.set(file, await fs.readFile(file, 'utf8'));
  }

  try {
    run('npm run build', ROOT, { VITE_APP_EDITION: 'lip-only', VITE_FORCE_LICENSE_GATE: 'true' });
    await stripNonLipAssets(distDir);

    await fs.mkdir(initialRoot, { recursive: true });
    await copyDirClean(distDir, initialWebDest);
    console.log(`[ok] Lip-Only Web Edition saved -> ${initialWebDest}`);

    // Clean any obsolete iOS exports inside 初版app/
    for (const oldRel of ['ios-xcode', 'web-pwa', '说明与苹果安装指南.md']) {
      await fs.rm(path.join(initialRoot, oldRel), { recursive: true, force: true });
    }

    const capCfg = backups
      .get(backupFiles[0])
      .replace("appId: 'com.atelierlip.studio'", "appId: 'com.atelierlip.initial'")
      .replace("appName: 'Atelier Studio'", "appName: 'Atelier Lip 初版'");
    await fs.writeFile(backupFiles[0], capCfg, 'utf8');

    const gradle = backups
      .get(backupFiles[1])
      .replace('applicationId "com.atelierlip.studio"', 'applicationId "com.atelierlip.initial"');
    await fs.writeFile(backupFiles[1], gradle, 'utf8');

    const stringsXml = backups
      .get(backupFiles[2])
      .replaceAll('Atelier Studio', 'Atelier Lip 初版')
      .replaceAll('com.atelierlip.studio', 'com.atelierlip.initial');
    await fs.writeFile(backupFiles[2], stringsXml, 'utf8');

    run('npx cap sync android', ROOT);
    run('gradlew.bat assembleDebug --no-daemon', androidDir);

    await fs.copyFile(apkOutput, initialApkDest);
    console.log(`[ok] Initial Lip-Only APK saved -> ${initialApkDest}`);
  } finally {
    // Restore main workspace back to Full Edition cleanly
    console.log('\n=== Restoring main workspace to Full Edition ===');
    for (const [file, content] of backups.entries()) {
      await fs.writeFile(file, content, 'utf8');
    }
    run('npm run build', ROOT, { VITE_APP_EDITION: 'full' });
    run('npx cap sync android', ROOT);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
