const { createJsonResponseMock, handleNotesRequestMock, notesStorageMock } = vi.hoisted(() => {
  const createJsonResponseMock = vi.fn((body, status) => ({ body, status }));
  const handleNotesRequestMock = vi.fn();
  const notesStorageMock = { listNotes: vi.fn() };

  return { createJsonResponseMock, handleNotesRequestMock, notesStorageMock };
});

vi.mock('@azure/functions', () => ({
  app: {
    http: vi.fn()
  }
}));

let notesHandler;

const buildRequestWithPrincipal = (userId) => {
  const headerValue = Buffer.from(JSON.stringify({ userId })).toString('base64');

  return {
    method: 'GET',
    url: 'http://localhost/api/notes',
    headers: new Map([['x-ms-client-principal', headerValue]])
  };
};

describe('notesHandler', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();

    const notesController = require('../src/controllers/notesController');
    const notesStorage = require('../src/services/notesStorage');

    notesController.createJsonResponse = createJsonResponseMock;
    notesController.handleNotesRequest = handleNotesRequestMock;
    Object.assign(notesStorage, notesStorageMock);

    createJsonResponseMock.mockImplementation((body, status) => ({ body, status }));
    handleNotesRequestMock.mockResolvedValue({ status: 200, body: JSON.stringify({ ok: true }) });

    ({ notesHandler } = require('../src/functions/notes'));
  });

  it('returns 401 when the request has no authenticated principal', async () => {
    const request = { method: 'GET', url: 'http://localhost/api/notes', headers: new Map() };
    const context = { log: vi.fn() };

    const result = await notesHandler(request, context);

    expect(createJsonResponseMock).toHaveBeenCalledWith({ error: 'Authentication required.' }, 401);
    expect(handleNotesRequestMock).not.toHaveBeenCalled();
    expect(result).toEqual({ body: { error: 'Authentication required.' }, status: 401 });
  });

  it('delegates to the controller with the authenticated user id and storage', async () => {
    const expectedResult = { status: 200, body: JSON.stringify({ ok: true }) };
    handleNotesRequestMock.mockResolvedValue(expectedResult);

    const request = buildRequestWithPrincipal('user-1');
    const context = { log: vi.fn() };

    const result = await notesHandler(request, context);

    expect(handleNotesRequestMock).toHaveBeenCalledWith(request, 'user-1', require('../src/services/notesStorage'));
    expect(result).toBe(expectedResult);
    expect(createJsonResponseMock).not.toHaveBeenCalled();
  });

  it('returns 500 and logs the error when the controller throws', async () => {
    const error = new Error('boom');
    handleNotesRequestMock.mockRejectedValue(error);

    const request = buildRequestWithPrincipal('user-1');
    const context = { log: vi.fn() };

    const result = await notesHandler(request, context);

    expect(context.log).toHaveBeenCalledWith('Notes API error', error);
    expect(createJsonResponseMock).toHaveBeenCalledWith({ error: 'Internal server error.' }, 500);
    expect(result).toEqual({ body: { error: 'Internal server error.' }, status: 500 });
  });
});
