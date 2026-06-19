const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const userModel = require('../models/userModel');
const taskModel = require('../models/taskModel');

const router = express.Router();

router.get('/admin', requireAuth, requireAdmin, async (req, res) => {
  const users = await userModel.listUsers();
  const tasks = await taskModel.listAllTasks();
  res.render('admin', { user: req.session.user, users, tasks });
});

router.get('/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const userId = Number(req.params.id);
  const targetUser = await userModel.findById(userId);

  if (!targetUser) {
    return res.status(404).send('Utente non trovato');
  }

  const userTasks = await taskModel.getTasksByUserId(userId);
  return res.render('admin_user_detail', { user: req.session.user, targetUser, userTasks });
});

router.post('/admin/users/:id/delete', requireAuth, requireAdmin, async (req, res) => {
  const userId = Number(req.params.id);

  if (req.session.user.id === userId) {
    return res.status(400).send('Non puoi eliminare il tuo account amministratore attivo');
  }

  const targetUser = await userModel.findById(userId);
  if (!targetUser) {
    return res.status(404).send('Utente non trovato');
  }

  await taskModel.deleteTasksByUserId(userId);
  await userModel.deleteUserById(userId);

  return res.redirect('/admin');
});

module.exports = router;
