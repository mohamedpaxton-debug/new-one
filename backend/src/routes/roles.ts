import express from 'express';
import { getAllRoles, getAllPermissions, createRole, assignPermissions } from '../controllers/roleController';
import { authenticate, authorize } from '../middleware/auth';

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('roles.view'), getAllRoles);
router.get('/permissions', authorize('roles.view'), getAllPermissions);
router.post('/', authorize('roles.create'), createRole);
router.post('/:id/permissions', authorize('roles.manage_permissions'), assignPermissions);

export default router;
