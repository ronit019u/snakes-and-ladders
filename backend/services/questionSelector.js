// services/questionSelector.js
// Shared question picker for pre-roll, snake/ladder and bonus questions.
//
// The session keeps:
//   usedQuestionIds     - questions already used in the current cycle
//   pendingQuestionIds  - questions issued but not answered yet; used to
//                         validate an answer and not reset with the cycle
//
// Each player keeps:
//   lastQuestionId      - the last question that player saw; used so that a
//                         player never receives the same question twice in a row
//
// When every question has been used once, the cycle resets. The player's last
// question is still excluded from the next draw, so the reset boundary cannot
// produce a consecutive repeat.
//
// A personal quiz passes playerId and updates only that player's last question.
// A bonus round passes no playerId: it excludes every player's last question
// and updates every player, because the same question is shown to everyone.

function pickQuestion(db, session, playerId, excludeQuestionId) {
    if (!Array.isArray(session.usedQuestionIds)) session.usedQuestionIds = [];
    if (!Array.isArray(session.pendingQuestionIds)) session.pendingQuestionIds = [];

    const questions = Array.isArray(db.questions) ? db.questions : [];
    if (questions.length === 0) return null;

    const targetPlayers = playerId
        ? session.players.filter(player => player.playerId === playerId)
        : session.players;

    const lastQuestionIds = new Set(
        targetPlayers
            .map(player => player.lastQuestionId)
            .filter(Boolean)
    );

    const isEligible = (question) =>
        question.questionId !== excludeQuestionId &&
        !lastQuestionIds.has(question.questionId) &&
        !session.pendingQuestionIds.includes(question.questionId);

    let available = questions.filter(question =>
        !session.usedQuestionIds.includes(question.questionId) &&
        isEligible(question)
    );

    // All questions have been used once: start a new cycle.
    if (available.length === 0) {
        session.usedQuestionIds = [];
        available = questions.filter(isEligible);

        // Single-question bank (or only the excluded question remains):
        // a repeat is unavoidable, so keep the old behaviour.
        if (available.length === 0) {
            available = questions.filter(question =>
                question.questionId !== excludeQuestionId &&
                !session.pendingQuestionIds.includes(question.questionId)
            );
        }
    }

    if (available.length === 0) return null;

    const selected = available[Math.floor(Math.random() * available.length)];

    session.usedQuestionIds.push(selected.questionId);
    if (!session.pendingQuestionIds.includes(selected.questionId)) {
        session.pendingQuestionIds.push(selected.questionId);
    }

    targetPlayers.forEach(player => {
        player.lastQuestionId = selected.questionId;
    });

    return selected;
}

function isQuestionPending(session, questionId) {
    if (Array.isArray(session.pendingQuestionIds)) {
        return session.pendingQuestionIds.includes(questionId);
    }
    // Sessions created before pendingQuestionIds existed.
    return (session.usedQuestionIds || []).includes(questionId);
}

function consumeQuestion(session, questionId) {
    if (!Array.isArray(session.pendingQuestionIds)) return;
    session.pendingQuestionIds = session.pendingQuestionIds.filter(id => id !== questionId);
}

module.exports = {
    pickQuestion,
    isQuestionPending,
    consumeQuestion
};
