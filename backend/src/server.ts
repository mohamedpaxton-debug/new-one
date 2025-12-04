import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

// Import routes
import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import roleRoutes from './routes/roles';
import bookingRoutes from './routes/bookings';
import dashboardRoutes from './routes/dashboard';
import analyticsRoutes from './routes/analytics';
import notificationRoutes from './routes/notifications';
import activityRoutes from './routes/activity';

// Import middleware
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';
import { rateLimiter } from './middleware/rateLimiter';

// Import utilities
import { logger } from './utils/logger';
import { initializeDatabase } from './config/database';

// Load environment variables
dotenv.config();

const app: Application = express();
const httpServer = createServer(app);

// Initialize Socket.IO
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Make io accessible to routes
app.set('io', io);

// =============================================
// MIDDLEWARE
// =============================================

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    }
  }
}));

// CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  optionsSuccessStatus: 200
}));

// Compression
if (process.env.ENABLE_COMPRESSION === 'true') {
  app.use(compression());
}

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', {
    stream: {
      write: (message: string) => logger.info(message.trim())
    }
  }));
}

// Rate limiting
app.use('/api/', rateLimiter);

// =============================================
// HEALTH CHECK
// =============================================

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: '2.0.0'
  });
});

// =============================================
// API ROUTES
// =============================================

const API_PREFIX = process.env.API_PREFIX || '/api';

app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/users`, userRoutes);
app.use(`${API_PREFIX}/roles`, roleRoutes);
app.use(`${API_PREFIX}/bookings`, bookingRoutes);
app.use(`${API_PREFIX}/dashboard`, dashboardRoutes);
app.use(`${API_PREFIX}/analytics`, analyticsRoutes);
app.use(`${API_PREFIX}/notifications`, notificationRoutes);
app.use(`${API_PREFIX}/activity`, activityRoutes);

// API Info
app.get(`${API_PREFIX}`, (req, res) => {
  res.json({
    name: 'Clinic Management System API',
    version: '2.0.0',
    description: 'Modern clinic management with AI analytics',
    endpoints: {
      auth: `${API_PREFIX}/auth`,
      users: `${API_PREFIX}/users`,
      roles: `${API_PREFIX}/roles`,
      bookings: `${API_PREFIX}/bookings`,
      dashboard: `${API_PREFIX}/dashboard`,
      analytics: `${API_PREFIX}/analytics`,
      notifications: `${API_PREFIX}/notifications`,
      activity: `${API_PREFIX}/activity`
    }
  });
});

// =============================================
// SOCKET.IO EVENTS
// =============================================

io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);

  socket.on('authenticate', (token: string) => {
    // Authenticate socket connection
    // Implementation in socket handler
  });

  socket.on('join:user', (userId: string) => {
    socket.join(`user:${userId}`);
    logger.info(`User ${userId} joined their room`);
  });

  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

// Export io for use in other modules
export { io };

// =============================================
// ERROR HANDLERS
// =============================================

app.use(notFoundHandler);
app.use(errorHandler);

// =============================================
// SERVER STARTUP
// =============================================

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Initialize database connection
    await initializeDatabase();
    logger.info('Database connected successfully');

    // Start server
    httpServer.listen(PORT, () => {
      logger.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🏥 Clinic Management System API v2.0.0                 ║
║                                                           ║
║   Server running on: http://localhost:${PORT}              ║
║   Environment: ${process.env.NODE_ENV}                         ║
║   API Prefix: ${API_PREFIX}                                    ║
║                                                           ║
║   Features Enabled:                                       ║
║   ✓ AI Analytics                                         ║
║   ✓ Real-time Notifications                              ║
║   ✓ RBAC Permissions                                     ║
║   ✓ Activity Logging                                     ║
║   ✓ WebSocket Support                                    ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });

    // Graceful shutdown
    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

function gracefulShutdown() {
  logger.info('Received shutdown signal, closing server gracefully...');
  
  httpServer.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });

  // Force close after 30 seconds
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 30000);
}

// Start the server
startServer();

export default app;
