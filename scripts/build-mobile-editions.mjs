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
  const initialRoot = path.join(ROOT, '初版app');
  const initialApkDest = path.join(initialRoot, 'Atelier-Lip-初版-Android.apk');
  const initialIosDest = path.join(initialRoot, 'ios-xcode');
  const initialWebDest = path.join(initialRoot, 'web-pwa');

  // 1. Icons (PNG/ICO + opaque 1024x1024 iOS AppIcon)
  run('node scripts/generate-icons.mjs');

  // 2. Full Edition (Atelier Studio: Makeup + 3D Wardrobe + Cloud License)
  console.log('\n=== Phase 1: Building Full Edition (Atelier Studio) ===');
  run('npm run build', ROOT, { VITE_APP_EDITION: 'full' });
  run('npx cap sync android', ROOT);
  run('npx cap sync ios', ROOT);
  run('gradlew.bat assembleDebug --no-daemon', androidDir);

  await fs.mkdir(path.dirname(fullApkDest), { recursive: true });
  await fs.copyFile(apkOutput, fullApkDest);
  console.log(`[ok] Full APK saved -> ${fullApkDest}`);

  // 3. Initial Lip-Only Edition (Atelier Lip 初版: Lipstick-Only + Cloud License)
  console.log('\n=== Phase 2: Building Lip-Only Edition (初版app) ===');
  const backupFiles = [
    path.join(ROOT, 'capacitor.config.ts'),
    path.join(ROOT, 'android', 'app', 'build.gradle'),
    path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml'),
    path.join(ROOT, 'ios', 'App', 'App', 'Info.plist'),
    path.join(ROOT, 'ios', 'App', 'App.xcodeproj', 'project.pbxproj')
  ];
  const backups = new Map();
  for (const file of backupFiles) {
    backups.set(file, await fs.readFile(file, 'utf8'));
  }

  try {
    run('npm run build', ROOT, { VITE_APP_EDITION: 'lip-only' });
    await stripNonLipAssets(distDir);

    await fs.mkdir(initialRoot, { recursive: true });
    await copyDirClean(distDir, initialWebDest);
    console.log(`[ok] Lip-only PWA bundle saved -> ${initialWebDest}`);

    // Patch Capacitor & native identity for initial lip-only edition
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

    const infoPlist = backups
      .get(backupFiles[3])
      .replace('<string>Atelier Studio</string>', '<string>Atelier Lip 初版</string>');
    await fs.writeFile(backupFiles[3], infoPlist, 'utf8');

    const pbxproj = backups
      .get(backupFiles[4])
      .replaceAll('PRODUCT_BUNDLE_IDENTIFIER = com.atelierlip.studio;', 'PRODUCT_BUNDLE_IDENTIFIER = com.atelierlip.initial;');
    await fs.writeFile(backupFiles[4], pbxproj, 'utf8');

    run('npx cap sync android', ROOT);
    run('npx cap sync ios', ROOT);
    run('gradlew.bat assembleDebug --no-daemon', androidDir);

    await fs.copyFile(apkOutput, initialApkDest);
    console.log(`[ok] Initial Lip-Only APK saved -> ${initialApkDest}`);

    await copyDirClean(path.join(ROOT, 'ios'), initialIosDest);
    console.log(`[ok] Initial Lip-Only iOS Xcode project saved -> ${initialIosDest}`);
  } finally {
    // Restore main workspace back to Full Edition cleanly
    console.log('\n=== Restoring main workspace to Full Edition ===');
    for (const [file, content] of backups.entries()) {
      await fs.writeFile(file, content, 'utf8');
    }
    run('npm run build', ROOT, { VITE_APP_EDITION: 'full' });
    run('npx cap sync android', ROOT);
    run('npx cap sync ios', ROOT);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
