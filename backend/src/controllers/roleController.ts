import { Request, Response } from 'express';
import { query } from '../config/database';
import { AppError, asyncHandler } from '../middleware/errorHandler';

export const getAllRoles = asyncHandler(async (req: Request, res: Response) => {
  const result = await query(
    `SELECT r.*, 
       COALESCE(json_agg(json_build_object('id', p.id, 'name', p.name, 'displayName', p.display_name, 'module', p.module))
         FILTER (WHERE p.id IS NOT NULL), '[]') as permissions
     FROM roles r
     LEFT JOIN role_permissions rp ON r.id = rp.role_id
     LEFT JOIN permissions p ON rp.permission_id = p.id
     GROUP BY r.id
     ORDER BY r.name`
  );
  
  res.json({ success: true, data: { roles: result.rows } });
});

export const getAllPermissions = asyncHandler(async (req: Request, res: Response) => {
  const result = await query('SELECT * FROM permissions ORDER BY module, name');
  res.json({ success: true, data: { permissions: result.rows } });
});

export const createRole = asyncHandler(async (req: Request, res: Response) => {
  const { name, displayName, description } = req.body;
  
  const result = await query(
    'INSERT INTO roles (name, display_name, description) VALUES ($1, $2, $3) RETURNING *',
    [name, displayName, description]
  );
  
  res.status(201).json({ success: true, message: 'Role created', data: { role: result.rows[0] } });
});

export const assignPermissions = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { permissionIds } = req.body;
  
  await query('DELETE FROM role_permissions WHERE role_id = $1', [id]);
  
  for (const permissionId of permissionIds) {
    await query('INSERT INTO role_permissions (role_id, permission_id, granted_by) VALUES ($1, $2, $3)',
      [id, permissionId, req.user?.userId]);
  }
  
  res.json({ success: true, message: 'Permissions assigned successfully' });
});
