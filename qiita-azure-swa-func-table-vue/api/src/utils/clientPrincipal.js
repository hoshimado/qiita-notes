const getHeaderValue = (request, name) => {
  if (!request || !request.headers) {
    return null;
  }
  if (typeof request.headers.get === 'function') {
    return request.headers.get(name) || request.headers.get(name.toLowerCase());
  }
  return request.headers[name] || request.headers[name.toLowerCase()] || null;
};

const decodeClientPrincipalHeader = (headerValue) => {
  if (!headerValue || typeof headerValue !== 'string') {
    return null;
  }

  try {
    const decoded = Buffer.from(headerValue, 'base64').toString('utf8');
    return JSON.parse(decoded);
  } catch (error) {
    return null;
  }
};

const getUserId = (request) => {
  const headerValue = getHeaderValue(request, 'x-ms-client-principal');
  if (!headerValue) {
    return null;
  }

  const principal = decodeClientPrincipalHeader(headerValue);
  if (!principal) {
    return null;
  }

  const userId = principal.userId || null;
  if (!userId) {
    return null;
  }

  return {
    userId: userId,
    userDetails: principal.userDetails || null,
    identityProvider: principal.identityProvider || null
  };
};

module.exports = {
  getUserId
};