const { allAsync, getAsync, runAsync } = require('../config/database');

function listTasksByUserId(userId) {
  return allAsync('SELECT id, user_id AS userId, title, description, note, done, created_at AS createdAt, updated_at AS updatedAt FROM tasks WHERE user_id = ? ORDER BY id DESC', [userId]);
}

function listAllTasks() {
  return allAsync('SELECT id, user_id AS userId, title, description, note, done, created_at AS createdAt, updated_at AS updatedAt FROM tasks ORDER BY id DESC');
}

function getTaskByIdForUser(taskId, userId) {
  return getAsync('SELECT id, user_id AS userId, title, description, note, done, created_at AS createdAt, updated_at AS updatedAt FROM tasks WHERE id = ? AND user_id = ?', [taskId, userId]);
}

function getTaskById(taskId) {
  return getAsync('SELECT id, user_id AS userId, title, description, note, done, created_at AS createdAt, updated_at AS updatedAt FROM tasks WHERE id = ?', [taskId]);
}

function getTasksByUserId(userId) {
  return allAsync('SELECT id, user_id AS userId, title, description, note, done, created_at AS createdAt, updated_at AS updatedAt FROM tasks WHERE user_id = ? ORDER BY id DESC', [userId]);
}

async function createTask({ userId, title, description, note }) {
  const result = await runAsync('INSERT INTO tasks (user_id, title, description, note, done) VALUES (?, ?, ?, ?, 0)', [
    userId,
    title,
    description,
    note,
  ]);

  return getTaskById(result.lastID);
}

function updateTaskForUser({ taskId, userId, title, description, note, done }) {
  return runAsync('UPDATE tasks SET title = ?, description = ?, note = ?, done = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?', [
    title,
    description,
    note,
    done ? 1 : 0,
    taskId,
    userId,
  ]);
}

function deleteTaskForUser(taskId, userId) {
  return runAsync('DELETE FROM tasks WHERE id = ? AND user_id = ?', [taskId, userId]);
}

function deleteTasksByUserId(userId) {
  return runAsync('DELETE FROM tasks WHERE user_id = ?', [userId]);
}

module.exports = {
  createTask,
  deleteTaskForUser,
  deleteTasksByUserId,
  getTaskById,
  getTaskByIdForUser,
  getTasksByUserId,
  listAllTasks,
  listTasksByUserId,
  updateTaskForUser,
};
