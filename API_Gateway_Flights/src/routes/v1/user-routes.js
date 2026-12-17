const express = require('express');
const { userController } = require('../../controllers');

const { authRequestMiddlewares } = require('../../middlewares');
const router = express.Router();

router.post('/signup',authRequestMiddlewares.validateAuthRequest, userController.signUp);
router.post('/signin', authRequestMiddlewares.validateAuthRequest, userController.signIn);
router.get('/me', authRequestMiddlewares.checkAuth, userController.getCurrentUser);

module.exports = router;
