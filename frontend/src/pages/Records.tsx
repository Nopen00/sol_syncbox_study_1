import { useEffect, useState } from 'react'
import { api, ApiError, downloadChanges, showTime, toLocalInput } from '../api'

type Facility = { entityId: string; entityName: string; groupName: string; threshold: number }
type Row = {
  recordId: string; entityId: string; entityName: string; groupName: string; threshold: number
  receivedAt: string; observedAt: string; value: string; valid: boolean; exceeded: boolean
  title: string | null; content: string | null; updatedAt: string | null; updatedBy: string | null; origin: string
}
type Page = { content: Row[]; page: number; totalElements: number; totalPages: number }
type Errors = Record<string, string>

const emptyForm = { entityId: '', observedAt: '', value: '', title: '', content: '' }

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className={error ? 'field invalid' : 'field'}>
      <span>{label}</span>
      {children}
      {error && <small className="error" role="alert">{error}</small>}
    </label>
  )
}

export default function Records({ can }: { can: (fn: string) => boolean }) {
  const [facilities, setFacilities] = useState<Facility[]>([])
  const [filter, setFilter] = useState({ groupName: '', from: '', to: '' })
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState<Errors>({})
  const [editing, setEditing] = useState<Row | null>(null)
  const [edit, setEdit] = useState({ observedAt: '', title: '', content: '' })
  const [editErrors, setEditErrors] = useState<Errors>({})
  const [message, setMessage] = useState('')

  const groups = [...new Set(facilities.map(f => f.groupName))]

  const load = async (p = page) => {
    const q = new URLSearchParams({ page: String(p), size: '20' })
    Object.entries(filter).forEach(([k, v]) => v && q.set(k, v))
    try { setData(await api<Page>('GET', `/api/complaints?${q}`)); setPage(p) } catch { /* 403은 App이 처리 */ }
  }

  useEffect(() => {
    api<Facility[]>('GET', '/api/facilities').then(setFacilities).catch(() => {})
    load(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const r = await api<Row>('POST', '/api/complaints', form)
      setForm(emptyForm); setFormErrors({}); setMessage(`${r.recordId} 등록 완료`)
      load(0)
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setFormErrors(err.body.errors ?? {})
    }
  }

  const startEdit = (r: Row) => {
    setEditing(r); setEditErrors({})
    setEdit({ observedAt: toLocalInput(r.observedAt), title: r.title ?? '', content: r.content ?? '' })
  }

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    try {
      const r = await api<Row>('PUT', `/api/complaints/${editing.recordId}`, edit)
      setEditing(null); setMessage(`${r.recordId} 수정 완료 · 소요시간 ${r.value}분`)
      load()
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setEditErrors(err.body.errors ?? {})
    }
  }

  const remove = async (r: Row) => {
    if (!confirm(`${r.recordId} 기록을 삭제할까요? 삭제한 기록은 복구할 수 없습니다.`)) return
    try { await api('DELETE', `/api/complaints/${r.recordId}`); setMessage(`${r.recordId} 삭제 완료`); load() } catch { /* App 처리 */ }
  }

  return (
    <section>
      <div className="title-row">
        <h2>기록 관리</h2>
        {can('RECORD_CSV') && <button type="button" onClick={downloadChanges}>변경 CSV 다운로드</button>}
      </div>
      {message && <p className="notice" role="status">{message}</p>}

      {can('RECORD_CREATE') && (
        <form className="card grid" onSubmit={create} noValidate>
          <h3>민원 처리 기록 등록</h3>
          <Field label="시설" error={formErrors.entityId}>
            <select value={form.entityId} onChange={e => setForm({ ...form, entityId: e.target.value })}>
              <option value="">선택</option>
              {groups.map(g => (
                <optgroup key={g} label={g}>
                  {facilities.filter(f => f.groupName === g).map(f => <option key={f.entityId} value={f.entityId}>{f.entityName} ({f.entityId})</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="처리 완료 시각" error={formErrors.observedAt}>
            <input type="datetime-local" step="1" value={form.observedAt} onChange={e => setForm({ ...form, observedAt: e.target.value })} />
          </Field>
          <Field label="처리 소요시간(분)" error={formErrors.value}>
            <input inputMode="decimal" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} />
          </Field>
          <Field label="민원 제목 (100자)" error={formErrors.title}>
            <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label={`민원 내용 (${form.content.length}/500자)`} error={formErrors.content}>
            <textarea rows={3} value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} />
          </Field>
          <div><button type="submit">등록</button></div>
        </form>
      )}

      <form className="filters" onSubmit={e => { e.preventDefault(); load(0) }}>
        <label>시설 유형
          <select value={filter.groupName} onChange={e => setFilter({ ...filter, groupName: e.target.value })}>
            <option value="">전체</option>
            {groups.map(g => <option key={g}>{g}</option>)}
          </select>
        </label>
        <label>시작일<input type="date" value={filter.from} onChange={e => setFilter({ ...filter, from: e.target.value })} /></label>
        <label>종료일<input type="date" value={filter.to} onChange={e => setFilter({ ...filter, to: e.target.value })} /></label>
        <button type="submit">조회</button>
        {data && <span className="muted">총 {data.totalElements.toLocaleString()}건</span>}
      </form>

      {data && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>기록 ID</th><th>시설</th><th>시설 유형</th><th>접수 시각</th><th>처리 완료 시각</th>
                <th className="num">소요(분)</th><th className="num">기준(분)</th><th>판정</th><th>제목</th><th>수정 시각</th><th></th>
              </tr>
            </thead>
            <tbody>
              {data.content.map(r => (
                <tr key={r.recordId}>
                  <td>{r.recordId}</td><td>{r.entityName}</td><td>{r.groupName}</td>
                  <td>{showTime(r.receivedAt)}</td><td>{showTime(r.observedAt)}</td>
                  <td className="num">{r.value}</td><td className="num">{r.threshold}</td>
                  <td>{!r.valid ? <span className="tag muted">집계 제외</span> : r.exceeded ? <span className="tag bad">초과</span> : <span className="tag ok">기준 내</span>}</td>
                  <td title={r.content ?? ''}>{r.title}</td>
                  <td>{showTime(r.updatedAt)}{r.updatedBy && ` (${r.updatedBy})`}</td>
                  <td className="actions">
                    {can('RECORD_UPDATE') && <button type="button" className="ghost" onClick={() => startEdit(r)}>수정</button>}
                    {can('RECORD_DELETE') && <button type="button" className="ghost danger" onClick={() => remove(r)}>삭제</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pager">
            <button type="button" disabled={page === 0} onClick={() => load(page - 1)}>이전</button>
            <span>{page + 1} / {Math.max(data.totalPages, 1)}</span>
            <button type="button" disabled={page + 1 >= data.totalPages} onClick={() => load(page + 1)}>다음</button>
          </div>
        </div>
      )}

      {editing && (
        <div className="dialog-backdrop" onClick={() => setEditing(null)}>
          <form className="card dialog" onSubmit={saveEdit} onClick={e => e.stopPropagation()} noValidate>
            <h3>{editing.recordId} 수정</h3>
            <p className="muted">시설: {editing.entityName} ({editing.groupName}) · 접수 시각 {showTime(editing.receivedAt)}<br />
              처리 완료 시각을 바꾸면 소요시간이 접수 시각 기준으로 다시 계산됩니다.</p>
            <Field label="처리 완료 시각" error={editErrors.observedAt}>
              <input type="datetime-local" step="1" value={edit.observedAt} onChange={e => setEdit({ ...edit, observedAt: e.target.value })} />
            </Field>
            <Field label="민원 제목" error={editErrors.title}>
              <input value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} />
            </Field>
            <Field label={`민원 내용 (${edit.content.length}/500자)`} error={editErrors.content}>
              <textarea rows={3} value={edit.content} onChange={e => setEdit({ ...edit, content: e.target.value })} />
            </Field>
            <div className="row-end">
              <button type="button" className="ghost" onClick={() => setEditing(null)}>취소</button>
              <button type="submit">저장</button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
