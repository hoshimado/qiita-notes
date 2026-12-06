const crypto = require('node:crypto');
const { handleNotesRequest } = require('../src/controllers/notesController');

const makeRequest = ({ method, params, body, headers, jsonCall, textCall, url = 'http://localhost/notes' }) => ({
  method,
  url,
  params,
  headers: new Map(Object.entries(headers || {})),
  json: typeof jsonCall === 'function' ? jsonCall : async () => body,
  text: typeof textCall === 'function' ? textCall : async () => JSON.stringify(body)
});

describe('notesController', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns notes list for GET', async () => {
    const storage = {
      listNotes: vi.fn().mockResolvedValue([{ id: 'n1', text: 'hello', createdAt: 1, updatedAt: 1 }])
    };

    const result = await handleNotesRequest(makeRequest({ method: 'GET' }), 'user-1', storage);

    expect(storage.listNotes).toHaveBeenCalledWith('user-1');
    expect(result.status).toBe(200);
    expect(JSON.parse(result.body)).toEqual({
      notes: [{ id: 'n1', text: 'hello', createdAt: 1, updatedAt: 1 }]
    });
  });

  it('creates note for POST and returns 201', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('note-uuid');
    vi.spyOn(Date, 'now').mockReturnValue(1700000000000);

    const storage = {
      createNote: vi.fn().mockImplementation(async (_sub, note) => note)
    };

    const result = await handleNotesRequest(
      makeRequest({
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { note: { text: 'new note' } }
      }),
      'user-1',
      storage
    );

    expect(storage.createNote).toHaveBeenCalledWith('user-1', {
      id: 'note-uuid',
      text: 'new note',
      createdAt: 1700000000,
      updatedAt: 1700000000
    });
    expect(result.status).toBe(201);
    expect(JSON.parse(result.body)).toEqual({
      note: {
        id: 'note-uuid',
        text: 'new note',
        createdAt: 1700000000,
        updatedAt: 1700000000
      }
    });
  });

  it('returns 400 for POST with invalid payload', async () => {
    const storage = { createNote: vi.fn() };

    const result = await handleNotesRequest(
      makeRequest({ method: 'POST', body: { note: { text: 123 } } }),
      'user-1',
      storage
    );

    expect(result.status).toBe(400);
    expect(JSON.parse(result.body)).toEqual({ error: 'note.text must be a string.' });
  });

  it('updates existing note for PUT', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1700000005000);
    const storage = {
      getNote: vi.fn().mockResolvedValue({
        id: 'n1',
        text: 'old',
        createdAt: 1699999999,
        updatedAt: 1699999999
      }),
      updateNote: vi.fn().mockImplementation(async (_sub, note) => note)
    };

    const result = await handleNotesRequest(
      makeRequest({
        method: 'PUT',
        params: { id: 'n1' },
        headers: { 'content-type': 'application/json' },
        body: { note: { text: 'updated' } }
      }),
      'user-1',
      storage
    );

    expect(storage.updateNote).toHaveBeenCalledWith('user-1', {
      id: 'n1',
      text: 'updated',
      createdAt: 1699999999,
      updatedAt: 1700000005
    });
    expect(result.status).toBe(200);
    expect(JSON.parse(result.body).note.text).toBe('updated');
  });

  it('returns 404 for PUT when note is not found', async () => {
    const storage = {
      getNote: vi.fn().mockResolvedValue(null),
      updateNote: vi.fn()
    };

    const result = await handleNotesRequest(
      makeRequest({
        method: 'PUT',
        params: { id: 'missing' },
        body: { note: { text: 'updated' } }
      }),
      'user-1',
      storage
    );

    expect(result.status).toBe(404);
    expect(JSON.parse(result.body)).toEqual({ error: 'Note not found.' });
  });

  it('returns 204 for DELETE when note exists', async () => {
    const storage = {
      getNote: vi.fn().mockResolvedValue({ id: 'n1' }),
      deleteNote: vi.fn().mockResolvedValue()
    };

    const result = await handleNotesRequest(
      makeRequest({ method: 'DELETE', params: { id: 'n1' } }),
      'user-1',
      storage
    );

    expect(storage.deleteNote).toHaveBeenCalledWith('user-1', 'n1');
    expect(result).toEqual({ status: 204 });
  });

  it('returns 404 for DELETE when note is not found', async () => {
    const storage = {
      getNote: vi.fn().mockResolvedValue(null),
      deleteNote: vi.fn()
    };

    const result = await handleNotesRequest(
      makeRequest({ method: 'DELETE', params: { id: 'missing' } }),
      'user-1',
      storage
    );

    expect(result.status).toBe(404);
    expect(JSON.parse(result.body)).toEqual({ error: 'Note not found.' });
  });
});