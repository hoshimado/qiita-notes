import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import App from '../src/App.vue'

const apiMock = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getNotes: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn()
}))

vi.mock('../src/api/notesApi', () => apiMock)

const sampleNotes = [{
  id: 'note-1',
  text: 'first note',
  createdAt: 1780000000,
  updatedAt: 1780000000
}]

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('サインイン済みなら起動時に notes を取得して表示する', async () => {
    apiMock.getCurrentUser.mockResolvedValue({ name: 'Taro', user: 'taro@example.com', userId: 'user-1' })
    apiMock.getNotes.mockResolvedValue(sampleNotes)

    const wrapper = mount(App)
    await flushPromises()

    expect(apiMock.getCurrentUser).toHaveBeenCalledTimes(1)
    expect(apiMock.getNotes).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-testid="notes-section"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('first note')
    expect(wrapper.text()).toContain('User ID')
    expect(wrapper.text()).toContain('user-1')
  })

  it('未サインインなら Notes セクションを表示しない', async () => {
    apiMock.getCurrentUser.mockResolvedValue(null)

    const wrapper = mount(App)
    await flushPromises()

    expect(apiMock.getNotes).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="notes-section"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Not signed in')
  })

  it('Add 実行で作成後に一覧再取得する', async () => {
    apiMock.getCurrentUser.mockResolvedValue({ name: 'Taro', user: 'taro@example.com', userId: 'user-1' })
    apiMock.getNotes.mockResolvedValue(sampleNotes)
    apiMock.createNote.mockResolvedValue({ id: 'note-2' })

    const wrapper = mount(App)
    await flushPromises()

    const input = wrapper.find('[data-testid="note-input"]')
    await input.setValue('new text')
    await wrapper.find('[data-testid="note-editor"]').trigger('submit')
    await flushPromises()

    expect(apiMock.createNote).toHaveBeenCalledWith({ text: 'new text' })
    expect(apiMock.getNotes).toHaveBeenCalledTimes(2)
  })

  it('編集と削除で update/delete 後に一覧再取得する', async () => {
    apiMock.getCurrentUser.mockResolvedValue({ name: 'Taro', user: 'taro@example.com', userId: 'user-1' })
    apiMock.getNotes.mockResolvedValue(sampleNotes)
    apiMock.updateNote.mockResolvedValue({ id: 'note-1' })
    apiMock.deleteNote.mockResolvedValue(undefined)

    const wrapper = mount(App)
    await flushPromises()

    await wrapper.find('[data-testid="edit-button"]').trigger('click')
    await wrapper.find('[data-testid="edit-input"]').setValue('edited')
    await wrapper.find('[data-testid="save-button"]').trigger('click')
    await flushPromises()

    await wrapper.find('[data-testid="delete-button"]').trigger('click')
    await flushPromises()

    expect(apiMock.updateNote).toHaveBeenCalledWith('note-1', { text: 'edited' })
    expect(apiMock.deleteNote).toHaveBeenCalledWith('note-1')
    expect(apiMock.getNotes).toHaveBeenCalledTimes(3)
  })

  it('API エラー時は alert に errorMessage を表示する', async () => {
    apiMock.getCurrentUser.mockResolvedValue({ name: 'Taro', user: 'taro@example.com', userId: 'user-1' })
    apiMock.getNotes.mockRejectedValue(new Error('Authentication required.'))

    const wrapper = mount(App)
    await flushPromises()

    expect(wrapper.find('[data-testid="error-message"]').text()).toContain('Authentication required.')
  })
})
