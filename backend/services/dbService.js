// services/dbService.js
const fs = require('node:fs/promises');
const path = require('path');
const { randomUUID } = require('node:crypto');
const { MongoClient } = require('mongodb');
const { createMongoStore } = require('./mongoStore');

// db.json 的路径（项目根目录）
const DB_PATH = process.env.SNAKEBYTE_DB_FILE || path.join(__dirname, '../db.json');

// 默认数据结构（第一次运行时自动创建）
// services/dbService.js

const defaultDB = {
  sessions: {},
  questions: [
    // 预置 10 道题，方便直接测试
    { questionId: 'Q001', questionText: 'What does HTTP stand for?', options: ['Hyper Text Transfer Protocol', 'High Tech Transfer Protocol', 'Hyper Transfer Text Protocol', 'None of the above'], correctAnswer: 'A' },
    { questionId: 'Q002', questionText: 'What is the default port for HTTPS?', options: ['80', '443', '8080', '22'], correctAnswer: 'B' },
    { questionId: 'Q003', questionText: 'Which of these is a NoSQL database?', options: ['MySQL', 'PostgreSQL', 'MongoDB', 'Oracle'], correctAnswer: 'C' },
    { questionId: 'Q004', questionText: 'What does CSS stand for?', options: ['Cascading Style Sheets', 'Creative Style Sheets', 'Computer Style Sheets', 'Colorful Style Sheets'], correctAnswer: 'A' },
    { questionId: 'Q005', questionText: 'Which HTML tag is used to create a hyperlink?', options: ['<link>', '<a>', '<href>', '<url>'], correctAnswer: 'B' },
    { questionId: 'Q006', questionText: 'What is the correct way to declare a variable in JavaScript?', options: ['var x = 5;', 'variable x = 5;', 'v x = 5;', 'let x: 5;'], correctAnswer: 'A' },
    { questionId: 'Q007', questionText: 'Which protocol is used to send email?', options: ['HTTP', 'FTP', 'SMTP', 'SSH'], correctAnswer: 'C' },
    { questionId: 'Q008', questionText: 'What is the file extension for a Java source file?', options: ['.java', '.class', '.jav', '.js'], correctAnswer: 'A' },
    { questionId: 'Q009', questionText: 'What is the output of 2 + "2" in JavaScript?', options: ['4', '"4"', '"22"', 'Error'], correctAnswer: 'C' },
    { questionId: 'Q010', questionText: 'Which company developed Node.js?', options: ['Google', 'Facebook', 'Microsoft', 'Joyent'], correctAnswer: 'D' }
  ],
  "presetsLibrary": {
    "default": {
      "presetId": "default",
      "displayName": "Default",
      
      "maxPlayers": 25,
      "diceMax": 6,
      "quizTimeout": 15,
      "bonusTimeout": 15,
      "leaderboardDisplayCount": 5,
      
      "flashingTile": {
        "rewardPool": [
          { "type": "rocket", "weight": 5 },
          { "type": "bomb", "weight": 5 },
          { "type": "arrow", "weight": 2 }
        ]
      },
      
      "earthquake": {
        "interval": 60,
        "magnitude": 3
      },
      
      "bonus": {
        "interval": 180,
        "rewards": [
          { "type": "item", "itemType": "rocket", "weight": 4 },
          { "type": "item", "itemType": "bomb", "weight": 2 },
          { "type": "item", "itemType": "arrow", "weight": 2 },
          { "type": "forward", "steps": 3, "weight": 2 }
        ],
        "penaltySteps": 2
      },
      
      "items": {
        "rocket": { "enabled": true, "steps": 5 },
        "bomb": { "enabled": true, "steps": 5 },
        "arrow": { "enabled": true, "steps": 3 }
      }
    }
  }
};

// ---------- 核心读写 ----------

let client;
let mongoStore;
let writeQueue = Promise.resolve();

// Serialize read/modify/write operations in this process. MongoDB's revision
// check also protects against overwrites if two deploys briefly overlap.
function exclusive(operation) {
  return (...args) => {
    const current = writeQueue.then(() => operation(...args));
    writeQueue = current.catch(() => {});
    return current;
  };
}

function validateSnapshot(data) {
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  if (!record(data) || !record(data.sessions) || !Array.isArray(data.questions) ||
      (data.presetsLibrary !== undefined && !record(data.presetsLibrary))) {
    throw new Error('Expected a SnakeByte database with sessions, questions, and optional presetsLibrary');
  }
  return data;
}

async function readSnapshot(file) {
  return validateSnapshot(JSON.parse(await fs.readFile(file, 'utf8')));
}

async function openMongoStore() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;
  let connection;
  try {
    connection = new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10
    });
    await connection.connect();
    const database = connection.db(process.env.MONGODB_DB?.trim() || 'snakebyte');
    await database.command({ ping: 1 });
    client = connection;
    return createMongoStore(database.collection('app_state'));
  } catch {
    if (connection) await connection.close().catch(() => {});
    throw new Error('MongoDB unavailable; check configuration and network access');
  }
}

async function initializeDatabase() {
  const store = await openMongoStore();
  if (!store) return 'local JSON';
  // Import real data before the first start. A later start never replaces it.
  await store.seed(defaultDB);
  mongoStore = store;
  return 'MongoDB';
}

async function closeDatabase() {
  mongoStore = undefined;
  const connection = client;
  client = undefined;
  if (connection) await connection.close();
}

async function importSnapshot(file) {
  const snapshot = await readSnapshot(file);
  const store = await openMongoStore();
  if (!store) throw new Error('Set MONGODB_URI to import data into MongoDB');
  try {
    return await store.seed(snapshot);
  } finally {
    await closeDatabase();
  }
}

async function readDB() {
  if (mongoStore) return mongoStore.read();
  if (process.env.MONGODB_URI?.trim()) throw new Error('MongoDB is not initialized');
  try {
    return await readSnapshot(DB_PATH);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return structuredClone(defaultDB);
  }
}

async function writeDB(data) {
  if (mongoStore) return mongoStore.write(data);
  if (process.env.MONGODB_URI?.trim()) throw new Error('MongoDB is not initialized');
  const tempPath = `${DB_PATH}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), { mode: 0o600 });
    await fs.rename(tempPath, DB_PATH);
  } finally {
    await fs.rm(tempPath, { force: true });
  }
}

// ---------- 工具函数 ----------

// 生成短 ID（用于 sessionId, playerId 等）
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
}
// [NEW] 生成 4 位随机数字房间号（0001–9999）
const MAX_ROOM_ID = 9999;
const MAX_RETRIES = 1000;

function generateRoomId(db) {
    const usedIds = new Set(Object.keys(db.sessions).map(Number));
    
    if (usedIds.size >= MAX_ROOM_ID) {
        throw new Error('No available room ID (max 9999 rooms)');
    }
    
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        const num = Math.floor(Math.random() * MAX_ROOM_ID) + 1; // 1–9999
        if (!usedIds.has(num)) {
            return String(num).padStart(4, '0');
        }
    }
    
    throw new Error('Failed to generate unique room ID');
}

// 根据 sessionId 查找会话
async function findSession(sessionId) {
  const db = await readDB();
  return db.sessions[sessionId] || null;
}

// 根据 sessionId 和 playerId 查找玩家
async function findPlayer(sessionId, playerId) {
  const session = await findSession(sessionId);
  if (!session) return null;
  return session.players.find(p => p.playerId === playerId) || null;
}

// ---------- 导出 ----------
module.exports = {
  readDB,
  writeDB,
  exclusive,
  initializeDatabase,
  closeDatabase,
  importSnapshot,
  generateId,
  findSession,
  findPlayer,
  generateRoomId 
};
