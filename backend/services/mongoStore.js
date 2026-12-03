const STATE_ID = 'snakebyte';

// The existing game updates rooms, questions, and presets as one logical
// snapshot. Keep those updates atomic during the initial MongoDB migration.
function createMongoStore(collection) {
  const revisions = new WeakMap();

  return {
    async seed(state) {
      try {
        const result = await collection.updateOne(
          { _id: STATE_ID },
          { $setOnInsert: { state, revision: 0 } },
          { upsert: true }
        );
        return result.upsertedCount === 1;
      } catch (error) {
        // Two processes can both try to initialize an empty database.
        if (error?.code === 11000) return false;
        throw new Error('Could not initialize MongoDB game data');
      }
    },

    async read() {
      let document;
      try {
        document = await collection.findOne({ _id: STATE_ID });
      } catch {
        throw new Error('Could not read MongoDB game data');
      }
      if (!document?.state || !Number.isSafeInteger(document.revision)) {
        throw new Error('MongoDB game data is missing or invalid');
      }
      revisions.set(document.state, document.revision);
      return document.state;
    },

    async write(state) {
      const revision = revisions.get(state);
      if (revision === undefined) throw new Error('Read game data before writing');
      let result;
      try {
        result = await collection.updateOne(
          { _id: STATE_ID, revision },
          { $set: { state }, $inc: { revision: 1 } }
        );
      } catch {
        throw new Error('Could not save MongoDB game data');
      }
      if (result.matchedCount !== 1) {
        throw new Error('Game data changed in another process; try again');
      }
      revisions.set(state, revision + 1);
    }
  };
}

module.exports = { createMongoStore };
