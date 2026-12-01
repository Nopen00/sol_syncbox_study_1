// 백엔드 API 호출. 401이면 로그인 화면, 403이면 권한 없음 처리를 App에 맡긴다.
export type MenuView = { code: string; name: string; order: number; functions: string[] }
export type Me = { loginId: string; roleCode: string; roleName: string; menus: MenuView[] }

export class ApiError extends Error {
  status: number
  body: any
  constructor(status: number, body: any) {
    super(body?.message ?? `요청 실패 (${status})`)
    this.status = status
    this.body = body
  }
}

let onAuthError: (status: number) => void = () => {}
export function setAuthErrorHandler(h: (status: number) => void) { onAuthError = h }

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return undefined as T
  const text = await res.text()
  const data = text ? JSON.parse(text) : undefined
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) onAuthError(res.status)
    throw new ApiError(res.status, data)
  }
  return data as T
}

/** changes.csv 다운로드. 0건이면 204 → "데이터가 없습니다." (C4) */
export async function downloadChanges(): Promise<void> {
  const res = await fetch('/api/complaints/changes.csv')
  if (res.status === 204) { alert('데이터가 없습니다.'); return }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) onAuthError(res.status)
    alert('다운로드 권한이 없습니다.')
    return
  }
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = 'changes.csv'
  a.click()
  URL.revokeObjectURL(url)
}

/** 서버 시각(…+09:00)을 datetime-local 입력값(초 포함)으로 */
export const toLocalInput = (iso: string) => iso.slice(0, 19)
/** 표시용: 2026-11-01 13:00:00 */
export const showTime = (iso: string | null) => (iso ? iso.slice(0, 19).replace('T', ' ') : '')
