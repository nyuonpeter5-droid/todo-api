const express = require('express');
const router = express.Router();
const todoController = require('../controllers/todo.controller');

// All todo routes can be grouped here if you use router-level auth middleware or route-level
router.get('/', todoController.getTodos);
router.get('/:id', todoController.getTodoById);
router.post('/', todoController.createTodo);
router.put('/:id', todoController.updateTodo);
router.delete('/:id', todoController.deleteTodo);

module.exports = router;