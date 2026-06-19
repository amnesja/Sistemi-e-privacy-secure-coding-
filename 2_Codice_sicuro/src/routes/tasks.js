const express = require('express');
const taskModel = require('../models/taskModel');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function isValidTaskPayload(title, description, note) {
  return (
    typeof title === 'string' && title.trim().length > 0 && title.trim().length <= 120 &&
    typeof description === 'string' && description.length <= 500 &&
    typeof note === 'string' && note.length <= 1000
  );
}

router.get('/tasks', requireAuth, async (req, res) => {
  const tasks = await taskModel.listTasksByUserId(req.session.user.id);
  res.render('tasks', { user: req.session.user, tasks, error: null });
});

router.post('/tasks', requireAuth, async (req, res) => {
  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();
  const note = String(req.body.note || '').trim();

  if (!isValidTaskPayload(title, description, note)) {
    const tasks = await taskModel.listTasksByUserId(req.session.user.id);
    return res.status(400).render('tasks', {
      user: req.session.user,
      tasks,
      error: 'Dati del task non validi',
    });
  }

  await taskModel.createTask({
    userId: req.session.user.id,
    title,
    description,
    note,
  });

  return res.redirect('/tasks');
});

router.get('/tasks/:id', requireAuth, async (req, res) => {
  const taskId = Number(req.params.id);
  const task = await taskModel.getTaskByIdForUser(taskId, req.session.user.id);

  if (!task) {
    return res.status(404).send('Task non trovato');
  }

  return res.render('task_detail', { user: req.session.user, task, error: null });
});

router.post('/tasks/:id/update', requireAuth, async (req, res) => {
  const taskId = Number(req.params.id);
  const existingTask = await taskModel.getTaskByIdForUser(taskId, req.session.user.id);

  if (!existingTask) {
    return res.status(404).send('Task non trovato');
  }

  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();
  const note = String(req.body.note || '').trim();
  const done = req.body.done === 'on' || req.body.done === '1' || req.body.done === 'true';

  if (!isValidTaskPayload(title, description, note)) {
    return res.status(400).render('task_detail', {
      user: req.session.user,
      task: existingTask,
      error: 'Dati del task non validi',
    });
  }

  await taskModel.updateTaskForUser({
    taskId,
    userId: req.session.user.id,
    title,
    description,
    note,
    done,
  });

  return res.redirect(`/tasks/${taskId}`);
});

router.post('/tasks/:id/delete', requireAuth, async (req, res) => {
  const taskId = Number(req.params.id);
  const deleted = await taskModel.deleteTaskForUser(taskId, req.session.user.id);

  if (!deleted.changes) {
    return res.status(404).send('Task non trovato');
  }

  return res.redirect('/tasks');
});

module.exports = router;
