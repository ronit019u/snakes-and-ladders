// controllers/quizController.js
const quizService = require('../services/quizService');

// GET /api/question/random/:sessionId
async function getRandomQuestion(req, res) {
    const body = req.body || {};
    const playerId = req.session.playerId || req.query.playerId || body.playerId;
    return res.json(await quizService.getRandomQuestion(req.params.sessionId, playerId));
}

// POST /api/question/validate
async function validateAnswer(req, res) {
    const body = req.body || {};
    const playerId = req.session.playerId || body.playerId;
    const sessionId = req.session.sessionId || body.sessionId;

    const result = await quizService.validateAnswer({
        sessionId,
        playerId,
        questionId: body.questionId,
        selectedOption: body.selectedOption
    });

    return res.json(result);
}

module.exports = {
    getRandomQuestion,
    validateAnswer
};
