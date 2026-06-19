const { allAsync, getAsync, runAsync } = require('../config/database');

async function findById(id) {
  return getAsync('SELECT id, username, password_hash AS passwordHash, role FROM users WHERE id = ?', [id]);
}

async function findByUsername(username) {
  return getAsync('SELECT id, username, password_hash AS passwordHash, role FROM users WHERE username = ?', [username]);
}

async function createUser({ username, passwordHash, role = 'user' }) {
  const result = await runAsync('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)', [
    username,
    passwordHash,
    role,
  ]);

  return findById(result.lastID);
}

async function listUsers() {
  return allAsync('SELECT id, username, role FROM users ORDER BY id ASC');
}

async function deleteUserById(id) {
  return runAsync('DELETE FROM users WHERE id = ?', [id]);
}

module.exports = {
  createUser,
  deleteUserById,
  findById,
  findByUsername,
  listUsers,
};
