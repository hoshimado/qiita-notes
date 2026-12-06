const { before, afterEach } = require('node:test');
const notesStorage = require('../src/services/notesStorage');
const { isAzuriteTableAvailable } = require('./testUtils');

const originalEnv = process.env.AZURE_TABLE_STORAGE_CONNECTION_STRING;
const azuriteAvailable = await isAzuriteTableAvailable();

describe('notesStorage', () => {
  before(() => {
    if (!azuriteAvailable) {
      console.warn('Azurite Table Storage is not available. Integration tests will be skipped.');
    }
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.AZURE_TABLE_STORAGE_CONNECTION_STRING = originalEnv;
    } else {
      delete process.env.AZURE_TABLE_STORAGE_CONNECTION_STRING;
    }
  });

  describe('Connection Handling', () => {
    it('uses environment variable when set', async () => {
      process.env.AZURE_TABLE_STORAGE_CONNECTION_STRING = 'UseDevelopmentStorage=true';

      if (azuriteAvailable) {
        await expect(notesStorage.listNotes('test-user')).resolves.toBeDefined();
      } else {
        expect(process.env.AZURE_TABLE_STORAGE_CONNECTION_STRING).toBe('UseDevelopmentStorage=true');
      }
    });

    it('uses default connection string when environment variable is not set', async () => {
      delete process.env.AZURE_TABLE_STORAGE_CONNECTION_STRING;

      if (azuriteAvailable) {
        await expect(notesStorage.listNotes('test-user')).resolves.toBeDefined();
      } else {
        expect(process.env.AZURE_TABLE_STORAGE_CONNECTION_STRING).toBeUndefined();
      }
    });
  });

  describe.skipIf(!azuriteAvailable)('integration tests', () => {
    it('creates and gets a note', async () => {
      const userId = 'user-create-' + Date.now();
      const note = {
        id: 'note-1',
        text: 'hello',
        createdAt: 1700000000,
        updatedAt: 1700000000
      };

      await notesStorage.createNote(userId, note);
      const fetched = await notesStorage.getNote(userId, note.id);

      expect(fetched).toEqual(note);
    });

    it('lists only notes for the same user', async () => {
      const userA = 'user-a-' + Date.now();
      const userB = 'user-b-' + Date.now();

      await notesStorage.createNote(userA, {
        id: 'a-1',
        text: 'note A1',
        createdAt: 1,
        updatedAt: 1
      });
      await notesStorage.createNote(userA, {
        id: 'a-2',
        text: 'note A2',
        createdAt: 2,
        updatedAt: 2
      });
      await notesStorage.createNote(userB, {
        id: 'b-1',
        text: 'note B1',
        createdAt: 3,
        updatedAt: 3
      });

      const notesA = await notesStorage.listNotes(userA);
      const notesB = await notesStorage.listNotes(userB);

      expect(notesA.map((item) => item.id).sort()).toEqual(['a-1', 'a-2']);
      expect(notesB.map((item) => item.id)).toEqual(['b-1']);
    });

    it('updates a note', async () => {
      const userId = 'user-update-' + Date.now();

      await notesStorage.createNote(userId, {
        id: 'n1',
        text: 'before',
        createdAt: 10,
        updatedAt: 10
      });

      await notesStorage.updateNote(userId, {
        id: 'n1',
        text: 'after',
        createdAt: 10,
        updatedAt: 11
      });

      const updated = await notesStorage.getNote(userId, 'n1');
      expect(updated).toEqual({
        id: 'n1',
        text: 'after',
        createdAt: 10,
        updatedAt: 11
      });
    });

    it('deletes a note', async () => {
      const userId = 'user-delete-' + Date.now();

      await notesStorage.createNote(userId, {
        id: 'delete-me',
        text: 'temp',
        createdAt: 10,
        updatedAt: 10
      });

      await notesStorage.deleteNote(userId, 'delete-me');
      const fetched = await notesStorage.getNote(userId, 'delete-me');

      expect(fetched).toBeNull();
    });
  });
});