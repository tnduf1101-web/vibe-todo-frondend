import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000'
const TODOS_PATH = import.meta.env.VITE_TODOS_PATH ?? '/todos'
const API_URL = `${API_BASE_URL}${TODOS_PATH}`
const IP_POLL_INTERVAL = 30_000

function App() {
  const [todos, setTodos] = useState([])
  const [title, setTitle] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [ip, setIp] = useState(null)
  const [ipLoading, setIpLoading] = useState(true)
  const [ipError, setIpError] = useState(false)
  const [ipChanged, setIpChanged] = useState(false)
  const [prevIp, setPrevIp] = useState(null)
  const knownIpRef = useRef(null)

  const todosUrl = useMemo(() => `${API_BASE_URL}${TODOS_PATH}`, [])

  const request = async (url, options = {}) => {
    const { headers: optHeaders, ...restOptions } = options
    const hasBody = restOptions.body !== undefined
    const response = await fetch(url, {
      headers: hasBody
        ? { 'Content-Type': 'application/json', ...(optHeaders ?? {}) }
        : optHeaders,
      ...restOptions,
    })

    const isJson = response.headers.get('content-type')?.includes('application/json')
    const data = isJson ? await response.json() : null

    if (!response.ok) {
      throw new Error(data?.message || '요청 처리 중 오류가 발생했습니다.')
    }

    return data
  }

  const fetchTodos = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await request(todosUrl)
      setTodos(data?.todos ?? [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTodos()
  }, [])

  const fetchIp = async () => {
    try {
      const res = await fetch('https://api64.ipify.org?format=json')
      const data = await res.json()
      return data.ip ?? null
    } catch {
      return null
    }
  }

  useEffect(() => {
    let cancelled = false

    const check = async (isFirst) => {
      if (isFirst) setIpLoading(true)
      const current = await fetchIp()
      if (cancelled) return

      if (current === null) {
        setIpError(true)
        setIpLoading(false)
        return
      }

      setIpError(false)
      setIpLoading(false)
      setIp(current)

      if (knownIpRef.current !== null && knownIpRef.current !== current) {
        setPrevIp(knownIpRef.current)
        setIpChanged(true)
      }
      knownIpRef.current = current
    }

    check(true)
    const timer = setInterval(() => check(false), IP_POLL_INTERVAL)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  const handleAddTodo = async (event) => {
    event.preventDefault()
    const trimmed = title.trim()

    if (!trimmed) {
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const data = await request(todosUrl, {
        method: 'POST',
        body: JSON.stringify({ title: trimmed }),
      })
      setTodos((prev) => [data.todo, ...prev])
      setTitle('')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteTodo = async (id) => {
    setError('')
    try {
      await request(`${todosUrl}/${id}`, { method: 'DELETE' })
      setTodos((prev) => prev.filter((todo) => todo._id !== id))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleToggleCompleted = async (todo) => {
    setError('')
    try {
      const data = await request(`${todosUrl}/${todo._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: todo.title,
          completed: !todo.completed,
        }),
      })

      setTodos((prev) =>
        prev.map((item) => (item._id === todo._id ? data.todo : item)),
      )
    } catch (err) {
      setError(err.message)
    }
  }

  const startEdit = (todo) => {
    setEditingId(todo._id)
    setEditingTitle(todo.title)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditingTitle('')
  }

  const saveEdit = async (todo) => {
    const trimmed = editingTitle.trim()
    if (!trimmed) {
      return
    }

    setError('')
    try {
      const data = await request(`${todosUrl}/${todo._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: trimmed,
          completed: todo.completed,
        }),
      })

      setTodos((prev) =>
        prev.map((item) => (item._id === todo._id ? data.todo : item)),
      )
      cancelEdit()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <main className="app">
      <section className="todo-card">
        <h1>Todo App</h1>

        <div className={`ip-banner${ipChanged ? ' ip-banner--changed' : ''}`}>
          <span className="ip-label">내 IP</span>
          {ipLoading ? (
            <span className="ip-value ip-value--loading">확인 중…</span>
          ) : ipError ? (
            <span className="ip-value ip-value--error">확인 실패</span>
          ) : (
            <span className="ip-value">{ip}</span>
          )}
          {ipChanged && (
            <span className="ip-changed-badge">
              IP 변경됨 ({prevIp} → {ip})
              <button
                type="button"
                className="ip-dismiss"
                onClick={() => setIpChanged(false)}
              >
                ✕
              </button>
            </span>
          )}
        </div>

        <form className="todo-form" onSubmit={handleAddTodo}>
          <input
            type="text"
            placeholder="할 일을 입력하세요"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={submitting}
          />
          <button type="submit" disabled={submitting || !title.trim()}>
            추가
          </button>
        </form>

        <div className="toolbar">
          <button type="button" onClick={fetchTodos} disabled={loading}>
            새로고침
          </button>
        </div>

        {error && <p className="error">{error}</p>}

        {loading ? (
          <p className="hint">불러오는 중...</p>
        ) : todos.length === 0 ? (
          <p className="hint">할 일이 없습니다.</p>
        ) : (
          <ul className="todo-list">
            {todos.map((todo) => {
              const isEditing = editingId === todo._id
              return (
                <li key={todo._id} className="todo-item">
                  <label className="todo-check">
                    <input
                      type="checkbox"
                      checked={Boolean(todo.completed)}
                      onChange={() => handleToggleCompleted(todo)}
                    />
                  </label>

                  {isEditing ? (
                    <input
                      className="edit-input"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                    />
                  ) : (
                    <span className={todo.completed ? 'done' : ''}>{todo.title}</span>
                  )}

                  <div className="actions">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => saveEdit(todo)}
                          disabled={!editingTitle.trim()}
                        >
                          저장
                        </button>
                        <button type="button" onClick={cancelEdit}>
                          취소
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => startEdit(todo)}>
                          수정
                        </button>
                        <button type="button" onClick={() => handleDeleteTodo(todo._id)}>
                          삭제
                        </button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}

export default App
