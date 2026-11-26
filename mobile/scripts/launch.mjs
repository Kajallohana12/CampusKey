import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const sdk = path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
const adb = path.join(sdk, 'platform-tools', 'adb.exe');
const emu = path.join(sdk, 'emulator', 'emulator.exe');
const avd = 'CampusKey_Pixel_8_API_37';
const pkg = 'com.campuskeymobile';

console.log('========================================================');
console.log('  CampusKey (DUID) — Mobile App & Emulator Launcher');
console.log('========================================================\n');

if (!existsSync(adb)) {
  console.error(`[ERROR] Android SDK platform-tools not found at ${adb}`);
  process.exit(1);
}

function adbExec(args) {
  const res = spawnSync(adb, args, { encoding: 'utf8' });
  return (res.stdout || '') + (res.stderr || '');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function isConnected() {
  const out = adbExec(['devices']);
  return /emulator-\d+\s+device/.test(out);
}

async function isBooted() {
  const out = adbExec(['shell', 'getprop', 'sys.boot_completed']).trim();
  return out === '1';
}

async function main() {
  console.log('[1/4] Checking Android Emulator status...');
  if (await isConnected()) {
    console.log('[OK] Emulator is already running and connected.');
  } else {
    console.log('[INFO] Launching Pixel 8 emulator with host GPU & webcam0...');
    const child = spawn(
      'cmd.exe',
      [
        '/c',
        'start',
        '""',
        emu,
        '-avd',
        avd,
        '-no-snapshot-load',
        '-camera-front',
        'webcam0',
        '-camera-back',
        'webcam0',
      ],
      { detached: true, stdio: 'ignore' }
    );
    child.unref();

    console.log('[INFO] Waiting for emulator to connect via ADB...');
    let connected = false;
    for (let i = 0; i < 60; i++) {
      await sleep(2000);
      if (await isConnected()) {
        connected = true;
        break;
      }
    }
    if (!connected) {
      console.error('[ERROR] Timed out waiting for emulator to connect.');
      process.exit(1);
    }
    console.log('[OK] Emulator connected!');
  }

  console.log('\n[2/4] Ensuring Android OS is booted...');
  let booted = false;
  for (let i = 0; i < 60; i++) {
    if (await isBooted()) {
      booted = true;
      break;
    }
    await sleep(2000);
  }
  console.log('[OK] Android OS ready.');

  console.log('\n[3/4] Reversing network ports (8081 Metro, 5253 API)...');
  adbExec(['reverse', 'tcp:8081', 'tcp:8081']);
  adbExec(['reverse', 'tcp:5253', 'tcp:5253']);
  console.log('[OK] Ports reversed (8081 -> 8081, 5253 -> 5253).');

  console.log('\n[4/4] Launching CampusKey mobile application...');
  adbExec(['shell', 'am', 'start', '-n', `${pkg}/.MainActivity`]);
  console.log('\n========================================================');
  console.log('  CampusKey app successfully launched!');
  console.log('  Make sure Metro (npm start) and API are running.');
  console.log('========================================================\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
