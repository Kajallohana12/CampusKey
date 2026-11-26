#!/usr/bin/env node
/**
 * Headless web smoke test for the CampusKey admin and student panels.
 *
 * Starts Chrome (headless), signs in through the real API to obtain tokens,
 * injects them into localStorage and renders every FYP-I route. A route passes
 * when its expected heading appears and the page raised no uncaught exception.
 *
 * Usage:
 *   node scripts/web-smoke.mjs
 *   node scripts/web-smoke.mjs --base http://127.0.0.1:5173 \
 *     --admin-user campus.admin --admin-pass 'CampusKey@2026' \
 *     --student-user CS-2026-001 --student-pass 'Student@2026'
 *
 * Prerequisites: the API on :5253, the Vite dev server on :5173 and the demo
 * data from scripts/seed-demo.ps1.
 */

import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const args = new Map()
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i].replace(/^--/, '')
  args.set(key, process.argv[i + 1])
}

const base = args.get('base') ?? 'http://127.0.0.1:5173'
const apiBase = args.get('api') ?? 'http://localhost:5253'
const chromePath =
  args.get('chrome') ??
  process.env.CHROME_PATH ??
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const adminUser = args.get('admin-user') ?? 'campus.admin'
const adminPass = args.get('admin-pass') ?? process.env.CAMPUSKEY_ADMIN_PASSWORD
const studentUser = args.get('student-user') ?? 'CS-2026-001'
const studentPass = args.get('student-pass') ?? process.env.CAMPUSKEY_STUDENT_PASSWORD
const port = Number(args.get('port') ?? 9333)

if (!adminPass || !studentPass) {
  console.error('Pass --admin-pass and --student-pass (or set CAMPUSKEY_* env vars).')
  process.exit(2)
}

const results = []
function check(name, ok, detail) {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : ` — ${detail}`}`)
}

async function login(username, password) {
  const response = await fetch(`${apiBase}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(`Login failed for ${username}: ${JSON.stringify(data)}`)
  }
  return data
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForHttp(url, timeoutMs = 20000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url)
      if (response.ok) return await response.json()
    } catch {
      // Chrome is still starting.
    }
    await sleep(250)
  }
  throw new Error(`Timed out waiting for ${url}`)
}

class Page {
  constructor(webSocketUrl) {
    this.nextId = 1
    this.pending = new Map()
    this.exceptions = []
    this.socket = new WebSocket(webSocketUrl)
    this.ready = new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve)
      this.socket.addEventListener('error', reject)
    })
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data)
      if (message.id) {
        const entry = this.pending.get(message.id)
        if (!entry) return
        this.pending.delete(message.id)
        if (message.error) entry.reject(new Error(message.error.message))
        else entry.resolve(message.result)
        return
      }
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails
        this.exceptions.push(
          details?.exception?.description ?? details?.text ?? 'unknown exception',
        )
      }
      if (message.method === 'Page.loadEventFired' && this.onLoad) {
        this.onLoad()
      }
    })
  }

  async send(method, params = {}) {
    await this.ready
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.socket.send(JSON.stringify({ id, method, params }))
    })
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    })
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text ?? 'evaluate failed')
    }
    return result.result?.value
  }

  async navigate(path, needles = []) {
    this.exceptions = []
    const loaded = new Promise((resolve) => {
      this.onLoad = () => {
        this.onLoad = null
        resolve()
      }
      setTimeout(resolve, 15000)
    })
    await this.send('Page.navigate', { url: `${base}${path}` })
    await loaded
    return this.waitForText(40, 15000, needles)
  }

  async waitForText(minLength = 40, timeoutMs = 15000, needles = []) {
    const started = Date.now()
    let text = ''
    while (Date.now() - started < timeoutMs) {
      text = (await this.evaluate('document.body ? document.body.innerText : ""')) ?? ''
      const haystack = text.toLowerCase()
      const ready =
        text.trim().length >= minLength &&
        needles.every((needle) => haystack.includes(needle.toLowerCase()))
      if (ready) return text
      await sleep(150)
    }
    return text
  }

  close() {
    this.socket.close()
  }
}

const profile = await mkdtemp(join(tmpdir(), 'campuskey-smoke-'))
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--mute-audio',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--window-size=1440,1000',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

let page
try {
  await waitForHttp(`http://127.0.0.1:${port}/json/version`)
  const target = await fetch(
    `http://127.0.0.1:${port}/json/new?${encodeURIComponent('about:blank')}`,
    { method: 'PUT' },
  ).then((response) => response.json())
  page = new Page(target.webSocketDebuggerUrl)
  await page.send('Page.enable')
  await page.send('Runtime.enable')

  const admin = await login(adminUser, adminPass)
  const student = await login(studentUser, studentPass)
  check('Admin can sign in through the API', Boolean(admin.accessToken))
  check('Student can sign in through the API', Boolean(student.accessToken))

  async function expectPage(name, path, expected, session) {
    if (session) {
      await page.navigate('/login')
      await page.evaluate(`
        localStorage.setItem('campuskey.accessToken', ${JSON.stringify(session.accessToken)});
        localStorage.setItem('campuskey.refreshToken', ${JSON.stringify(session.refreshToken)});
        'ok';
      `)
    }
    const text = await page.navigate(path, expected)
    const haystack = text.toLowerCase()
    const missing = expected.filter(
      (needle) => !haystack.includes(needle.toLowerCase()),
    )
    const clean = page.exceptions.length === 0
    check(
      name,
      missing.length === 0 && clean,
      missing.length
        ? `missing: ${missing.join(', ')} — page text: ${text.slice(0, 200)}`
        : page.exceptions[0],
    )
  }

  await page.navigate('/login')
  await page.evaluate("localStorage.clear(); 'ok';")

  await expectPage('Public: sign-in page renders', '/login', ['Sign in', 'CampusKey'])
  await expectPage('Public: admission form renders', '/apply', ['Apply for a CampusKey'])
  await expectPage('Public: setup guard reports completion', '/setup', [
    'Setup is already complete',
  ])

  await expectPage('Admin: dashboard renders', '/', ['Welcome,'], admin)
  await expectPage('Admin: admissions review renders', '/admissions', [
    'Admission applications',
  ])
  await expectPage('Admin: student accounts render', '/students', ['Student accounts'])
  await expectPage('Admin: departments management renders', '/departments', [
    'Departments',
    'Add a department',
  ], admin)
  await expectPage('Admin: staff management renders', '/staff', ['Staff accounts'])
  await expectPage('Admin: card requests render', '/card-requests', ['Card requests'])
  await expectPage('Admin: scan console renders', '/scan', ['Scan a student ID'], admin)

  await expectPage('Student: dashboard renders', '/', ['Student portal'], student)
  await expectPage('Student: digital card renders', '/my-card', ['My digital card'], student)
  await expectPage('Student: borrow screen renders', '/borrow', ['Borrow & lend'], student)
  await expectPage(
    'Student: face screen renders',
    '/face',
    ['Face registration & verification'],
    student,
  )

  await page.evaluate("localStorage.clear(); 'ok';")
  const redirected = await page.navigate('/students')
  check(
    'Signed-out visitor is redirected to sign-in',
    redirected.includes('Sign in'),
    redirected.slice(0, 120),
  )
} catch (error) {
  check('Smoke harness completed', false, error.message)
} finally {
  page?.close()
  chrome.kill()
  await sleep(300)
  await rm(profile, { recursive: true, force: true }).catch(() => {})
}

const failed = results.filter((result) => !result.ok)
console.log('')
console.log(`RESULT: ${results.length - failed.length} passed, ${failed.length} failed`)
process.exit(failed.length === 0 ? 0 : 1)
