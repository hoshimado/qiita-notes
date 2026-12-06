const crypto = require('node:crypto');

const createJsonResponse = (body, status = 200) => ({
  status,
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(body)
});

const parseJsonBody = async (request) => {
  try {
    const contentType = request.headers && request.headers.get
      ? request.headers.get('content-type') || request.headers.get('Content-Type')
      : null;

    if (contentType && contentType.indexOf('application/json') !== -1 && typeof request.json === 'function') {
      return await request.json();
    }

    const text = typeof request.text === 'function' ? await request.text() : null;
    return text ? JSON.parse(text) : {};
  } catch (error) {
    return null;
  }
};

const getPathId = (request) => {
  if (!request.params) {
    return undefined;
  }
  if (typeof request.params.get === 'function') {
    return request.params.get('id');
  }
  return request.params.id;
};

const unixEpochSeconds = () => Math.floor(Date.now() / 1000);

const hasValidText = (value) => typeof value === 'string';

const handleNotesRequest = async (request, sub, notesStorage) => {
  const method = request.method && request.method.toUpperCase();
  const id = getPathId(request);

  if (method === 'GET') {
    const notes = await notesStorage.listNotes(sub);
    return createJsonResponse({ notes });
  }

  if (method === 'POST') {
    const body = await parseJsonBody(request);
    if (!body || !body.note || typeof body.note !== 'object') {
      return createJsonResponse({ error: 'Request body must include "note" object.' }, 400);
    }

    if (!hasValidText(body.note.text)) {
      return createJsonResponse({ error: 'note.text must be a string.' }, 400);
    }

    const now = unixEpochSeconds();
    const note = {
      id: crypto.randomUUID(),
      text: body.note.text,
      createdAt: now,
      updatedAt: now
    };

    const created = await notesStorage.createNote(sub, note);
    return createJsonResponse({ note: created }, 201);
  }

  if (method === 'PUT') {
    if (!id) {
      return createJsonResponse({ error: 'Note id is required in the path.' }, 400);
    }

    const body = await parseJsonBody(request);
    if (!body || !body.note || typeof body.note !== 'object') {
      return createJsonResponse({ error: 'Request body must include "note" object.' }, 400);
    }

    if (!hasValidText(body.note.text)) {
      return createJsonResponse({ error: 'note.text must be a string.' }, 400);
    }

    const existing = await notesStorage.getNote(sub, id);
    if (!existing) {
      return createJsonResponse({ error: 'Note not found.' }, 404);
    }

    const updatedNote = {
      id: existing.id,
      text: body.note.text,
      createdAt: existing.createdAt,
      updatedAt: unixEpochSeconds()
    };

    const saved = await notesStorage.updateNote(sub, updatedNote);
    return createJsonResponse({ note: saved });
  }

  if (method === 'DELETE') {
    if (!id) {
      return createJsonResponse({ error: 'Note id is required in the path.' }, 400);
    }

    const existing = await notesStorage.getNote(sub, id);
    if (!existing) {
      return createJsonResponse({ error: 'Note not found.' }, 404);
    }

    await notesStorage.deleteNote(sub, id);
    return { status: 204 };
  }

  return createJsonResponse({ error: 'Method not allowed.' }, 405);
};

module.exports = {
  createJsonResponse,
  parseJsonBody,
  getPathId,
  handleNotesRequest
};