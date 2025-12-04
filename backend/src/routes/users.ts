import express from 'express';
import { getAllUsers, createUser, updateUser, deleteUser, assignRoles } from '../controllers/userController';
import { authenticate, authorize } from '../middleware/auth';
import { validate, schemas } from '../middleware/validation';

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('users.view'), getAllUsers);
router.post('/', authorize('users.create'), validate(schemas.createUser), createUser);
router.patch('/:id', authorize('users.edit'), validate(schemas.updateUser), updateUser);
router.delete('/:id', authorize('users.delete'), deleteUser);
router.post('/:id/roles', authorize('users.manage_roles'), assignRoles);

export default router;
