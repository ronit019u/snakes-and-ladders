const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createMongoStore } = require('../services/mongoStore');

function memoryCollection() {
  let document;
  return {
    async findOne(filter) {
      return document?._id === filter._id ? structuredClone(document) : null;
    },
    async updateOne(filter, update, options) {
      if (options?.upsert && !document) {
        document = { _id: filter._id, ...structuredClone(update.$setOnInsert) };
        return { upsertedCount: 1 };
      }
      if (options?.upsert) return { upsertedCount: 0 };
      if (document?._id !== filter._id || document.revision !== filter.revision) {
        return { matchedCount: 0 };
      }
      document.state = structuredClone(update.$set.state);
      document.revision += update.$inc.revision;
      return { matchedCount: 1 };
    }
  };
}

test('seeding an existing database does not overwrite uploaded questions', async () => {
  const collection = memoryCollection();
  const store = createMongoStore(collection);
  const snapshot = { sessions: {}, questions: [{ questionId: 'Q001' }], presetsLibrary: {} };
  assert.equal(await store.seed(snapshot), true);
  assert.equal(await store.seed({ sessions: {}, questions: [] }), false);
  assert.deepEqual(await createMongoStore(collection).read(), snapshot);
});

test('a stale snapshot cannot overwrite a newer MongoDB update', async () => {
  const collection = memoryCollection();
  const first = createMongoStore(collection);
  const second = createMongoStore(collection);
  await first.seed({ sessions: {} });
  const current = await first.read();
  const stale = await second.read();
  current.sessions['0001'] = { players: ['player-one'] };
  await first.write(current);
  stale.sessions['0002'] = { players: ['player-two'] };
  await assert.rejects(second.write(stale), /changed in another process/);
  assert.deepEqual(await second.read(), current);
});

test('storage errors omit database connection details', async () => {
  const store = createMongoStore({
    async findOne() {
      throw new Error('mongodb://username:password@example.invalid');
    }
  });
  await assert.rejects(store.read(), { message: 'Could not read MongoDB game data' });
});
