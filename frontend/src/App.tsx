import { useCallback, useEffect, useState } from 'react'
import { api, setAuthErrorHandler, type Me } from './api'
import Records from './pages/Records'
import Permissions from './pages/Permissions'
import { Menus, Thresholds, Compare, History } from './pages/Admin'

const REFRESH_MS = 30_000 // F11: 30초마다 권한 다시 확인

function Login({ onDone }: { onDone: () => void }) {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api('POST', '/api/login', { loginId, password })
      onDone()
    } catch (err: any) {
      setError(err.message)
    }
  }
  return (
    <form className="login" onSubmit={submit}>
      <h1>공공시설 민원 처리</h1>
      <label>아이디<input value={loginId} onChange={e => setLoginId(e.target.value)} autoComplete="username" required /></label>
      <label>비밀번호<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit">로그인</button>
    </form>
  )
}

const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''))

export default function App() {
  const [me, setMe] = useState<Me | null | undefined>(undefined) // undefined=확인 중, null=미로그인
  const [current, setCurrent] = useState(route())
  const [notice, setNotice] = useState('')

  const loadMe = useCallback(async () => {
    try { setMe(await api<Me>('GET', '/api/me')) } catch { /* 401은 핸들러가 처리 */ }
  }, [])

  useEffect(() => {
    setAuthErrorHandler(status => {
      if (status === 401) { setMe(null); return }
      // D10: 권한 없음 안내 후 메뉴 목록으로 이동
      setNotice('권한이 없습니다. 메뉴 목록으로 이동합니다.')
      location.hash = '#/'
      loadMe()
    })
    loadMe()
    const onHash = () => setCurrent(route())
    window.addEventListener('hashchange', onHash)
    const timer = setInterval(loadMe, REFRESH_MS)
    return () => { window.removeEventListener('hashchange', onHash); clearInterval(timer) }
  }, [loadMe])

  // 열려 있는 메뉴의 권한이 사라지면(폴링·새로고침 결과) 안내 후 목록으로
  useEffect(() => {
    if (me && current && !me.menus.some(m => m.code === current)) {
      setNotice('권한이 없습니다. 메뉴 목록으로 이동합니다.')
      location.hash = '#/'
    }
  }, [me, current])

  if (me === undefined) return <p className="center">불러오는 중…</p>
  if (me === null) return <Login onDone={() => { setNotice(''); loadMe() }} />

  const menu = me.menus.find(m => m.code === current)
  const can = (fn: string) => !!menu?.functions.includes(fn)
  const logout = async () => { await api('POST', '/api/logout'); setNotice(''); setMe(null); location.hash = '#/' }

  return (
    <div className="layout">
      <header>
        <a href="#/" className="brand">공공시설 민원 처리</a>
        <nav aria-label="메뉴">
          {me.menus.map(m => (
            <a key={m.code} href={`#/${m.code}`} aria-current={m.code === current ? 'page' : undefined}>{m.name}</a>
          ))}
        </nav>
        <div className="who">
          <button type="button" className="ghost" onClick={loadMe} title="권한·메뉴를 지금 다시 불러옵니다">권한 새로고침</button>
          <span>{me.roleName} · {me.loginId}</span>
          <button type="button" className="ghost" onClick={logout}>로그아웃</button>
        </div>
      </header>
      {notice && <p className="notice" role="status">{notice} <button className="ghost" onClick={() => setNotice('')}>닫기</button></p>}
      <main>
        {!menu && (
          <section>
            <h2>메뉴 목록</h2>
            <ul className="menu-list">
              {me.menus.map(m => <li key={m.code}><a href={`#/${m.code}`}>{m.name}</a></li>)}
            </ul>
          </section>
        )}
        {menu?.code === 'RECORD' && <Records can={can} />}
        {menu?.code === 'PERMISSION' && <Permissions onChanged={loadMe} />}
        {menu?.code === 'MENU' && <Menus onChanged={loadMe} />}
        {menu?.code === 'THRESHOLD' && <Thresholds />}
        {menu?.code === 'COMPARE' && <Compare />}
        {menu?.code === 'AUDIT' && <History />}
      </main>
    </div>
  )
}
