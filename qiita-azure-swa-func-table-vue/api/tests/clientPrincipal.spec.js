const { getUserId } = require('../src/utils/clientPrincipal');

const makeHeader = (payload) => Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');

describe('clientPrincipal', () => {
  it('returns null when header is missing', () => {
    const result = getUserId({ headers: new Map() });
    expect(result).toBeNull();
  });

  it('returns null for invalid base64 payload', () => {
    const result = getUserId({ headers: new Map([['x-ms-client-principal', 'invalid']]) });
    expect(result).toBeNull();
  });

  it('falls back to userId when user_id claim is absent', () => {
    const payload = {
      userId: 'user-456',
      // claims: []　※SWAではclaimsキーを含まない
    };
    const result = getUserId({ headers: new Map([['x-ms-client-principal', makeHeader(payload)]]) });

    expect(result).toEqual({
      userId: 'user-456',
      userDetails: null,
      identityProvider: null,
      // claims: []
    });
  });
});