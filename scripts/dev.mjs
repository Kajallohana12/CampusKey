import { spawn, spawnSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const isWindows = process.platform === 'win32'
const children = new Set()
let stopping = false

function log(message) {
  console.log(`[dev] ${message}`)
}

function killChild(child) {
  if (!child || child.killed) return
  try {
    if (isWindows) {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      child.kill('SIGTERM')
    }
  } catch {
    // Best effort during shutdown.
  }
}

function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) killChild(child)
  setTimeout(() => process.exit(code), 300)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
process.on('exit', () => {
  for (const child of children) killChild(child)
})

function start(label, command, args, options = {}) {
  log(`starting ${label}...`)
  const child = spawn(command, args, {
    cwd: root,
    stdio: options.stdio ?? 'inherit',
    detached: Boolean(options.detached),
  })

  if (options.detached) {
    child.unref()
    return child
  }

  children.add(child)
  child.on('exit', (code) => {
    children.delete(child)
    if (!stopping) {
      log(`${label} stopped (exit ${code})`)
      shutdown(code ?? 1)
    }
  })
  return child
}

function startNpm(label, args) {
  if (isWindows) {
    const line = ['npm', ...args].join(' ')
    return start(label, process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', line])
  }
  return start(label, 'npm', args)
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port })
    const done = (result) => {
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(800)
    socket.once('connect', () => done(true))
    socket.once('timeout', () => done(false))
    socket.once('error', () => done(false))
  })
}

async function waitFor(label, check, timeoutMs) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (await check()) return true
    await sleep(1000)
  }
  log(`timed out waiting for ${label}`)
  return false
}

const sdk = path.join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk')
const adb = path.join(sdk, 'platform-tools', 'adb.exe')
const emulator = path.join(sdk, 'emulator', 'emulator.exe')
const avd = 'CampusKey_Pixel_8_API_37'
const packageName = 'com.campuskeymobile'

function adbOut(args) {
  const result = spawnSync(adb, args, { encoding: 'utf8' })
  return `${result.stdout ?? ''}${result.stderr ?? ''}`
}

function adbRun(args) {
  spawnSync(adb, args, { stdio: 'ignore' })
}

function deviceId() {
  const match = adbOut(['devices']).match(/^(emulator-\d+)\s+device/m)
  return match ? match[1] : null
}

function androidBundleReady() {
  return new Promise((resolve) => {
    const request = http.get(
      {
        host: '127.0.0.1',
        port: 8081,
        path: '/index.bundle?platform=android&dev=true&minify=false',
        timeout: 120000,
      },
      (response) => {
        response.resume()
        resolve(response.statusCode === 200)
      },
    )
    request.on('timeout', () => {
      request.destroy()
      resolve(false)
    })
    request.on('error', () => resolve(false))
  })
}

function setDevHost(device) {
  const host = device.startsWith('emulator-') ? '10.0.2.2' : '127.0.0.1'
  const xml =
    "<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n" +
    '<map>\n' +
    `    <string name="debug_http_host">${host}:8081</string>\n` +
    '</map>\n'
  const file = path.join(os.tmpdir(), 'campuskey-dev-host.xml')
  writeFileSync(file, xml)
  adbRun(['-s', device, 'push', file, '/data/local/tmp/campuskey-dev-host.xml'])
  adbRun([
    '-s',
    device,
    'shell',
    `run-as ${packageName} cp /data/local/tmp/campuskey-dev-host.xml ` +
      'shared_prefs/com.campuskeymobile_preferences.xml',
  ])
  adbRun([
    '-s',
    device,
    'shell',
    `run-as ${packageName} cp /data/local/tmp/campuskey-dev-host.xml ` +
      'shared_prefs/ReactNativeDevSettings.xml',
  ])
}

function deviceCanReachDevServer(device) {
  const host = device.startsWith('emulator-') ? '10.0.2.2' : '127.0.0.1'
  const output = adbOut([
    '-s',
    device,
    'shell',
    `nc -z -w 2 ${host} 8081 && echo DEV_OK || echo DEV_FAIL`,
  ])
  return output.includes('DEV_OK')
}

async function main() {
  log('CampusKey — web + mobile')

  let owned = false

  if (await portOpen(5253)) {
    log('API already running at http://localhost:5253')
  } else {
    const apiDll = path.join(root, 'src', 'CampusKey.Api', 'bin', 'Debug', 'net8.0', 'CampusKey.Api.dll')
    if (existsSync(apiDll)) {
      start('API', 'dotnet', [apiDll], {
        cwd: path.join(root, 'src', 'CampusKey.Api'),
      })
    } else {
      start('API', 'dotnet', ['run', '--project', 'src/CampusKey.Api'], {
        cwd: root,
      })
    }
    owned = true
    await waitFor('API', () => portOpen(5253), 60000)
  }

  if (await portOpen(5173)) {
    log('web already running at http://localhost:5173')
  } else {
    startNpm('web', ['--prefix', 'web', 'run', 'dev'])
    owned = true
    await waitFor('web', () => portOpen(5173), 60000)
  }

  if (await portOpen(8081)) {
    log('Metro already running at http://localhost:8081')
  } else {
    startNpm('Metro', ['--prefix', 'mobile', 'start'])
    owned = true
    await waitFor('Metro', () => portOpen(8081), 90000)
  }

  if (!existsSync(adb)) {
    log(`Android adb not found at ${adb}`)
    return
  }

  // Build the first Android bundle before opening the app; otherwise the app
  // can fall back to "Unable to load script" while Metro is still compiling.
  log('preparing the Android bundle...')
  await waitFor('Android bundle', androidBundleReady, 240000)

  let device = deviceId()
  if (!device) {
    if (!existsSync(emulator)) {
      log(`Android emulator not found at ${emulator}`)
      return
    }
    log('starting the Android emulator (this can take a minute)...')
    spawn(
      emulator,
      ['-avd', avd, '-no-snapshot-load', '-camera-front', 'webcam0', '-camera-back', 'emulated'],
      {
        detached: true,
        stdio: 'ignore',
      },
    ).unref()
    await waitFor('emulator', async () => Boolean(deviceId()), 180000)
    device = deviceId()
  }

  if (!device) {
    log('no Android device is available; open Android Studio and start the emulator.')
    return
  }

  await waitFor(
    'Android boot',
    () => adbOut(['-s', device, 'shell', 'getprop', 'sys.boot_completed']).trim() === '1',
    120000,
  )

  // Best effort: make localhost work on the device. The app also falls back to
  // 10.0.2.2, so a failure here is not fatal.
  adbRun(['-s', device, 'reverse', 'tcp:8081', 'tcp:8081'])
  adbRun(['-s', device, 'reverse', 'tcp:5253', 'tcp:5253'])

  // Configure the React Native debug host and give the emulator network a
  // moment to come up, otherwise the first launch can show
  // "Unable to load script" even though Metro is running.
  setDevHost(device)
  await waitFor('device network', () => Promise.resolve(deviceCanReachDevServer(device)), 60000)
  await sleep(2000)

  if (adbOut(['-s', device, 'shell', 'pm', 'path', packageName]).includes('package:')) {
    adbRun(['-s', device, 'shell', 'am', 'force-stop', packageName])
    await sleep(1000)
    adbRun(['-s', device, 'shell', 'am', 'start', '-n', `${packageName}/.MainActivity`])
    log('CampusKey app launched on the emulator')
  } else {
    log('CampusKey app is not installed. Run: npm --prefix mobile run android')
  }

  log('web: http://localhost:5173')
  log('app: running on the Android emulator')

  if (!owned) {
    log('everything was already running; nothing further to start.')
    process.exit(0)
  }

  log('press Ctrl+C to stop the dev session.')
}

main().catch((error) => {
  console.error(error)
  shutdown(1)
})
