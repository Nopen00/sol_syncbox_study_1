// 설계서용 다이어그램 4개를 SVG(HTML)로 만들고 Edge headless로 PNG 저장
import { writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const DIR = process.argv[2]
const OUT = process.argv[3]
mkdirSync(OUT, { recursive: true })
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const C = { ink: '#1d2330', muted: '#5d6675', line: '#9aa3b2', accent: '#1f5fae', fill: '#eef4fb', fill2: '#f4f6f8', warn: '#b42318' }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

const text = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size ?? 15}" font-weight="${o.bold ? 700 : 400}" fill="${o.color ?? C.ink}" text-anchor="${o.anchor ?? 'start'}">${esc(s)}</text>`
const rect = (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 8}" fill="${o.fill ?? '#fff'}" stroke="${o.stroke ?? C.line}" stroke-width="${o.sw ?? 1.5}" ${o.dash ? 'stroke-dasharray="6 4"' : ''}/>`
const arrow = (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.color ?? C.accent}" stroke-width="2" ${o.dash ? 'stroke-dasharray="6 4"' : ''} marker-end="url(#ah${o.color === C.warn ? 'r' : ''})"/>`
const defs = `<defs>
<marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.accent}"/></marker>
<marker id="ahr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.warn}"/></marker></defs>`
const page = (w, h, body) => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#fff}svg{display:block;font-family:"Malgun Gothic","Pretendard",sans-serif}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${body}</svg>`

// 제목 있는 박스 + 줄 목록
function box(x, y, w, title, lines, o = {}) {
  const h = o.h ?? 44 + lines.length * 24 + 8
  let s = rect(x, y, w, h, { fill: o.fill ?? '#fff', stroke: o.stroke, dash: o.dash })
  s += `<rect x="${x}" y="${y}" width="${w}" height="36" rx="8" fill="${o.head ?? C.fill}"/><rect x="${x}" y="${y + 26}" width="${w}" height="10" fill="${o.head ?? C.fill}"/>`
  s += rect(x, y, w, h, { fill: 'none', stroke: o.stroke, dash: o.dash })
  s += text(x + w / 2, y + 24, title, { bold: true, anchor: 'middle', size: 16 })
  lines.forEach((l, i) => { s += text(x + 14, y + 62 + i * 24, l, { size: 14, color: l.startsWith('·') ? C.muted : C.ink }) })
  return s
}

const diagrams = {}

// 1. 하드웨어 구성도
diagrams.hw = [1100, 430, [
  text(550, 34, '하드웨어 구성도', { bold: true, size: 20, anchor: 'middle' }),
  box(30, 70, 270, '접속 장치 (사용자 PC)', ['웹 브라우저 (Chrome·Edge)', '사용자·관리자 4개 계정', '· 화면: http://<웹앱 서버>:5173']),
  box(410, 70, 300, '웹앱 서버', ['프런트엔드: React 빌드 (Vite :5173)', '백엔드: Spring Boot :8080', 'JDK 17 (Java 17 기준 빌드)', '· /api 요청을 8080으로 프록시', '· master·history CSV 내장']),
  box(820, 70, 250, 'DB 서버 (강사 배정)', ['Ubuntu 24.04', 'MariaDB 10.11.14', '포트 3306', '· DB: facility_complaint']),
  arrow(300, 140, 408, 140), text(354, 128, 'HTTP', { size: 13, anchor: 'middle', color: C.accent }),
  text(354, 162, '세션 쿠키', { size: 12, anchor: 'middle', color: C.muted }),
  arrow(710, 140, 818, 140), text(764, 128, 'JDBC', { size: 13, anchor: 'middle', color: C.accent }),
  text(764, 162, 'TCP 3306', { size: 12, anchor: 'middle', color: C.muted }),
  rect(30, 300, 1040, 100, { fill: C.fill2, stroke: C.fill2 }),
  text(50, 330, '개발 환경 (현재)', { bold: true, size: 15 }),
  text(50, 356, 'Windows 11 PC 1대에서 브라우저·웹앱 서버·DB를 모두 실행. DB는 로컬 MySQL 8.0 (MariaDB 드라이버로 접속).', { size: 14 }),
  text(50, 380, 'MariaDB 서버를 배정받으면 .env의 DB_URL·DB_USER·DB_PASSWORD만 바꿔 전환한다 (코드 변경 없음).', { size: 14 }),
].join('')]

// 2. 소프트웨어 구성도
diagrams.sw = [1180, 620, [
  text(590, 34, '소프트웨어 구성도', { bold: true, size: 20, anchor: 'middle' }),
  box(30, 70, 330, '프런트엔드 · React + TypeScript', ['화면: 로그인, 기록 관리, 권한 관리,', '  메뉴 설정, 기준 시간 관리,', '  관리자 비교, 변경 이력', 'App.tsx: 해시 라우팅, 권한별 메뉴 표시', '  30초마다 /api/me로 권한 확인', 'api.ts: fetch, 401→로그인, 403→안내']),
  box(450, 70, 380, '백엔드 · Spring Boot 4.2 (Java 17)', ['AuthInterceptor: 로그인(401)·권한(403) 판정', '  @Perm(메뉴, 기능)으로 매 요청 확인', 'Controller: Auth · Complaint · Admin · Facility', 'PermissionService: 메뉴 활성→접근권→실행권', 'Repository: Spring Data JPA', '시작 시 적재: Facility·History·Seed Loader', '스케줄러: 5년 지난 기록 소프트 삭제(매일 03:00)']),
  box(920, 70, 230, 'DB · MariaDB', ['[기록]', 'facility', 'complaint', 'complaint_revision', '[권한]', 'role · app_user', 'menu · menu_function', 'role_permission', 'delegation', 'permission_audit']),
  arrow(360, 150, 448, 150), arrow(448, 190, 360, 190),
  text(404, 138, 'REST / JSON', { size: 12, anchor: 'middle', color: C.accent }), text(404, 212, '세션 쿠키', { size: 12, anchor: 'middle', color: C.muted }),
  arrow(830, 150, 918, 150), arrow(918, 190, 830, 190), text(874, 138, 'JPA / JDBC', { size: 12, anchor: 'middle', color: C.accent }),
  box(450, 420, 380, '파일 (CSV, UTF-8)', ['master.csv 26행 → facility (시작 시 반영)', 'history.csv 50,000행 → complaint (비어 있을 때 1회)', 'changes.csv ← 수정한 기록 최신 1행 (다운로드)'], { fill: C.fill2, dash: true }),
  arrow(640, 418, 640, 290, { dash: true }),
  box(30, 420, 330, '사용자·관리자', ['사용자: 기록 조회·등록', '일반·중간 관리자: 기록 관리 +', '  위임 범위 안에서 하위 역할 권한 관리', '최고관리자: 전체 메뉴, 위임 범위 설정'], { fill: C.fill2 }),
  arrow(195, 418, 195, 260),
  box(920, 420, 230, 'SYNCBOX (별도 실습)', ['history·master 등록', 'changes.csv 반영·재반영', 'REPORT 차트'], { fill: C.fill2, dash: true }),
  arrow(830, 500, 918, 500, { dash: true }),
].join('')]

// 3. 화면 흐름도
const scr = [['기록 관리', '조회·등록·수정·삭제·변경 CSV'], ['권한 관리', '하위 역할 권한표·위임 범위'], ['메뉴 설정', '이름·순서·활성'], ['기준 시간 관리', '시설별 기준(분)'], ['관리자 비교', '시설 유형별 초과율'], ['변경 이력', '기록 수정·권한 변경']]
diagrams.flow = [1100, 630, [
  text(550, 34, '화면 흐름도', { bold: true, size: 20, anchor: 'middle' }),
  box(30, 230, 160, '로그인', ['아이디·비밀번호']),
  box(270, 210, 200, '메뉴 목록', ['권한 있는 메뉴만 표시', '30초마다 권한 확인', '권한 새로고침 버튼']),
  ...scr.map(([t, d], i) => box(600, 60 + i * 82, 260, t, [d], { h: 74 })),
  arrow(190, 265, 268, 265),
  ...scr.map((_, i) => arrow(470, 265, 598, 97 + i * 82)),
  box(910, 220, 170, '권한 없음 안내', ['403 응답 또는', '권한이 사라진 메뉴'], { stroke: C.warn, head: '#fde8e6' }),
  ...scr.map((_, i) => arrow(860, 97 + i * 82, 908, 270, { color: C.warn, dash: true })),
  `<path d="M995,342 L995,590 L370,590 L370,322" fill="none" stroke="${C.warn}" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#ahr)"/>`,
  text(680, 582, '안내 후 메뉴 목록으로 이동', { size: 13, color: C.warn, anchor: 'middle' }),
  text(110, 340, '실패: 사유 표시', { size: 13, color: C.muted, anchor: 'middle' }),
].join('')]

// 4. ERD
const T = {
  facility: ['facility (시설 기준)', ['PK entity_id VARCHAR(20)', 'entity_name VARCHAR(50)', 'group_name VARCHAR(30)', 'threshold INT', 'unit VARCHAR(10)']],
  complaint: ['complaint (처리 기록)', ['PK record_id VARCHAR(30)', 'FK entity_id VARCHAR(20)', 'observed_at DATETIME(6)', 'value DECIMAL(12,2)', 'title VARCHAR(100) NULL', 'content VARCHAR(500) NULL', 'updated_at DATETIME(6) NULL', 'updated_by VARCHAR(50) NULL', 'deleted BIT(1)', 'origin VARCHAR(10)']],
  revision: ['complaint_revision (수정 이력)', ['PK id BIGINT', 'FK record_id VARCHAR(30)', 'observed_at · value', 'title · content', 'updated_at · updated_by']],
  app_user: ['app_user (계정)', ['PK login_id VARCHAR(30)', 'password_hash VARCHAR(100)', 'FK role_code VARCHAR(10)']],
  role: ['role (역할 4등급)', ['PK code VARCHAR(10)', 'name VARCHAR(20)', 'level INT']],
  role_permission: ['role_permission (권한)', ['PK id BIGINT', 'FK role_code VARCHAR(10)', 'kind (MENU/FUNCTION)', 'target VARCHAR(30)', 'UK (role_code, kind, target)']],
  menu: ['menu (메뉴)', ['PK code VARCHAR(20)', 'name VARCHAR(30)', 'display_order INT', 'active BIT(1)']],
  menu_function: ['menu_function (기능)', ['PK code VARCHAR(30)', 'FK menu_code VARCHAR(20)', 'name VARCHAR(30)', 'display_order INT']],
  delegation: ['delegation (위임 범위)', ['PK id BIGINT', 'FK role_code VARCHAR(10)', 'kind · target', 'UK (role_code, kind, target)']],
  audit: ['permission_audit (권한 변경 이력)', ['PK id BIGINT', 'actor_login_id', 'target_role_code', 'kind · target · action', 'changed_at', '· FK 없음 (이력 보존)']],
}
const W = 300, X = [30, 420, 810, 1200], hOf = k => 44 + T[k][1].length * 24 + 8
const P = { facility: [X[0], 70], complaint: [X[1], 70], revision: [X[2], 70], app_user: [X[0], 420], role: [X[1], 420], role_permission: [X[2], 420], menu: [X[0], 640], menu_function: [X[1], 640], delegation: [X[2], 640], audit: [X[3], 420] }
const erBox = k => {
  const [x, y] = P[k]
  let s = box(x, y, W, T[k][0], [])
  s = rect(x, y, W, hOf(k)) + `<rect x="${x}" y="${y}" width="${W}" height="36" rx="8" fill="${C.fill}"/><rect x="${x}" y="${y + 26}" width="${W}" height="10" fill="${C.fill}"/>` + rect(x, y, W, hOf(k), { fill: 'none' }) + text(x + W / 2, y + 24, T[k][0], { bold: true, anchor: 'middle', size: 15 })
  T[k][1].forEach((l, i) => {
    const key = l.match(/^(PK|FK|UK) /)?.[1]
    const yy = y + 62 + i * 24
    if (key) s += `<rect x="${x + 10}" y="${yy - 15}" width="28" height="19" rx="4" fill="${key === 'PK' ? '#1f5fae' : key === 'FK' ? '#1a7f4b' : '#7a5af5'}"/>` + text(x + 24, yy, key, { size: 11, bold: true, color: '#fff', anchor: 'middle' }) + text(x + 46, yy, l.slice(3), { size: 13.5 })
    else s += text(x + 14, yy, l, { size: 13.5, color: l.startsWith('·') ? C.muted : C.ink })
  })
  return s
}
const rel = (x1, y1, x2, y2, lab1 = '1', lab2 = 'N') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.ink}" stroke-width="1.6"/>` +
  text(x1 + (x2 > x1 ? 8 : x2 < x1 ? -8 : 8), y1 + (y2 > y1 ? 18 : y2 < y1 ? -6 : -6), lab1, { size: 13, bold: true, anchor: x2 < x1 ? 'end' : 'start' }) +
  text(x2 + (x2 > x1 ? -8 : x2 < x1 ? 8 : 8), y2 + (y2 > y1 ? -6 : y2 < y1 ? 18 : -6), lab2, { size: 13, bold: true, anchor: x2 > x1 ? 'end' : 'start' })
diagrams.erd = [1530, 830, [
  text(765, 34, 'DB 관계도 (ERD)', { bold: true, size: 20, anchor: 'middle' }),
  ...Object.keys(T).map(erBox),
  rel(X[0] + W, 120, X[1], 120),                 // facility 1:N complaint
  rel(X[1] + W, 120, X[2], 120),                 // complaint 1:N revision
  rel(X[1], 470, X[0] + W, 470),                 // role 1:N app_user
  rel(X[1] + W, 470, X[2], 470),                 // role 1:N role_permission
  `<path d="M${X[1] + W - 60},${420 + hOf('role')} L${X[1] + W - 60},600 L${X[2] + 60},600 L${X[2] + 60},640" fill="none" stroke="${C.ink}" stroke-width="1.6"/>`, // role 1:N delegation
  text(X[1] + W - 52, 420 + hOf('role') + 18, '1', { size: 13, bold: true }), text(X[2] + 68, 634, 'N', { size: 13, bold: true }),
  rel(X[0] + W, 690, X[1], 690),                 // menu 1:N menu_function
  rect(1200, 680, 300, 120, { fill: C.fill2, stroke: C.fill2 }),
  text(1215, 706, '범례', { bold: true, size: 14 }),
  text(1215, 730, 'PK 기본 키 · FK 외래 키 · UK 유일 키', { size: 13 }),
  text(1215, 754, '1 ─ N : 일대다 관계', { size: 13 }),
  text(1215, 778, 'role_permission.target은 menu 또는', { size: 13, color: C.muted }),
  text(1215, 798, 'menu_function 코드 (kind로 구분)', { size: 13, color: C.muted }),
].join('')]

for (const [name, [w, h, body]] of Object.entries(diagrams)) {
  const html = join(DIR, `${name}.html`)
  writeFileSync(html, page(w, h, body))
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${w},${h}`,
    `--screenshot=${join(OUT, name + '.png')}`, 'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore' })
  console.log(name, w, h)
}
