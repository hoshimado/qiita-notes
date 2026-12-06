const parseJsonSafely = async (response) => {
  try {
    return await response.json()
  } catch {
    return null
  }
}

const extractErrorMessage = (response, data) => {
  if (data && typeof data.error === 'string' && data.error.trim() !== '') {
    return data.error
  }

  if (response.statusText && response.statusText.trim() !== '') {
    return response.statusText
  }

  return `HTTP ${response.status}`
}

const requestJson = async (url, options = {}) => {
  const response = await fetch(url, options)
  const data = await parseJsonSafely(response)

  if (!response.ok) {
    throw new Error(extractErrorMessage(response, data))
  }

  return data
}

const resolveClientPrincipal = (payload) => {
  if (payload && typeof payload === 'object' && payload.clientPrincipal) {
    return payload.clientPrincipal
  }

  if (Array.isArray(payload) && payload[0] && payload[0].clientPrincipal) {
    return payload[0].clientPrincipal
  }

  return null
}

const getClaimValue = (principal, type) => {
  if (!Array.isArray(principal?.claims)) {
    return null
  }

  const claim = principal.claims.find((item) => item?.typ === type)
  return claim?.val ?? null
}

export const getCurrentUser = async () => {
  const payload = await requestJson('/.auth/me')
  const principal = resolveClientPrincipal(payload)

  if (!principal || !principal.userId) {
    return null
  }

  return {
    name: getClaimValue(principal, 'name') || principal.userDetails || '',
    user: principal.userDetails || '',
    userId: principal.userId
  }
}

export const getNotes = async () => {
  const payload = await requestJson('/api/notes')
  return Array.isArray(payload?.notes) ? payload.notes : []
}

export const createNote = async (note) => {
  const payload = await requestJson('/api/notes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ note })
  })

  return payload?.note ?? null
}

export const updateNote = async (id, note) => {
  const payload = await requestJson(`/api/notes/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ note })
  })

  return payload?.note ?? null
}

export const deleteNote = async (id) => {
  const response = await fetch(`/api/notes/${id}`, {
    method: 'DELETE'
  })

  if (response.status === 204) {
    return
  }

  const data = await parseJsonSafely(response)

  if (!response.ok) {
    throw new Error(extractErrorMessage(response, data))
  }
}
