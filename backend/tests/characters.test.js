// tests/characters.test.js
// Run with: node --test "tests/*.test.js"  (or: npm test)
// Checks the 50-character list and the default-character helper.
const test = require('node:test');
const assert = require('node:assert');
const { CHARACTERS, getCharacter, getNextCharacterId } = require('../services/characters');

test('there are 50 characters', () => {
    assert.strictEqual(CHARACTERS.length, 50);
});

test('every character id and emoji is unique', () => {
    assert.strictEqual(new Set(CHARACTERS.map(c => c.id)).size, 50);
    assert.strictEqual(new Set(CHARACTERS.map(c => c.emoji)).size, 50);
});

test('every character has an id, emoji and name', () => {
    for (const c of CHARACTERS) {
        assert.ok(c.id && c.emoji && c.name, `incomplete entry: ${JSON.stringify(c)}`);
    }
});

test('getCharacter finds a known id and returns null for an unknown one', () => {
    assert.strictEqual(getCharacter('astronaut').name, 'Astronaut');
    assert.strictEqual(getCharacter('not-a-character'), null);
});

test('getNextCharacterId gives the first free character', () => {
    assert.strictEqual(getNextCharacterId([]), CHARACTERS[0].id);
    assert.strictEqual(getNextCharacterId([{ characterId: CHARACTERS[0].id }]), CHARACTERS[1].id);
});

test('25 players can each be given a different default character', () => {
    const players = [];
    for (let i = 0; i < 25; i++) players.push({ characterId: getNextCharacterId(players) });
    assert.strictEqual(new Set(players.map(p => p.characterId)).size, 25);
});

test('the last free character is returned when 49 are taken, and null when all 50 are', () => {
    const taken = CHARACTERS.slice(0, 49).map(c => ({ characterId: c.id }));
    assert.strictEqual(getNextCharacterId(taken), CHARACTERS[49].id);
    taken.push({ characterId: CHARACTERS[49].id });
    assert.strictEqual(getNextCharacterId(taken), null);
});
