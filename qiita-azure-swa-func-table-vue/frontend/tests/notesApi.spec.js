import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createNote, deleteNote, getCurrentUser, getNotes, updateNote } from '../src/api/notesApi'

const createResponse = ({ ok = true, status = 200, statusText = '', body = null }) => ({
  ok,
  status,
  statusText,
  json: vi.fn(async () => {
    if (body instanceof Error) {
      throw body
    }
    return body
  })
})

describe('notesApi', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('getCurrentUser は /.auth/me の配列形式レスポンスを正規化する', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => createResponse({
      body: [{
        clientPrincipal: {
          userId: 'user-id-1',
          userDetails: 'user@example.com',
          claims: [
            { typ: 'name', val: 'Taro Yamada' }
          ]
        }
      }]
    })))

    const result = await getCurrentUser()

    expect(result).toEqual({
      name: 'Taro Yamada',
      user: 'user@example.com',
      userId: 'user-id-1'
    })
  })

  it('getNotes は HTTP エラー時に error フィールドを優先して throw する', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => createResponse({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      body: { error: 'Authentication required.' }
    })))

    await expect(getNotes()).rejects.toThrow('Authentication required.')
  })

  it('createNote/updateNote/deleteNote は各エンドポイントへ正しいメソッドで送信する', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(createResponse({ status: 201, body: { note: { id: 'a' } } }))
      .mockResolvedValueOnce(createResponse({ status: 200, body: { note: { id: 'a' } } }))
      .mockResolvedValueOnce({ ok: true, status: 204, json: vi.fn() })

    vi.stubGlobal('fetch', fetchMock)

    await createNote({ text: 'hello' })
    await updateNote('a', { text: 'updated' })
    await deleteNote('a')

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/notes',
      expect.objectContaining({ method: 'POST' })
    )

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/notes/a',
      expect.objectContaining({ method: 'PUT' })
    )

    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/notes/a',
      expect.objectContaining({ method: 'DELETE' })
    )
  })
})
