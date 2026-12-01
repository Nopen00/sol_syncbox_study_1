// 요구사항 정의서 · 분석·설계서 Word 생성
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle, AlignmentType,
  VerticalAlign, HeadingLevel, ImageRun, PageOrientation, LevelFormat, Footer, PageNumber, PageBreak,
} = require('docx');

const ROOT = 'C:/Users/Nopen/Desktop/LLTTYY/soldesk/sync_project/1/공공시설 민원';
const OUT = ROOT + '/docs';
const IMG = ROOT + '/docs/설계도';
const F = 'Malgun Gothic';
const MONO = 'Consolas';
const PORTRAIT = { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1300, left: 1300, right: 1300 } };
const CW = 11906 - 2600; // 본문 폭 9306 DXA
const LAND = { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE }, margin: { top: 1100, bottom: 1100, left: 1100, right: 1100 } };
const LCW = 16838 - 2200;

// ---------- 기본 요소 ----------
const runs = (t, o = {}) => String(t).split(/(\*\*.*?\*\*|`[^`]+`)/).filter(Boolean).map(s =>
  s.startsWith('**') ? new TextRun({ text: s.slice(2, -2), bold: true, font: F, size: o.size ?? 21, color: o.color })
    : s.startsWith('`') ? new TextRun({ text: s.slice(1, -1), font: MONO, size: (o.size ?? 21) - 2, color: '1F5FAE' })
      : new TextRun({ text: s, font: F, size: o.size ?? 21, color: o.color, bold: o.bold }));
const p = (t, o = {}) => new Paragraph({ spacing: { after: o.after ?? 100, line: 300 }, alignment: o.align, children: runs(t, o) });
const h1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t, font: F })] });
const h2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t, font: F })] });
const h3 = t => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: t, font: F })] });
const li = (t, level = 0) => new Paragraph({ numbering: { reference: 'bullets', level }, spacing: { after: 60, line: 290 }, children: runs(t) });
const note = t => p(t, { size: 19, color: '5D6675' });
const brk = () => new Paragraph({ children: [new PageBreak()] });

const bd = { style: BorderStyle.SINGLE, size: 4, color: 'A6ADB8' };
const borders = { top: bd, bottom: bd, left: bd, right: bd };
const cellParas = (t, o) => String(t ?? '').split('\n').map(line => new Paragraph({ spacing: { after: 20, line: 270 }, alignment: o.align, children: runs(line, o) }));
function table(headers, rows, widths, o = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const size = o.size ?? 18;
  const mk = (t, w, extra = {}, co = {}) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.CENTER,
    margins: { top: 60, bottom: 60, left: 100, right: 100 }, children: cellParas(t, { size, ...co }), ...extra,
  });
  const head = new TableRow({ tableHeader: true, children: headers.map((h, i) => mk(h, widths[i], { shading: { type: ShadingType.CLEAR, fill: 'DCE6F4' } }, { bold: true, align: AlignmentType.CENTER })) });
  const body = rows.map(r => new TableRow({ cantSplit: true, children: r.map((c, i) => mk(c, widths[i], o.firstCol && i === 0 ? { shading: { type: ShadingType.CLEAR, fill: 'F3F5F8' } } : {}, { align: o.center?.includes(i) ? AlignmentType.CENTER : undefined })) }));
  return [new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, rows: [head, ...body] }), p('', { after: 120 })];
}
function image(file, wpx, hpx, maxW) {
  const w = Math.min(maxW, wpx), h = Math.round(hpx * w / wpx);
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(IMG, file)), transformation: { width: w, height: h } })] });
}
const code = text => text.replace(/\r/g, '').split('\n').map(line => new Paragraph({
  spacing: { after: 0, line: 240 }, shading: { type: ShadingType.CLEAR, fill: 'F4F6F8' },
  children: [new TextRun({ text: line || ' ', font: MONO, size: 15 })],
}));

function cover(title, sub, info) {
  return [
    new Paragraph({ spacing: { before: 2400, after: 200 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: '공공시설 민원 처리', font: F, size: 30, color: '5D6675' })] }),
    new Paragraph({ spacing: { after: 200 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: title, font: F, size: 52, bold: true })] }),
    new Paragraph({ spacing: { after: 1600 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: sub, font: F, size: 24, color: '5D6675' })] }),
    ...table(['항목', '내용'], info, [2200, 5800], { firstCol: true, size: 20 }),
    brk(),
  ];
}

function makeDoc(sections) {
  return new Document({
    creator: '공공시설 민원 처리',
    styles: {
      default: { document: { run: { font: F, size: 21 } } },
      paragraphStyles: [
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: F, size: 32, bold: true, color: '1F3A68' }, paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: F, size: 26, bold: true, color: '1F5FAE' }, paragraph: { spacing: { before: 260, after: 120 }, keepNext: true, outlineLevel: 1 } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: F, size: 22, bold: true }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 2 } },
      ],
    },
    numbering: { config: [{ reference: 'bullets', levels: [
      { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 240 } } } },
      { level: 1, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 800, hanging: 240 } } } },
    ] }] },
    sections: sections.map(s => ({
      properties: { page: s.page ?? PORTRAIT },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: F, size: 18, color: '888888' })] })] }) },
      children: s.children,
    })),
  });
}

const INFO = (name) => [
  ['문서명', name], ['프로젝트', '공공시설 민원 처리 (시설 유형별 처리 기준 초과율 비교 웹앱)'], ['버전', '1.0'], ['작성일', '2026-12-01'], ['작성자', '이태용'],
  ['근거 문서', '개발_요구사항.md, 관리자_기능_요구사항.md, 개인_실행_안내.md,\n요구사항_확인_질의서.md (1~3차 고객 답변)'],
];

// =====================================================================
// 1. 요구사항 정의서
// =====================================================================
const req = [
  ...cover('요구사항 정의서', '고객 질문 · 사용자·관리자 업무 · 개발 범위', INFO('요구사항 정의서')),

  h1('1. 고객 질문'),
  new Paragraph({ spacing: { after: 160, line: 300 }, indent: { left: 300 }, shading: { type: ShadingType.CLEAR, fill: 'EEF4FB' },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: '1F5FAE', space: 8 } },
    children: [new TextRun({ text: '고객 요청  ', font: F, size: 19, bold: true, color: '1F5FAE' }), ...runs('도서관이나 주민센터에서 처리한 민원 중 **어느 시설 유형에서 처리가 자주 늦어지는지** 알고 싶습니다. 시설 유형별로 처리 결과를 비교해 주세요.')] }),
  p('고객이 웹앱과 데이터로 확인하고 싶은 것은 "**처리 지연이 가장 자주 일어나는 시설 유형**"이다. 이를 위해 아래와 같이 기록 단위와 지표를 정한다.'),
  ...table(['항목', '정의'], [
    ['기록 한 행', '처리가 완료된 민원 1건 (`record_id`로 식별, 수정해도 ID 불변)'],
    ['입력 항목', '시설 · 처리 완료 시각 · 처리 소요시간(분) · 민원 제목(100자) · 민원 내용(500자)'],
    ['비교 기준', '시설별 처리 기준 시간(분). 제공 데이터는 전 시설 120분, 최고관리자가 변경 가능'],
    ['비교 단위', '시설 유형 5종: 도서관 · 체육관 · 공원 · 문화센터 · 주민센터 (각 5곳)'],
    ['핵심 지표', '**처리 기준 초과율 = 초과 건수 ÷ 유효 건수 × 100** (소수 둘째 자리, 유효 0건이면 빈 값)'],
    ['유효 건수', '삭제되지 않았고 소요시간이 **0분보다 큰** 처리 완료 건 (0분 이하는 저장·표시하되 집계 제외)'],
    ['초과', '소요시간 **>** 시설별 기준 시간 (같으면 초과 아님). 판정은 조회할 때 현재 기준으로 계산'],
    ['보조 지표', '유효·초과 건수, 평균 소요시간, 하루(1,440분) 초과 건수'],
    ['검산 구간', '`CHECK01` 10건(경계값 120분·0분 포함)은 앱에서는 보이고, SYNCBOX 고객 지표에서는 제외'],
  ], [2100, 7206], { firstCol: true }),
  h2('제공 데이터'),
  ...table(['파일', '내용', '사용'], [
    ['master.csv', '26행 (시설 25곳 + 검산 구간 1행)', '앱 시설 목록·기준 시간, SYNCBOX 기준 목록'],
    ['history.csv', '50,000행 (2026-08-01 ~ 2026-11-01)', '앱 DB에 적재해 조회·수정, SYNCBOX 기본 마트'],
    ['changes.csv', '앱에서 수정한 기록의 최신 1행', '앱에서 내려받아 SYNCBOX에 반영'],
  ], [1800, 3900, 3606]),

  h1('2. 사용자·관리자의 업무'),
  h2('2.1 역할별 업무'),
  ...table(['역할', '계정', '주요 업무'], [
    ['사용자', 'user', '민원 처리 완료 기록 조회·등록'],
    ['일반 관리자', 'admin', '기록 조회·등록·수정, 관리자 비교 조회\n위임받은 범위에서 **사용자** 역할의 메뉴·기능 권한 부여·해제'],
    ['중간관리자', 'mid', '기록 조회·등록·수정·삭제, 변경 CSV 다운로드, 관리자 비교 조회\n위임받은 범위에서 **일반 관리자·사용자**의 권한 부여·해제'],
    ['최고관리자', 'super', '모든 활성 메뉴·기능 사용\n모든 하위 역할 권한 부여·해제, 중간·일반 관리자의 **위임 범위 설정**\n메뉴 설정, 시설별 기준 시간 변경, 변경 이력 조회'],
  ], [1600, 1000, 6706], { firstCol: true }),
  note('역할별 계정 1개, 회원가입 없음, 권한은 역할 단위로만 설정(개인 예외 없음). 위 권한은 초기값이며 권한 관리 화면에서 바꿀 수 있다.'),
  h2('2.2 화면별 업무'),
  ...table(['화면', '수행 업무', '기본 사용 역할'], [
    ['로그인', '아이디·비밀번호로 로그인, 실패 사유 표시', '전체'],
    ['메뉴 목록', '권한 있는 메뉴만 표시, 30초마다·수동 새로고침으로 권한 다시 확인', '전체'],
    ['기록 관리', '시설 유형·기간으로 조회(페이지), 등록(입력 오류 사유 표시), 완료 시각·제목·내용 수정, 소프트 삭제, 변경 CSV 다운로드\n접수 시각·초과 판정(초과/기준 내/집계 제외) 표시', '전체 (기능은 권한별)'],
    ['권한 관리', '하위 역할의 메뉴 접근권·기능 실행권 부여·해제, 위임 범위 설정(최고관리자)', '최고·중간·일반 관리자'],
    ['메뉴 설정', '메뉴 이름·순서·활성 변경', '최고관리자'],
    ['기준 시간 관리', '시설별 처리 기준 시간(분) 변경, 기존 기록 판정에 즉시 반영', '최고관리자'],
    ['관리자 비교', '시설 유형별 유효·초과 건수, 초과율, 평균 소요시간, 하루 초과 건수', '최고·중간·일반 관리자'],
    ['변경 이력', '기록 수정 이력, 권한·위임 변경 이력 (최근 200건)', '최고관리자'],
  ], [1700, 5306, 2300], { firstCol: true }),

  h1('3. 기능 요구사항'),
  ...table(['ID', '기능', '요구사항', '근거'], [
    ['FR-01', '로그인', '역할별 계정 1개, 비밀번호 해시 저장, 세션 로그인·로그아웃. 실패 시 사유 표시', 'D5'],
    ['FR-02', '데이터 적재', 'master.csv 26행과 history.csv 50,000행을 앱 DB에 적재. 재시작해도 중복 적재 없음', 'B1'],
    ['FR-03', '기록 조회', '시설 유형·기간 필터, 최신순 페이지 조회. 접수 시각(= 완료 시각 − 소요시간)과 초과 판정 표시. 삭제 기록 제외', 'A3, B5, F1'],
    ['FR-04', '기록 등록', '시설·완료 시각·소요시간(분, 소수 둘째 자리)·제목(100자)·내용(500자). ID는 시스템 생성(`APP-000001`). 완료 시각은 미래 불가·5년 이내. 오류 시 항목별 사유 표시(시설·기간·필수값·숫자·글자 수)', 'A4~A6, B2, B6, F2'],
    ['FR-05', '기록 수정', '완료 시각·제목·내용만 수정(시설 불가). 접수 시각은 고정하고 소요시간을 다시 계산. 수정 시각·수정자 저장, ID 불변, 재시작 후에도 조회', 'B3, F1, F13'],
    ['FR-06', '기록 삭제', '소프트 삭제(상태값). 삭제 기록은 조회·집계·CSV 제외, 복구 없음', 'B4, F4'],
    ['FR-07', '수정 이력', '수정할 때마다 수정 후 값·수정 시각·수정자 저장', 'B7'],
    ['FR-08', '변경 CSV', '수정한 기록(앱 등록분 + history)의 최신 1행씩 누적 전체 다운로드. 헤더 `record_id,entity_id,observed_at,value,updated_at`, UTF-8, 한국시간 ISO 8601. 0건이면 "데이터가 없습니다." 알림', 'C1~C4, F7'],
    ['FR-09', '오래된 기록 정리', '5년보다 오래된 기록을 시작 시와 매일 자동 소프트 삭제', 'F12'],
    ['FR-10', '권한 판정', '모든 요청을 서버에서 로그인 → 메뉴 활성 → 메뉴 접근권 → 기능 실행권 순으로 판정. 거부 시 HTTP 403, 미등록 권한은 차단', '관리자_기능, D1, F5'],
    ['FR-11', '권한 부여·해제', '하위 역할에만, 위임받은 범위 안에서만 부여·해제. 위임 밖·동급·상위 역할 변경은 서버에서 거부. 한 기능 해제가 다른 기능에 영향 없음', 'G1'],
    ['FR-12', '위임 범위 설정', '최고관리자만 중간·일반 관리자의 위임 범위를 설정', 'D2, F5'],
    ['FR-13', '권한 변경 이력', '부여·해제·위임 변경을 누가·언제·무엇을 남김', 'D8'],
    ['FR-14', '권한 자동 반영', '열린 화면이 30초마다 권한을 다시 확인, 수동 새로고침 버튼 제공. 권한이 사라지면 "권한 없음" 안내 후 메뉴 목록으로 이동', 'D9, D10, F11'],
    ['FR-15', '메뉴 설정', '메뉴 이름·순서·활성 저장, 저장 후 유지. 비활성 메뉴는 숨김·차단. 권한 관리·메뉴 설정 메뉴는 비활성화 불가', 'D4, F6'],
    ['FR-16', '기준 시간 관리', '최고관리자가 시설별 기준 시간(분, 1 이상) 변경. 기존 기록 판정도 새 기준으로 계산', 'A7, F3'],
    ['FR-17', '관리자 비교', '시설 유형별 유효·초과 건수, 초과율, 평균 소요시간, 하루 초과 건수', 'A8, E4, F8, F9'],
    ['FR-18', '변경 이력 조회', '기록 수정 이력·권한 변경 이력 조회(최고관리자)', 'F10'],
  ], [900, 1500, 5906, 1000], { center: [0] }),

  h1('4. 비기능 요구사항'),
  ...table(['구분', '요구사항'], [
    ['보안', '권한은 서버에서 매 요청 판정(화면 숨김은 보조). 비밀번호는 BCrypt 해시 저장. 로그인 시 세션 ID 교체, 세션 쿠키 SameSite=Strict\n접속 정보·비밀번호는 `.env`에만 두고 소스·README·제출물에서 제외'],
    ['데이터 형식', 'ID는 문자열. 시각은 한국시간 ISO 8601 (`2026-11-01T13:00:00.000+09:00`). CSV는 UTF-8'],
    ['데이터 보존', '수정값·설정은 앱을 다시 시작해도 유지. 삭제는 소프트 삭제'],
    ['실행 환경', 'Java 17 + Spring Boot, React + TypeScript(고객 요구), MariaDB(배정 전에는 로컬 MySQL로 개발)'],
    ['운영 전제', '서버 1대, 소규모 사용(역할별 계정 1개). 50,000행 기준으로 확인, 목록은 페이지 단위 조회'],
    ['사용성', '입력 오류는 항목별로 사유 표시. 권한 없는 메뉴·버튼은 숨김'],
  ], [1700, 7606], { firstCol: true }),

  h1('5. 4등급 권한 초기값'),
  p('○ 허용, - 차단. 최고관리자는 권한 행 없이 활성 메뉴 전부 허용. 아래는 초기값이며 권한 관리 화면에서 바꿀 수 있다.'),
  ...table(['메뉴 · 기능', '최고관리자', '중간관리자', '일반 관리자', '사용자'], [
    ['**기록 관리** (메뉴 접근)', '○', '○', '○', '○'], ['  조회', '○', '○', '○', '○'], ['  등록', '○', '○', '○', '○'],
    ['  수정', '○', '○', '○', '-'], ['  삭제', '○', '○', '-', '-'], ['  변경 CSV 다운로드', '○', '○', '-', '-'],
    ['**권한 관리** (메뉴 접근)', '○', '○', '○', '-'], ['  메뉴·기능 권한 부여/해제', '○', '○', '○', '-'],
    ['**메뉴 설정**', '○', '-', '-', '-'], ['**기준 시간 관리**', '○', '-', '-', '-'],
    ['**관리자 비교**', '○', '○', '○', '-'], ['**변경 이력**', '○', '-', '-', '-'],
  ], [3306, 1500, 1500, 1500, 1500], { center: [1, 2, 3, 4] }),
  p('초기 위임 범위: 중간관리자 = 기록 관리 메뉴와 그 기능 전부, 일반 관리자 = 기록 관리 메뉴와 수정 기능.'),

  h1('6. 개발 범위'),
  h2('6.1 이번 개발에 포함'),
  li('기록 조회·등록·수정·소프트 삭제, 입력 오류 사유 표시, 수정 이력'),
  li('changes.csv 다운로드, master·history 적재, 5년 지난 기록 자동 정리'),
  li('4등급 로그인, 메뉴 접근권·기능 실행권 판정(서버 403), 권한 부여·해제, 위임 범위, 권한 변경 이력, 30초 권한 자동 확인'),
  li('메뉴 설정, 기준 시간 관리, 관리자 비교 화면(고객 요청으로 시연 범위 포함), 변경 이력 화면'),
  li('SYNCBOX 실습: LIBRARY 등록, 기본 마트, changes.csv 반영·재반영, 출력 Pin, REPORT 차트 1개 (앱 외부 작업)'),
  h2('6.2 이번 개발에서 제외'),
  ...table(['제외 항목', '사유'], [
    ['회원가입, 민원인 관리', '고객 답변(D5, B6): 역할별 계정 1개, 민원인 구분 없음'],
    ['사용자 개인별 예외 권한', '고객 답변(D6): 역할 단위만'],
    ['삭제 기록 복구', '고객 답변(F4): 복구 없음'],
    ['외부 배포, REPORT 게시', '고객 답변(E4): 시연 평가 제외'],
    ['서버 여러 대 운영, 대량 트래픽 대응', '소규모 사용 전제. ID 채번·세션은 서버 1대 기준'],
    ['로그인 시도 횟수 제한, HTTPS', '실습 범위 밖. 배포 시 리버스 프록시 등에서 처리'],
  ], [3300, 6006], { firstCol: true }),

  h1('7. 요구사항 확인 이력'),
  p('애매한 요구는 임의로 정하지 않고 고객에게 질의해 확정했다. 질문·답변 원문은 `요구사항_확인_질의서.md`와 `질문지/` 폴더에 있다.'),
  ...table(['차수', '질문 수', '결과'], [
    ['1차', '33개 (필수·중요·참고)', '17개 확정, 16개는 답변 간 충돌·모호로 2차 질문'],
    ['2차', '13개 (F1~F13)', '12개 확정, F5②는 관리자 기능 검수 기준과 충돌해 3차 질문'],
    ['3차', '1개 (G1)', '검수 기준대로 확정 (위임 범위 안에서 하위 역할 부여·해제)'],
  ], [1200, 2800, 5306], { center: [0] }),
  p('**모든 질문 확정, 미확정 항목 없음.**'),
];

// =====================================================================
// 2. 분석·설계서
// =====================================================================
const COL = (name, type, nul, key, desc) => [name, type, nul, key, desc];
const TD = [
  ['facility · 시설 기준', 'master.csv 26행. 시작할 때 CSV 값으로 반영', [
    COL('entity_id', 'VARCHAR(20)', 'N', 'PK', '시설 ID (T5-E01 ~ T5-E25, CHECK01)'), COL('entity_name', 'VARCHAR(50)', 'N', '', '시설 이름'),
    COL('group_name', 'VARCHAR(30)', 'N', '', '시설 유형 (비교 단위)'), COL('threshold', 'INT', 'N', '', '처리 기준 시간(분), 1 이상'), COL('unit', 'VARCHAR(10)', 'N', '', '단위 (분)')]],
  ['complaint · 민원 처리 기록', 'history.csv 50,000행 + 앱 등록', [
    COL('record_id', 'VARCHAR(30)', 'N', 'PK', '기록 ID. history는 CSV 값, 앱은 APP-000001. 수정해도 불변'),
    COL('entity_id', 'VARCHAR(20)', 'N', 'FK', 'facility.entity_id. 등록 후 변경 불가'),
    COL('observed_at', 'DATETIME(6)', 'N', '', '처리 완료 시각 (KST)'), COL('value', 'DECIMAL(12,2)', 'N', '', '처리 소요시간(분). 접수 시각 = observed_at − value'),
    COL('title', 'VARCHAR(100)', 'Y', '', '민원 제목 (앱 등록 시 필수)'), COL('content', 'VARCHAR(500)', 'Y', '', '민원 내용 (앱 등록 시 필수)'),
    COL('updated_at', 'DATETIME(6)', 'Y', '', '최근 수정 시각. 앱 등록 후 미수정이면 NULL'), COL('updated_by', 'VARCHAR(50)', 'Y', '', '최근 수정자'),
    COL('deleted', 'BIT(1)', 'N', '', '소프트 삭제 여부'), COL('origin', 'VARCHAR(10)', 'N', '', 'HISTORY / APP')]],
  ['complaint_revision · 기록 수정 이력', '수정할 때마다 수정 후 값 1행. 존재하면 changes.csv 대상', [
    COL('id', 'BIGINT', 'N', 'PK', '자동 증가'), COL('record_id', 'VARCHAR(30)', 'N', 'FK', 'complaint.record_id (인덱스)'),
    COL('observed_at', 'DATETIME(6)', 'N', '', '수정 후 완료 시각'), COL('value', 'DECIMAL(12,2)', 'N', '', '수정 후 소요시간'),
    COL('title', 'VARCHAR(100)', 'Y', '', ''), COL('content', 'VARCHAR(500)', 'Y', '', ''),
    COL('updated_at', 'DATETIME(6)', 'N', '', '수정 시각'), COL('updated_by', 'VARCHAR(50)', 'N', '', '수정자')]],
  ['role · 역할', '4등급', [
    COL('code', 'VARCHAR(10)', 'N', 'PK', 'SUPER / MID / ADMIN / USER'), COL('name', 'VARCHAR(20)', 'N', '', '표시 이름'),
    COL('level', 'INT', 'N', '', '1=최고관리자 … 4=사용자 (클수록 하위)')]],
  ['app_user · 계정', '역할별 1개', [
    COL('login_id', 'VARCHAR(30)', 'N', 'PK', 'super / mid / admin / user'), COL('password_hash', 'VARCHAR(100)', 'N', '', 'BCrypt 해시'),
    COL('role_code', 'VARCHAR(10)', 'N', 'FK', 'role.code')]],
  ['menu · 메뉴', '6개', [
    COL('code', 'VARCHAR(20)', 'N', 'PK', 'RECORD, PERMISSION, MENU, THRESHOLD, COMPARE, AUDIT'), COL('name', 'VARCHAR(30)', 'N', '', '표시 이름'),
    COL('display_order', 'INT', 'N', '', '표시 순서'), COL('active', 'BIT(1)', 'N', '', '비활성이면 최고관리자도 차단')]],
  ['menu_function · 메뉴별 기능', '6개', [
    COL('code', 'VARCHAR(30)', 'N', 'PK', 'RECORD_VIEW/CREATE/UPDATE/DELETE/CSV, PERMISSION_GRANT'), COL('menu_code', 'VARCHAR(20)', 'N', 'FK', 'menu.code'),
    COL('name', 'VARCHAR(30)', 'N', '', '표시 이름'), COL('display_order', 'INT', 'N', '', '표시 순서')]],
  ['role_permission · 역할별 권한', '행이 없으면 차단. UK(role_code, kind, target)', [
    COL('id', 'BIGINT', 'N', 'PK', '자동 증가'), COL('role_code', 'VARCHAR(10)', 'N', 'FK·UK', 'role.code'),
    COL('kind', 'VARCHAR(10)', 'N', 'UK', 'MENU(메뉴 접근권) / FUNCTION(기능 실행권)'), COL('target', 'VARCHAR(30)', 'N', 'UK', 'menu.code 또는 menu_function.code')]],
  ['delegation · 위임 범위', '최고관리자가 설정. UK(role_code, kind, target)', [
    COL('id', 'BIGINT', 'N', 'PK', '자동 증가'), COL('role_code', 'VARCHAR(10)', 'N', 'FK·UK', 'MID / ADMIN'),
    COL('kind', 'VARCHAR(10)', 'N', 'UK', 'MENU / FUNCTION'), COL('target', 'VARCHAR(30)', 'N', 'UK', '위임한 메뉴·기능 코드')]],
  ['permission_audit · 권한 변경 이력', '이력 보존을 위해 FK 없음', [
    COL('id', 'BIGINT', 'N', 'PK', '자동 증가'), COL('actor_login_id', 'VARCHAR(30)', 'N', '', '변경한 관리자'),
    COL('target_role_code', 'VARCHAR(10)', 'N', '', '대상 역할'), COL('kind', 'VARCHAR(10)', 'N', '', 'MENU / FUNCTION'),
    COL('target', 'VARCHAR(30)', 'N', '', '항목 코드'), COL('action', 'VARCHAR(10)', 'N', '', 'GRANT / REVOKE / DELEGATE / UNDELEGATE'),
    COL('changed_at', 'DATETIME(6)', 'N', '', '변경 시각')]],
];

const API = [
  ['A-01', 'POST', '/api/login', '-', '로그인', '{loginId, password}', '200 {loginId}', '401'],
  ['A-02', 'POST', '/api/logout', '-', '로그아웃(세션 무효화)', '-', '200', '-'],
  ['A-03', 'GET', '/api/me', '로그인', '내 역할·사용 가능 메뉴·기능', '-', '200 {loginId, roleCode, roleName, menus[{code, name, order, functions[]}]}', '401'],
  ['A-04', 'GET', '/api/facilities', '로그인', '시설 목록', '-', '200 [{entityId, entityName, groupName, threshold, unit}]', '401'],
  ['R-01', 'GET', '/api/complaints', '기록 관리·조회', '기록 목록 (최신순)', 'query: groupName, from, to (yyyy-MM-dd), page, size(≤100)', '200 {content[Row], page, size, totalElements, totalPages}', '401·403'],
  ['R-02', 'POST', '/api/complaints', '기록 관리·등록', '기록 등록', '{entityId, observedAt, value, title, content}', '200 Row', '400 {message, errors{필드: 사유}}'],
  ['R-03', 'PUT', '/api/complaints/{id}', '기록 관리·수정', '완료 시각·제목·내용 수정, 소요시간 재계산, 이력 저장', '{observedAt, title, content}', '200 Row', '400·404'],
  ['R-04', 'DELETE', '/api/complaints/{id}', '기록 관리·삭제', '소프트 삭제', '-', '204', '404'],
  ['R-05', 'GET', '/api/complaints/changes.csv', '기록 관리·변경 CSV', '수정한 기록 최신 1행씩', '-', '200 text/csv (UTF-8, 첨부 changes.csv)\n0건이면 204', '403'],
  ['M-01', 'GET', '/api/admin/permissions', '권한 관리', '하위 역할 권한표·위임 범위·내가 관리할 수 있는 항목', '-', '200 {menus[], roles[{code, level, granted[], delegated[]}], manageable[], canDelegate}', '403'],
  ['M-02', 'PUT', '/api/admin/permissions', '권한 관리·부여/해제', '하위 역할 권한 부여·해제 (위임 범위 안)', '{roleCode, kind, target, granted}', '200 {changed}', '400·403'],
  ['M-03', 'PUT', '/api/admin/delegations', '권한 관리·부여/해제 + 최고관리자', '중간·일반 관리자 위임 범위 설정', '{roleCode, kind, target, granted}', '200 {changed}', '400·403'],
  ['M-04', 'GET', '/api/admin/menus', '메뉴 설정', '메뉴 목록', '-', '200 [{code, name, order, active}]', '403'],
  ['M-05', 'PUT', '/api/admin/menus/{code}', '메뉴 설정', '이름(1~30자)·순서(≥1)·활성 변경', '{name, order, active}', '200 {changed}', '400·403·404'],
  ['M-06', 'PUT', '/api/admin/facilities/{id}/threshold', '기준 시간 관리', '시설별 기준 시간(분) 변경', '{threshold}', '200 {changed}', '400·403·404'],
  ['M-07', 'GET', '/api/admin/compare', '관리자 비교', '시설 유형별 집계', '-', '200 [{groupName, validCount, exceededCount, exceedRate, avgMinutes, overDayCount}]', '403'],
  ['M-08', 'GET', '/api/admin/history', '변경 이력', '기록 수정 이력·권한 변경 이력 최근 200건', '-', '200 {revisions[], permissionChanges[]}', '403'],
];

const design = [
  ...cover('분석·설계서', '구성도 · API 명세 · DB 설계 · DDL/DML', INFO('분석·설계서')),

  h1('1. 하드웨어 구성도'),
  image('hw.png', 1100, 430, 620),
  ...table(['구분', '사양', '역할'], [
    ['접속 장치', '사용자 PC, 웹 브라우저(Chrome·Edge)', '사용자·관리자 화면 사용'],
    ['웹앱 서버', 'JDK 17, Node.js(프런트 빌드·개발 서버)\nSpring Boot :8080, Vite :5173', '화면 제공, REST API, 권한 판정, CSV 적재·다운로드'],
    ['DB 서버 (배정 예정)', 'Ubuntu 24.04, **MariaDB 10.11.14**, 포트 3306', '기록·권한 데이터 저장 (DB: facility_complaint)'],
    ['개발 환경 (현재)', 'Windows 11 PC 1대, 로컬 MySQL 8.0', '세 역할을 한 PC에서 실행. 배정 후 `.env` 접속 정보만 교체'],
  ], [1900, 3700, 3706], { firstCol: true }),

  h1('2. 소프트웨어 구성도'),
  image('sw.png', 1180, 620, 620),
  ...table(['계층', '구성 요소', '역할'], [
    ['프런트엔드', 'React 19 + TypeScript + Vite\nApp.tsx, pages/(Records, Permissions, Admin), api.ts', '해시 라우팅, 권한별 메뉴·버튼 표시, 30초 권한 확인, 401→로그인·403→안내 후 메뉴 목록'],
    ['API 진입', 'AuthInterceptor + @Perm(menu, function)', '모든 /api 요청의 로그인(401)·권한(403) 판정. 매 요청 DB에서 사용자·권한을 다시 읽음'],
    ['컨트롤러', 'AuthController, ComplaintController, AdminController, FacilityController', 'API 처리, 입력 검증(항목별 오류 사유), 응답 생성'],
    ['서비스', 'PermissionService', '메뉴 활성 → 메뉴 접근권 → 기능 실행권 판정, 최고관리자 처리'],
    ['데이터 접근', 'Spring Data JPA Repository, JdbcTemplate(대량 적재)', 'DB 조회·저장, 시설 유형별 집계 쿼리'],
    ['시작·배치', 'FacilityLoader, HistoryLoader, SeedLoader, @Scheduled', 'CSV 적재(1,000행 단위 다중 INSERT), 초기 권한·계정, 5년 지난 기록 정리(시작 시·매일 03:00)'],
    ['DB', 'MariaDB 10.11 (테이블 10개)', '기록·수정 이력·시설 기준, 역할·계정·메뉴·권한·위임·권한 이력'],
  ], [1500, 3600, 4206], { firstCol: true }),

  h1('3. 화면 흐름'),
  image('flow.png', 1100, 630, 620),
  ...table(['화면', '주소', '사용 API'], [
    ['로그인', '첫 화면', 'A-01'], ['메뉴 목록', '#/', 'A-03 (30초마다)'], ['기록 관리', '#/RECORD', 'A-04, R-01 ~ R-05'],
    ['권한 관리', '#/PERMISSION', 'M-01 ~ M-03'], ['메뉴 설정', '#/MENU', 'M-04, M-05'], ['기준 시간 관리', '#/THRESHOLD', 'A-04, M-06'],
    ['관리자 비교', '#/COMPARE', 'M-07'], ['변경 이력', '#/AUDIT', 'M-08'],
  ], [2400, 2400, 4506]),

  h1('4. API 명세서'),
  h2('4.1 공통 규칙'),
  li('형식: JSON (UTF-8). CSV 다운로드만 text/csv. 인증: 로그인 후 세션 쿠키(JSESSIONID, HttpOnly, SameSite=Strict)'),
  li('권한 판정: 모든 `/api` 요청을 서버에서 **로그인 → 메뉴 활성 → 메뉴 접근권 → 기능 실행권** 순으로 판정'),
  li('오류 응답: `{"message": "..."}`. 입력 오류(400)는 `{"message", "errors": {"필드": "사유"}}`'),
  li('상태 코드: 200 성공, 204 내용 없음, 400 입력 오류, 401 미로그인, 403 권한 없음, 404 대상 없음'),
  li('시각: 한국시간 ISO 8601 `2026-11-01T13:00:00.000+09:00`. 소요시간(value)은 문자열 숫자(예: "135.05")'),
  li('Row(기록 1건): recordId, entityId, entityName, groupName, threshold, receivedAt(접수 시각), observedAt, value, valid(유효), exceeded(초과), title, content, updatedAt, updatedBy, origin'),
  h2('4.2 API 목록'),
  ...table(['ID', '메서드', '경로', '필요 권한', '설명'], API.map(a => [a[0], a[1], a[2], a[3], a[4]]), [800, 900, 3000, 1900, 2706], { size: 17, center: [0, 1] }),
  h2('4.3 요청·응답'),
  ...table(['ID', '요청', '성공 응답', '오류'], API.map(a => [a[0], a[5], a[6], a[7]]), [800, 3000, 3906, 1600], { size: 17, center: [0] }),
  h2('4.4 예시'),
  h3('R-02 기록 등록'),
  ...code(`POST /api/complaints
{"entityId":"T5-E01","observedAt":"2026-11-30T14:00:00.000+09:00","value":"135.5","title":"열람실 냉방 고장","content":"2층 열람실 에어컨 작동 안 함"}

200 {"recordId":"APP-000001","entityId":"T5-E01","entityName":"시설 01","groupName":"도서관","threshold":120,
     "receivedAt":"2026-11-30T11:44:30.000+09:00","observedAt":"2026-11-30T14:00:00.000+09:00","value":"135.5",
     "valid":true,"exceeded":true,"title":"열람실 냉방 고장", ... ,"updatedAt":null,"origin":"APP"}
400 {"message":"입력값을 확인하세요.","errors":{"observedAt":"처리 완료 시각은 미래일 수 없습니다."}}`),
  p(''),
  h3('M-02 권한 부여·해제'),
  ...code(`PUT /api/admin/permissions
{"roleCode":"USER","kind":"FUNCTION","target":"RECORD_UPDATE","granted":true}

200 {"changed":true}
403 {"message":"위임받지 않은 권한은 변경할 수 없습니다."}        (위임 범위 밖)
403 {"message":"자기 역할과 동급·상위 역할의 권한은 변경할 수 없습니다."}`),
  p(''),
  h3('R-05 변경 CSV'),
  ...code(`GET /api/complaints/changes.csv
record_id,entity_id,observed_at,value,updated_at
APP-000001,T5-E01,2026-11-30T14:30:00.000+09:00,165.5,2026-12-01T09:00:00.000+09:00`),
  p(''),

  h1('5. DB 설계'),
  h2('5.1 테이블 목록'),
  ...table(['테이블', '설명', '건수(초기)'], [
    ['facility', '시설별 처리 기준 (master.csv)', '26'], ['complaint', '민원 처리 완료 기록 (history.csv + 앱 등록)', '50,000'],
    ['complaint_revision', '기록 수정 이력', '0'], ['role', '역할 4등급', '4'], ['app_user', '로그인 계정', '4'],
    ['menu', '메뉴', '6'], ['menu_function', '메뉴별 기능', '6'], ['role_permission', '역할별 메뉴 접근권·기능 실행권', '19'],
    ['delegation', '중간·일반 관리자 위임 범위', '8'], ['permission_audit', '권한·위임 변경 이력', '0'],
  ], [2600, 5206, 1500], { center: [2] }),
  h2('5.2 관계 (기본 키·외래 키)'),
  ...table(['부모 (PK)', '자식 (FK)', '관계', '설명'], [
    ['facility.entity_id', 'complaint.entity_id', '1 : N', '시설 하나에 처리 기록 여러 건'],
    ['complaint.record_id', 'complaint_revision.record_id', '1 : N', '기록 하나에 수정 이력 여러 건'],
    ['role.code', 'app_user.role_code', '1 : N', '역할별 계정'],
    ['role.code', 'role_permission.role_code', '1 : N', '역할별 권한 (target은 kind에 따라 menu 또는 menu_function 코드)'],
    ['role.code', 'delegation.role_code', '1 : N', '중간·일반 관리자의 위임 범위'],
    ['menu.code', 'menu_function.menu_code', '1 : N', '메뉴 안의 기능'],
    ['-', 'permission_audit', '-', '이력 보존을 위해 외래 키 없음 (값만 기록)'],
  ], [2300, 2800, 900, 3306], { center: [2] }),
  h2('5.3 CSV 필드 매핑'),
  ...table(['CSV', '필드', 'DB 컬럼', '변환'], [
    ['master.csv', 'entity_id, entity_name, group_name, threshold, unit', 'facility 같은 이름', '그대로 (시작할 때 CSV 값으로 반영)'],
    ['history.csv', 'record_id, entity_id, value', 'complaint 같은 이름', 'origin=HISTORY, deleted=0, title·content NULL'],
    ['history.csv', 'observed_at, updated_at', 'complaint.observed_at, updated_at', 'ISO +09:00 → 한국시간 DATETIME'],
    ['changes.csv', 'record_id, entity_id, observed_at, value, updated_at', 'complaint (수정 이력이 있고 삭제 안 된 기록)', 'DATETIME → ISO +09:00(밀리초), value는 끝자리 0 제거'],
  ], [1500, 3000, 2300, 2506]),
];

const designLand = [
  h2('5.4 DB 관계도 (ERD)'),
  image('erd.png', 1530, 830, 900),
];

const tableDefs = [
  h2('5.5 테이블 정의서'),
  ...TD.flatMap(([name, desc, cols]) => [
    h3(name), note(desc),
    ...table(['컬럼', '타입', 'NULL', '키', '설명'], cols, [1900, 1600, 700, 900, 4206], { size: 17, center: [2, 3] }),
  ]),

  h1('6. 권한 판정 설계'),
  ...table(['순서', '판정', '실패 시'], [
    ['1', '로그인 세션의 사용자를 DB에서 다시 읽음', '401 로그인이 필요합니다.'],
    ['2', '요청한 API의 메뉴가 **활성**인가 (최고관리자도 적용)', '403'],
    ['3', '역할에 **메뉴 접근권**(role_permission kind=MENU)이 있는가 (최고관리자는 통과)', '403'],
    ['4', '역할에 **기능 실행권**(kind=FUNCTION)이 있는가 (기능이 지정된 API만, 최고관리자는 통과)', '403'],
    ['5', '권한 변경 API: 대상 역할이 나보다 하위인가, 항목이 내 위임 범위 안인가 (최고관리자는 전부)', '403 + 사유'],
  ], [900, 6206, 2200], { center: [0] }),
  p('권한 변경은 저장 즉시 다음 요청부터 반영되고, 화면은 30초마다 `/api/me`를 다시 불러 메뉴·버튼을 갱신한다.'),

  h1('7. DDL·DML 스크립트'),
  ...table(['파일', '내용'], [
    ['db/schema.sql', 'DDL. 데이터베이스와 테이블 10개, 기본 키·외래 키·유일 키·인덱스, 컬럼 설명(COMMENT)'],
    ['db/data.sql', 'DML. ① 초기 데이터: 시설 26행, history.csv 적재(LOAD DATA), 역할·메뉴·기능·초기 권한·위임 범위\n② 앱의 주요 DML 예시: 등록, 수정(소요시간 재계산 + 이력), 소프트 삭제, 5년 정리\n③ 확인 쿼리: 적재 건수, 시설 유형별 초과율 집계, changes.csv 대상'],
  ], [2000, 7306], { firstCol: true }),
  p('**검증 (2026-12-01)**: 빈 DB에 schema.sql → data.sql을 실행해 시설 26행·기록 50,000행 적재, 집계 쿼리 결과가 앱의 관리자 비교 API와 일치했다. 같은 DB로 앱을 시작해 정상 동작(적재 건너뜀)을 확인했다. 계정은 비밀번호 해시가 필요해 앱이 `.env`의 SEED_PASSWORD로 만든다.'),
  ...table(['시설 유형', '유효 건수', '초과 건수', '초과율(%)', '평균 소요(분)'], [
    ['주민센터', '9,975', '4,034', '40.44', '113.89'], ['문화센터', '9,979', '2,815', '28.21', '104.32'], ['공원', '9,978', '1,745', '17.49', '94.11'],
    ['체육관', '9,969', '1,020', '10.23', '84.96'], ['도서관', '9,955', '616', '6.19', '75.96'],
  ], [2306, 1750, 1750, 1750, 1750], { center: [1, 2, 3, 4] }),
  note('data.sql 예시 등록·수정 1건(도서관)을 포함한 값. 검산 구간 제외. 제공 데이터 기준 **처리 지연이 가장 잦은 시설 유형은 주민센터**다.'),
  brk(),
  h2('부록 A. schema.sql'),
  ...code(fs.readFileSync(ROOT + '/db/schema.sql', 'utf8')),
  brk(),
  h2('부록 B. data.sql (시설 26행 중 일부 생략)'),
  ...code(fs.readFileSync(ROOT + '/db/data.sql', 'utf8').replace(/(  \('T5-E03'[\s\S]*?)(  \('T5-E25')/, '  -- ... T5-E03 ~ T5-E24 생략 (전체는 db/data.sql) ...\n$2')),
];

(async () => {
  const d1 = makeDoc([{ children: req }]);
  fs.writeFileSync(OUT + '/요구사항_정의서.docx', await Packer.toBuffer(d1));
  const d2 = makeDoc([{ children: design }, { page: LAND, children: designLand }, { children: tableDefs }]);
  fs.writeFileSync(OUT + '/분석_설계서.docx', await Packer.toBuffer(d2));
  console.log('ok');
})();
