// 관리자_기능_요구사항 "메뉴 접근권과 수정 실행권 검증 순서" 4단계를 화면+API로 확인하고 캡처한다.
// 최고관리자(API)가 사용자 역할 권한을 바꾸고, 사용자는 Edge 화면(로그인 유지)과 API로 결과를 확인한다.
// 사용: PW=<실습 계정 비밀번호> WEB=http://localhost:5174 node tests/ui_check_6_1.mjs docs/캡처
// 끝나면 사용자 권한을 시드 상태(RECORD 메뉴 + 조회·등록)로 되돌린다.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const WEB = process.env.WEB ?? 'http://localhost:5173'
const PW = process.env.PW
const OUT = process.argv[2] ?? 'docs/캡처'
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
if (!PW) throw new Error('PW 환경변수가 필요합니다')
mkdirSync(OUT, { recursive: true })
const sleep = ms => new Promise(r => setTimeout(r, ms))

// ---- API (node fetch, 쿠키 직접 관리) ----
async function login(id) {
  const r = await fetch(WEB + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: id, password: PW }) })
  if (!r.ok) throw new Error(`${id} 로그인 실패 ${r.status}`)
  return r.headers.get('set-cookie').split(';')[0]
}
const call = (cookie, method, path, body) => fetch(WEB + path, {
  method, headers: { cookie, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
})
const sup = await login('super')
const usr = await login('user')
async function setPerm(kind, target, granted) {
  const r = await call(sup, 'PUT', '/api/admin/permissions', { roleCode: 'USER', kind, target, granted })
  if (!r.ok) throw new Error(`권한 변경 실패 ${kind}:${target} ${r.status}`)
}

// ---- 화면 (Edge headless + CDP) ----
const port = 9333
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'edge61-'))}`,
  '--window-size=1720,860', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
let target
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200)
  target = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null)
}
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r))
let seq = 0
const pending = new Map()
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id) })
const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
const evaluate = async expr => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value
async function waitFor(expr, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await evaluate(expr)) return true
  throw new Error('화면 대기 시간 초과: ' + expr)
}
async function shot(name) {
  await sleep(300)
  const r = await cdp('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(OUT, name), Buffer.from(r.result.data, 'base64'))
}
const goto = async hash => { await evaluate(`location.hash = ${JSON.stringify(hash)}`); await sleep(400) }
const refresh = () => evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent === '권한 새로고침').click()`)
const navText = () => evaluate(`[...document.querySelectorAll('nav a')].map(a => a.textContent).join(',')`)
const hasEdit = () => evaluate(`[...document.querySelectorAll('td button')].some(b => b.textContent === '수정')`)
const rowsShown = () => evaluate(`document.querySelectorAll('tbody tr').length`)

// ---- 검증 ----
const results = []
const check = (step, what, ok, detail = '') => { results.push({ step, what, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} [${step}] ${what} ${detail}`) }
const status = async (method, path, body) => (await call(usr, method, path, body)).status

try {
  // 0. 출발 상태: 사용자 기록 기능은 시드대로(조회·등록), 수정 실행권 없음, RECORD 메뉴 접근권 없음
  await setPerm('MENU', 'RECORD', false)
  for (const [fn, on] of [['RECORD_VIEW', true], ['RECORD_CREATE', true], ['RECORD_UPDATE', false], ['RECORD_DELETE', false], ['RECORD_CSV', false]])
    await setPerm('FUNCTION', fn, on)
  const first = await (await call(sup, 'GET', '/api/complaints?size=1')).json()
  const rec = first.content[0]
  const getRec = async who => (await (await call(who, 'GET', `/api/complaints?size=100&from=${rec.observedAt.slice(0, 10)}&to=${rec.observedAt.slice(0, 10)}`)).json())
    .content.find(r => r.recordId === rec.recordId)
  const putBody = title => ({ observedAt: rec.observedAt, title, content: rec.content })
  console.log('대상 기록', rec.recordId)

  await cdp('Page.enable'); await cdp('Runtime.enable')
  await cdp('Page.navigate', { url: WEB + '/' })
  await waitFor(`!!document.querySelector('form.login')`)
  await evaluate(`fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: 'user', password: ${JSON.stringify(PW)} }) }).then(() => location.reload())`)
  await waitFor(`!!document.querySelector('.layout')`)
  check(0, '메뉴 없음', !(await navText()).includes('기록'), `nav=[${await navText()}]`)
  check(0, '조회 API 거부', (await status('GET', '/api/complaints?size=1')) === 403)
  await shot('6-1_0_출발_메뉴없음.png')

  // 1. 메뉴 접근권 부여 (수정 차단)
  await setPerm('MENU', 'RECORD', true)
  await refresh(); await waitFor(`[...document.querySelectorAll('nav a')].some(a => a.hash === '#/RECORD')`)
  await goto('#/RECORD'); await waitFor(`document.querySelectorAll('tbody tr').length > 0`)
  check(1, '메뉴 보임·조회 가능', (await rowsShown()) > 0)
  check(1, '수정 버튼 숨김', !(await hasEdit()))
  check(1, '조회 API 성공', (await status('GET', '/api/complaints?size=1')) === 200)
  check(1, '수정 API 거부', (await status('PUT', `/api/complaints/${rec.recordId}`, putBody('6-1 단계1'))) === 403)
  await shot('6-1_1_메뉴접근권_부여.png')

  // 2. 수정 실행권 부여
  await setPerm('FUNCTION', 'RECORD_UPDATE', true)
  await refresh(); await waitFor(`[...document.querySelectorAll('td button')].some(b => b.textContent === '수정')`)
  check(2, '수정 버튼 나타남', await hasEdit())
  check(2, '수정 API 성공', (await status('PUT', `/api/complaints/${rec.recordId}`, putBody('6-1 검증 2단계 수정'))) === 200)
  const after2 = await getRec(usr)
  check(2, '수정값 다시 조회됨', after2?.title === '6-1 검증 2단계 수정', `title=${after2?.title}`)
  await evaluate(`document.querySelector('.filters button[type=submit]').click()`); await sleep(600)
  await shot('6-1_2_수정실행권_부여.png')

  // 3. 수정 실행권 해제 (메뉴·조회 유지)
  await setPerm('FUNCTION', 'RECORD_UPDATE', false)
  await refresh(); await waitFor(`![...document.querySelectorAll('td button')].some(b => b.textContent === '수정')`)
  check(3, '메뉴·조회 유지', (await rowsShown()) > 0 && (await navText()).includes('기록'))
  check(3, '수정 버튼 숨김', !(await hasEdit()))
  check(3, '조회 API 성공', (await status('GET', '/api/complaints?size=1')) === 200)
  check(3, '수정 API 거부', (await status('PUT', `/api/complaints/${rec.recordId}`, putBody('6-1 단계3'))) === 403)
  check(3, 'DB 값 유지', (await getRec(sup))?.title === '6-1 검증 2단계 수정')
  await shot('6-1_3_수정실행권_해제.png')

  // 4. 수정 실행권 복구 후 메뉴 접근권만 해제. 열린 화면에서 다음 데이터 요청(조회 버튼)이 차단되는지
  await setPerm('FUNCTION', 'RECORD_UPDATE', true)
  await setPerm('MENU', 'RECORD', false)
  await evaluate(`document.querySelector('.filters button[type=submit]').click()`)
  await waitFor(`document.querySelector('.notice')?.textContent.includes('권한이 없습니다')`)
  await waitFor(`location.hash === '#/'`)
  check(4, '열린 화면의 다음 요청 차단 → 안내 후 목록 이동', true)
  check(4, '탐색 메뉴에서 사라짐', !(await navText()).includes('기록'), `nav=[${await navText()}]`)
  await shot('6-1_4_메뉴접근권_해제.png')
  await goto('#/RECORD')
  check(4, '직접 메뉴 주소 접근 거부', await evaluate(`location.hash === '#/' && !document.querySelector('tbody')`))
  check(4, '조회 API 거부', (await status('GET', '/api/complaints?size=1')) === 403)
  check(4, '수정 API 거부', (await status('PUT', `/api/complaints/${rec.recordId}`, putBody('6-1 단계4'))) === 403)
  check(4, 'DB 값 유지', (await getRec(sup))?.title === '6-1 검증 2단계 수정')

  // 메뉴 접근권 재부여 시 저장된 조회·수정 실행권대로 다시 사용 가능
  await setPerm('MENU', 'RECORD', true)
  check(4, '재부여 후 조회·수정 다시 가능', (await status('GET', '/api/complaints?size=1')) === 200
    && (await status('PUT', `/api/complaints/${rec.recordId}`, putBody('6-1 검증 2단계 수정'))) === 200)

  // 메뉴 설정: 최고관리자로 '변경 이력' 이름·순서·활성 저장 → 새로고침 후 유지, 탐색에서 숨김
  await evaluate(`fetch('/api/logout', { method: 'POST' }).then(() => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: 'super', password: ${JSON.stringify(PW)} }) }))`)
  const menuPut = body => call(sup, 'PUT', '/api/admin/menus/AUDIT', body).then(r => r.status)
  check('메뉴', '이름·순서·비활성 저장', (await menuPut({ name: '변경 이력(점검 중)', order: 7, active: false })) === 200)
  await evaluate(`location.hash = '#/MENU'; location.reload()`)
  await waitFor(`!!document.querySelector('input[aria-label="AUDIT 이름"]')`)
  check('메뉴', '새로고침 후 설정 유지', await evaluate(`(() => { const q = s => document.querySelector('input[aria-label="AUDIT ' + s + '"]');
    return q('이름').value === '변경 이력(점검 중)' && q('순서').value === '7' && !q('활성').checked })()`))
  check('메뉴', '비활성 메뉴는 탐색에서 숨김', !(await navText()).includes('변경 이력'), `nav=[${await navText()}]`)
  check('메뉴', '비활성 메뉴 API 거부(최고관리자도)', (await call(sup, 'GET', '/api/admin/history').then(r => r.status)) === 403)
  check('메뉴', '권한 관리 메뉴 비활성화 불가', (await call(sup, 'PUT', '/api/admin/menus/PERMISSION', { name: '권한 관리', order: 2, active: false }).then(r => r.status)) === 400)
  await shot('6-1_5_메뉴설정.png')
  check('메뉴', '원래대로 복구', (await menuPut({ name: '변경 이력', order: 6, active: true })) === 200)

  // 위임 범위 밖 거부: 일반 관리자(위임 = 기록 관리 메뉴·수정)는 사용자에게 '삭제'를 부여할 수 없다
  const adm = await login('admin')
  const admPut = (path, body) => call(adm, 'PUT', path, body).then(async r => [r.status, (await r.json()).message])
  await evaluate(`fetch('/api/logout', { method: 'POST' }).then(() => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: 'admin', password: ${JSON.stringify(PW)} }) }))`)
  await evaluate(`location.hash = '#/PERMISSION'; location.reload()`)
  await waitFor(`!!document.querySelector('input[aria-label="사용자 기록 관리 · 삭제"]')`)
  const disabled = await evaluate(`(() => { const q = l => document.querySelector('input[aria-label="사용자 ' + l + '"]');
    return { 삭제: q('기록 관리 · 삭제').disabled, 수정: q('기록 관리 · 수정').disabled } })()`)
  check('위임', '화면: 위임 밖(삭제) 비활성, 위임 안(수정) 활성', disabled.삭제 && !disabled.수정, JSON.stringify(disabled))
  await shot('6-1_6_위임범위_화면.png')
  // 화면 제한을 우회해 API를 직접 호출해도 서버가 거부하는지 (일반 관리자 세션으로 직접 PUT)
  const cases = [
    ['위임 밖 기능 부여 (사용자 · 기록 삭제)', '/api/admin/permissions', { roleCode: 'USER', kind: 'FUNCTION', target: 'RECORD_DELETE', granted: true }, 403],
    ['상위 역할 변경 (중간관리자 · 기록 수정 해제)', '/api/admin/permissions', { roleCode: 'MID', kind: 'FUNCTION', target: 'RECORD_UPDATE', granted: false }, 403],
    ['자기(동급) 역할 변경 (일반 관리자 · 기록 수정 해제)', '/api/admin/permissions', { roleCode: 'ADMIN', kind: 'FUNCTION', target: 'RECORD_UPDATE', granted: false }, 403],
    ['위임 범위 설정 (최고관리자 전용)', '/api/admin/delegations', { roleCode: 'ADMIN', kind: 'FUNCTION', target: 'RECORD_DELETE', granted: true }, 403],
    ['위임 안 기능 부여 (사용자 · 기록 수정) — 대조군', '/api/admin/permissions', { roleCode: 'USER', kind: 'FUNCTION', target: 'RECORD_UPDATE', granted: true }, 200],
  ]
  const apiRows = []
  for (const [label, path, body, expect] of cases) {
    const [st, msg] = await admPut(path, body)
    check('위임', `API: ${label} → ${expect}`, st === expect, msg ?? '')
    apiRows.push({ label, path, body: JSON.stringify(body), st, msg: msg ?? JSON.stringify({ changed: true }), ok: st === expect })
  }
  const userPerms = (await (await call(sup, 'GET', '/api/admin/permissions')).json()).roles.find(r => r.code === 'USER').granted
  check('위임', '거부된 변경은 저장 안 됨(사용자 삭제권 없음)', !userPerms.includes('FUNCTION:RECORD_DELETE'))
  // 증빙: 실제 응답을 표로 그려 캡처 (앱 화면이 아니라 API 직접 호출 결과)
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const html = `<meta charset="utf-8"><body style="font-family:'Malgun Gothic',sans-serif;margin:24px;color:#1d2330">
    <h2 style="margin:0 0 6px">위임 범위 밖 권한 변경 — API 직접 호출 결과</h2>
    <p style="color:#5d6675;margin:0 0 14px">일반 관리자(admin) 세션으로 화면을 거치지 않고 PUT 요청. 위임 범위 = 기록 관리 메뉴 접근 · 기록 수정. ${esc(new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }))} · tests/ui_check_6_1.mjs</p>
    <table style="border-collapse:collapse;width:100%;font-size:14px">
    <tr style="background:#dce6f4">${['요청', '경로 · 본문', '응답', '메시지'].map(h => `<th style="border:1px solid #c5ccd6;padding:7px;text-align:left">${h}</th>`).join('')}</tr>
    ${apiRows.map(r => `<tr><td style="border:1px solid #c5ccd6;padding:7px">${esc(r.label)}</td>
      <td style="border:1px solid #c5ccd6;padding:7px;font-family:Consolas,monospace;font-size:12px">PUT ${esc(r.path)}<br>${esc(r.body)}</td>
      <td style="border:1px solid #c5ccd6;padding:7px;font-weight:700;color:${r.st === 403 ? '#b42318' : '#1a7f4b'}">${r.st}</td>
      <td style="border:1px solid #c5ccd6;padding:7px">${esc(r.msg)}</td></tr>`).join('')}
    </table><p style="margin-top:12px">요청 후 사용자 역할 권한에 '기록 삭제'가 ${userPerms.includes('FUNCTION:RECORD_DELETE') ? '<b style="color:#b42318">있음</b>' : '<b>없음</b> (거부된 변경은 저장되지 않음)'}</p></body>`
  await cdp('Page.navigate', { url: 'data:text/html;charset=utf-8,' + encodeURIComponent(html) })
  await sleep(800)
  await shot('6-1_7_위임범위밖_API거부.png')
} finally {
  // 시드 상태로 복구: RECORD 메뉴 + 조회·등록, 수정 없음
  await setPerm('MENU', 'RECORD', true).catch(() => {})
  await setPerm('FUNCTION', 'RECORD_UPDATE', false).catch(() => {})
  ws.close(); edge.kill()
}
const failed = results.filter(r => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} 통과, 캡처: ${OUT}`)
process.exit(failed ? 1 : 0)
