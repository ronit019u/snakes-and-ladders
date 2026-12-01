// tests/questionSelector.test.js
// Run with: node --test "tests/*.test.js"  (or: npm test)
// Checks question cycling: no repeat inside a cycle, no repeat in a row,
// and a new cycle once the whole bank has been used.
const test = require('node:test');
const assert = require('node:assert');
const { pickQuestion, isQuestionPending, consumeQuestion } = require('../services/questionSelector');

function makeBank(n) {
    return { questions: Array.from({ length: n }, (_, i) => ({ questionId: `q${i + 1}` })) };
}
function makeSession(playerCount = 1) {
    return {
        usedQuestionIds: [],
        pendingQuestionIds: [],
        players: Array.from({ length: playerCount }, (_, i) => ({ playerId: `p${i + 1}` }))
    };
}
// Draw and answer one question for a player.
function draw(db, session, playerId) {
    const q = pickQuestion(db, session, playerId);
    consumeQuestion(session, q.questionId);
    return q.questionId;
}

test('no question repeats until the whole bank has been used', () => {
    const db = makeBank(10), s = makeSession();
    const ids = Array.from({ length: 10 }, () => draw(db, s, 'p1'));
    assert.strictEqual(new Set(ids).size, 10);
});

test('the cycle restarts after the bank is exhausted (no 2005 dead end)', () => {
    const db = makeBank(5), s = makeSession();
    for (let i = 0; i < 5; i++) draw(db, s, 'p1');
    const next = pickQuestion(db, s, 'p1');
    assert.ok(next, 'a question is still returned after the bank is used up');
    assert.strictEqual(s.usedQuestionIds.length, 1);
});

test('a player never gets the same question twice in a row, including across a reset', () => {
    const db = makeBank(4), s = makeSession();
    let previous = null;
    for (let i = 0; i < 200; i++) {
        const id = draw(db, s, 'p1');
        assert.notStrictEqual(id, previous);
        previous = id;
    }
});

test('a bonus question (no playerId) differs from every player\'s last question and updates all players', () => {
    const db = makeBank(6), s = makeSession(3);
    draw(db, s, 'p1'); draw(db, s, 'p2'); draw(db, s, 'p3');
    const lasts = s.players.map(p => p.lastQuestionId);
    const bonus = pickQuestion(db, s);
    assert.ok(!lasts.includes(bonus.questionId));
    assert.ok(s.players.every(p => p.lastQuestionId === bonus.questionId));
});

test('a question stays pending until it is answered', () => {
    const db = makeBank(3), s = makeSession();
    const q = pickQuestion(db, s, 'p1');
    assert.ok(isQuestionPending(s, q.questionId));
    consumeQuestion(s, q.questionId);
    assert.ok(!isQuestionPending(s, q.questionId));
});

test('an appended bank is picked up without a restart', () => {
    const db = makeBank(2), s = makeSession();
    draw(db, s, 'p1'); draw(db, s, 'p1');
    db.questions.push({ questionId: 'q3' });
    assert.strictEqual(draw(db, s, 'p1'), 'q3');
});

test('an empty bank returns null', () => {
    assert.strictEqual(pickQuestion({ questions: [] }, makeSession(), 'p1'), null);
});
