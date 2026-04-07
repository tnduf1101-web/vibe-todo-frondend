import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000'
const TODOS_PATH = import.meta.env.VITE_TODOS_PATH ?? '/todos'
const API_URL = `${API_BASE_URL}${TODOS_PATH}`

function App() {
  const [todos, setTodos] = useState([])
  const [title, setTitle] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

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
