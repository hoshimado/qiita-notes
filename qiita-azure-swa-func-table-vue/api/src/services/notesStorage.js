const { TableClient } = require('@azure/data-tables');

const TABLE_NAME = 'Notes';
const CONNECTION_ENV = 'AZURE_TABLE_STORAGE_CONNECTION_STRING';
const DEFAULT_LOCAL_CONNECTION = 'UseDevelopmentStorage=true';

const getTableClient = () => {
  const connectionString = process.env[CONNECTION_ENV] || DEFAULT_LOCAL_CONNECTION;
  if (!connectionString || typeof connectionString !== 'string') {
    throw new Error(`Environment variable ${CONNECTION_ENV} is required`);
  }

  return TableClient.fromConnectionString(connectionString, TABLE_NAME);
};

const ensureTable = async (client) => {
  try {
    await client.createTable();
  } catch (error) {
    if (error.statusCode === 409 || error.code === 'TableAlreadyExists') {
      return;
    }
    throw error;
  }
};

const toNumber = (value) => {
  if (typeof value === 'number') {
    return value;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toNote = (entity) => ({
  id: entity.RowKey || entity.rowKey,
  text: entity.text,
  createdAt: toNumber(entity.createdAt),
  updatedAt: toNumber(entity.updatedAt)
});

const listNotes = async (userId) => {
  const client = getTableClient();
  await ensureTable(client);

  const escapedUserId = String(userId).replace(/'/g, "''");
  const entities = client.listEntities({ queryOptions: { filter: `PartitionKey eq '${escapedUserId}'` } });

  const notes = [];
  for await (const entity of entities) {
    notes.push(toNote(entity));
  }
  return notes;
};

const getNote = async (userId, id) => {
  const client = getTableClient();
  await ensureTable(client);

  try {
    const entity = await client.getEntity(userId, id);
    return toNote(entity);
  } catch (error) {
    if (error.statusCode === 404 || error.code === 'ResourceNotFound') {
      return null;
    }
    throw error;
  }
};

const createNote = async (userId, note) => {
  const client = getTableClient();
  await ensureTable(client);

  const entity = {
    partitionKey: userId,
    rowKey: note.id,
    text: note.text,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt
  };

  await client.createEntity(entity);
  return {
    id: note.id,
    text: note.text,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt
  };
};

const updateNote = async (userId, note) => {
  const client = getTableClient();
  await ensureTable(client);

  const entity = {
    partitionKey: userId,
    rowKey: note.id,
    text: note.text,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt
  };

  await client.upsertEntity(entity, 'Merge');

  return {
    id: note.id,
    text: note.text,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt
  };
};

const deleteNote = async (userId, id) => {
  const client = getTableClient();
  await ensureTable(client);
  await client.deleteEntity(userId, id);
};

module.exports = {
  listNotes,
  getNote,
  createNote,
  updateNote,
  deleteNote
};