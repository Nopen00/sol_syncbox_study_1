import { useEffect, useState } from 'react'
import { api, ApiError, showTime } from '../api'

const errText = (err: unknown) => (err instanceof ApiError ? err.message : '저장하지 못했습니다.')

type MenuRow = { code: string; name: string; order: number; active: boolean }

/** 메뉴 설정: 이름·순서·활성 (최고관리자) */
export function Menus({ onChanged }: { onChanged: () => void }) {
  const [rows, setRows] = useState<MenuRow[]>([])
  const [message, setMessage] = useState('')
  const load = () => api<MenuRow[]>('GET', '/api/admin/menus').then(setRows).catch(() => {})
  useEffect(() => { load() }, [])

  const set = (i: number, patch: Partial<MenuRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const save = async (r: MenuRow) => {
    try {
      await api('PUT', `/api/admin/menus/${r.code}`, { name: r.name, order: r.order, active: r.active })
      setMessage(`${r.name} 저장 완료`); load(); onChanged()
    } catch (err) { setMessage(errText(err)) }
  }

  return (
    <section>
      <h2>메뉴 설정</h2>
      {message && <p className="notice" role="status">{message}</p>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>코드</th><th>표시 이름</th><th>순서</th><th>활성</th><th></th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.code}>
                <td>{r.code}</td>
                <td><input aria-label={`${r.code} 이름`} value={r.name} maxLength={30} onChange={e => set(i, { name: e.target.value })} /></td>
                <td><input aria-label={`${r.code} 순서`} type="number" min={1} className="short" value={r.order} onChange={e => set(i, { order: Number(e.target.value) })} /></td>
                <td><input aria-label={`${r.code} 활성`} type="checkbox" checked={r.active} onChange={e => set(i, { active: e.target.checked })} /></td>
                <td><button type="button" onClick={() => save(r)}>저장</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">권한 관리·메뉴 설정 메뉴는 최고관리자가 항상 쓸 수 있도록 비활성화할 수 없습니다.</p>
    </section>
  )
}

type Facility = { entityId: string; entityName: string; groupName: string; threshold: number; unit: string }

/** 기준 시간 관리: 시설별 처리 기준 시간(분). 바꾸면 기존 기록의 초과 판정도 새 기준으로 계산된다(F3). */
export function Thresholds() {
  const [rows, setRows] = useState<Facility[]>([])
  const [message, setMessage] = useState('')
  const load = () => api<Facility[]>('GET', '/api/facilities').then(setRows).catch(() => {})
  useEffect(() => { load() }, [])

  const save = async (f: Facility) => {
    try {
      await api('PUT', `/api/admin/facilities/${f.entityId}/threshold`, { threshold: f.threshold })
      setMessage(`${f.entityName} 기준 시간을 ${f.threshold}분으로 저장했습니다.`); load()
    } catch (err) { setMessage(errText(err)) }
  }

  return (
    <section>
      <h2>기준 시간 관리</h2>
      {message && <p className="notice" role="status">{message}</p>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>시설 ID</th><th>시설</th><th>시설 유형</th><th>처리 기준 시간(분)</th><th></th></tr></thead>
          <tbody>
            {rows.map((f, i) => (
              <tr key={f.entityId}>
                <td>{f.entityId}</td><td>{f.entityName}</td><td>{f.groupName}</td>
                <td><input aria-label={`${f.entityName} 기준 시간`} type="number" min={1} step={1} className="short" value={f.threshold}
                  onChange={e => setRows(rows.map((r, j) => (j === i ? { ...r, threshold: Number(e.target.value) } : r)))} /></td>
                <td><button type="button" onClick={() => save(f)}>저장</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

type Stat = { groupName: string; validCount: number; exceededCount: number; exceedRate: string | null; avgMinutes: string | null; overDayCount: number }

/** 관리자 비교: 시설 유형별 처리 기준 초과율 (E4·F8·F9) */
export function Compare() {
  const [stats, setStats] = useState<Stat[]>([])
  useEffect(() => { api<Stat[]>('GET', '/api/admin/compare').then(setStats).catch(() => {}) }, [])
  const max = Math.max(...stats.map(s => Number(s.exceedRate ?? 0)), 1)

  return (
    <section>
      <h2>시설 유형별 처리 기준 초과율</h2>
      <p className="muted">유효 건수 = 삭제되지 않았고 소요시간이 0분보다 큰 처리 완료 건. 초과 = 소요시간이 시설별 기준 시간보다 큰 건. 검산 구간은 확인용 데이터입니다.</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>시설 유형</th><th className="num">유효 건수</th><th className="num">초과 건수</th><th>초과율</th><th className="num">평균 소요(분)</th><th className="num">하루 초과</th></tr></thead>
          <tbody>
            {stats.map(s => (
              <tr key={s.groupName}>
                <td>{s.groupName}</td>
                <td className="num">{s.validCount.toLocaleString()}</td>
                <td className="num">{s.exceededCount.toLocaleString()}</td>
                <td>
                  <div className="bar-cell">
                    <div className="bar" style={{ width: `${(Number(s.exceedRate ?? 0) / max) * 100}%` }} />
                    <span>{s.exceedRate == null ? '-' : `${s.exceedRate}%`}</span>
                  </div>
                </td>
                <td className="num">{s.avgMinutes ?? '-'}</td>
                <td className="num">{s.overDayCount.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

type Rev = { id: number; recordId: string; observedAt: string; value: string; title: string | null; updatedAt: string; updatedBy: string }
type Audit = { id: number; actor: string; targetRole: string; kind: string; target: string; action: string; changedAt: string }
const ACTION: Record<string, string> = { GRANT: '부여', REVOKE: '해제', DELEGATE: '위임', UNDELEGATE: '위임 해제' }

/** 변경 이력: 기록 수정 이력·권한 변경 이력 (B7·D8·F10) */
export function History() {
  const [data, setData] = useState<{ revisions: Rev[]; permissionChanges: Audit[] } | null>(null)
  useEffect(() => { api('GET', '/api/admin/history').then(setData).catch(() => {}) }, [])
  if (!data) return <p>불러오는 중…</p>
  return (
    <section>
      <h2>변경 이력</h2>
      <div className="card">
        <h3>기록 수정 이력 (최근 200건)</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>기록 ID</th><th>처리 완료 시각</th><th className="num">소요(분)</th><th>제목</th><th>수정 시각</th><th>수정자</th></tr></thead>
            <tbody>
              {data.revisions.map(r => (
                <tr key={r.id}><td>{r.recordId}</td><td>{showTime(r.observedAt)}</td><td className="num">{r.value}</td><td>{r.title}</td><td>{showTime(r.updatedAt)}</td><td>{r.updatedBy}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card">
        <h3>권한 변경 이력 (최근 200건)</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>시각</th><th>변경자</th><th>대상 역할</th><th>구분</th><th>항목</th><th>동작</th></tr></thead>
            <tbody>
              {data.permissionChanges.map(a => (
                <tr key={a.id}><td>{showTime(a.changedAt)}</td><td>{a.actor}</td><td>{a.targetRole}</td><td>{a.kind === 'MENU' ? '메뉴 접근' : '기능 실행'}</td><td>{a.target}</td><td>{ACTION[a.action] ?? a.action}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
