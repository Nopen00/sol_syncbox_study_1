import { useEffect, useState } from 'react'
import { api, ApiError } from '../api'

type Fn = { code: string; name: string }
type MenuRow = { code: string; name: string; active: boolean; functions: Fn[] }
type RoleRow = { code: string; name: string; granted: string[]; delegated: string[] }
type Table = { menus: MenuRow[]; roles: RoleRow[]; manageable: string[]; canDelegate: boolean }

/** 대상 역할 → 메뉴 → 기능 권한표. 메뉴 접근권과 기능 실행권을 각각 부여·해제. 관리 범위 밖은 비활성. */
export default function Permissions({ onChanged }: { onChanged: () => void }) {
  const [table, setTable] = useState<Table | null>(null)
  const [message, setMessage] = useState('')

  const load = () => api<Table>('GET', '/api/admin/permissions').then(setTable).catch(() => {})
  useEffect(() => { load() }, [])

  const toggle = async (path: string, roleCode: string, key: string, granted: boolean) => {
    const [kind, target] = key.split(':')
    try {
      await api('PUT', path, { roleCode, kind, target, granted })
      setMessage('저장했습니다. 대상 역할의 다음 요청부터 반영됩니다.')
      await load(); onChanged()
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : '저장하지 못했습니다.')
    }
  }

  if (!table) return <p>불러오는 중…</p>
  const rows = table.menus.flatMap(m => [
    { key: `MENU:${m.code}`, label: `${m.name} · 메뉴 접근`, menu: true, inactive: !m.active },
    ...m.functions.map(f => ({ key: `FUNCTION:${f.code}`, label: `${m.name} · ${f.name}`, menu: false, inactive: !m.active })),
  ])
  const delegatable = table.roles.filter(r => r.code === 'MID' || r.code === 'ADMIN')

  const matrix = (title: string, desc: string, roles: RoleRow[], field: 'granted' | 'delegated', path: string, enabled: (key: string) => boolean) => (
    <div className="card">
      <h3>{title}</h3>
      <p className="muted">{desc}</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>메뉴 · 기능</th>{roles.map(r => <th key={r.code} className="center">{r.name}</th>)}</tr></thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.key} className={row.menu ? 'menu-row' : undefined}>
                <td>{row.label}{row.inactive && <span className="tag muted">비활성 메뉴</span>}</td>
                {roles.map(r => {
                  const on = r[field].includes(row.key)
                  return (
                    <td key={r.code} className="center">
                      <input type="checkbox" checked={on} disabled={!enabled(row.key)}
                        aria-label={`${r.name} ${row.label}`}
                        onChange={() => toggle(path, r.code, row.key, !on)} />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )

  return (
    <section>
      <h2>권한 관리</h2>
      {message && <p className="notice" role="status">{message}</p>}
      {matrix('역할별 메뉴·기능 권한', '메뉴 접근권이 있어야 기능 실행권이 동작합니다. 회색 칸은 내 관리 범위(위임) 밖입니다.',
        table.roles, 'granted', '/api/admin/permissions', key => table.manageable.includes(key))}
      {table.canDelegate && matrix('위임 범위 (최고관리자 전용)', '체크한 항목은 해당 관리자가 자기보다 하위 역할에 부여·해제할 수 있습니다.',
        delegatable, 'delegated', '/api/admin/delegations', () => true)}
    </section>
  )
}
