import { Request, Response } from 'express';
import { query } from '../config/database';
import { hashPassword } from '../utils/password';
import { AppError, asyncHandler } from '../middleware/errorHandler';

export const getAllUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page = 1, limit = 50, search, isActive } = req.query;
  const offset = (Number(page) - 1) * Number(limit);
  
  let whereClause = '1=1';
  const params: any[] = [];
  let paramCount = 1;
  
  if (search) {
    params.push(`%${search}%`);
    whereClause += ` AND (username ILIKE $${paramCount} OR email ILIKE $${paramCount} OR first_name ILIKE $${paramCount} OR last_name ILIKE $${paramCount})`;
    paramCount++;
  }
  
  if (isActive !== undefined) {
    params.push(isActive);
    whereClause += ` AND is_active = $${paramCount++}`;
  }
  
  const countResult = await query(`SELECT COUNT(*) as total FROM users WHERE ${whereClause}`, params);
  const total = parseInt(countResult.rows[0].total);
  
  params.push(limit, offset);
  const result = await query(
    `SELECT 
       u.id, u.username, u.email, u.first_name, u.last_name, u.phone,
       u.avatar_url, u.is_active, u.is_verified, u.last_login_at, u.created_at,
       COALESCE(json_agg(json_build_object('id', r.id, 'name', r.name, 'displayName', r.display_name)) 
         FILTER (WHERE r.id IS NOT NULL), '[]') as roles
     FROM users u
     LEFT JOIN user_roles ur ON u.id = ur.user_id
     LEFT JOIN roles r ON ur.role_id = r.id
     WHERE ${whereClause}
     GROUP BY u.id
     ORDER BY u.created_at DESC
     LIMIT $${paramCount++} OFFSET $${paramCount++}`,
    params
  );
  
  res.json({
    success: true,
    data: {
      users: result.rows,
      pagination: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) },
    },
  });
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const { username, email, password, firstName, lastName, phone, roleIds } = req.body;
  
  const existingUser = await query('SELECT id FROM users WHERE username = $1 OR email = $2', [username, email]);
  if (existingUser.rows.length > 0) throw new AppError('Username or email already exists', 409);
  
  const passwordHash = await hashPassword(password);
  const result = await query(
    `INSERT INTO users (username, email, password_hash, first_name, last_name, phone, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, username, email, first_name, last_name, created_at`,
    [username, email, passwordHash, firstName, lastName, phone, req.user?.userId]
  );
  
  const user = result.rows[0];
  
  if (roleIds && roleIds.length > 0) {
    for (const roleId of roleIds) {
      await query('INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $3)', 
        [user.id, roleId, req.user?.userId]);
    }
  }
  
  await query('INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5)',
    [req.user?.userId, 'user.created', 'user', user.id, JSON.stringify({ username, email })]);
  
  res.status(201).json({ success: true, message: 'User created successfully', data: { user } });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { username, email, firstName, lastName, phone, isActive } = req.body;
  
  const result = await query(
    `UPDATE users SET username = COALESCE($1, username), email = COALESCE($2, email),
       first_name = COALESCE($3, first_name), last_name = COALESCE($4, last_name),
       phone = COALESCE($5, phone), is_active = COALESCE($6, is_active),
       updated_by = $7, updated_at = CURRENT_TIMESTAMP
     WHERE id = $8 RETURNING *`,
    [username, email, firstName, lastName, phone, isActive, req.user?.userId, id]
  );
  
  if (result.rows.length === 0) throw new AppError('User not found', 404);
  
  await query('INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5)',
    [req.user?.userId, 'user.updated', 'user', id, JSON.stringify(req.body)]);
  
  res.json({ success: true, message: 'User updated successfully', data: { user: result.rows[0] } });
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  const existing = await query('SELECT * FROM users WHERE id = $1', [id]);
  if (existing.rows.length === 0) throw new AppError('User not found', 404);
  
  await query('DELETE FROM users WHERE id = $1', [id]);
  await query('INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5)',
    [req.user?.userId, 'user.deleted', 'user', id, JSON.stringify(existing.rows[0])]);
  
  res.json({ success: true, message: 'User deleted successfully' });
});

export const assignRoles = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { roleIds } = req.body;
  
  await query('DELETE FROM user_roles WHERE user_id = $1', [id]);
  
  for (const roleId of roleIds) {
    await query('INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $3)', 
      [id, roleId, req.user?.userId]);
  }
  
  res.json({ success: true, message: 'Roles assigned successfully' });
});
