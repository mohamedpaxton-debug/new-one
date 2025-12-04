# Modern Clinic Management System

## 🏥 Overview
A complete, modern, intelligent clinic management system with AI analytics, real-time notifications, and flexible RBAC permissions.

## ✨ Key Features

### 🔐 Authentication & Authorization
- Secure JWT-based authentication
- Password hashing with bcrypt
- Session management
- Activity logging
- Profile management
- Optional CAPTCHA support

### 👥 User Management & RBAC
- Flexible Role-Based Access Control
- Dynamic permission assignment
- User creation/deletion
- Role management
- Module visibility control
- Real-time permission updates

### 📊 Main Booking System
- Real-time booking statistics
- Daily performance tracking
- Attendance & no-show metrics
- Trend analysis
- Performance scoring
- Interactive dashboards

### 🤖 AI Analytics Engine
- Pattern detection
- Behavior analysis
- No-show forecasting
- Performance predictions
- Anomaly detection
- Smart recommendations

### 🔔 Notifications System
- Real-time alerts
- Email notifications
- In-app notifications
- Notification history
- Animated popups
- Smart priority handling

### 📈 Reporting & Export
- PDF export
- Excel export
- Daily summaries
- Trend charts
- Performance reports

## 🛠 Tech Stack

### Backend
- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: PostgreSQL 14+
- **ORM**: Prisma
- **Authentication**: JWT, bcrypt
- **Real-time**: Socket.io
- **Validation**: Zod
- **Testing**: Jest

### Frontend
- **Framework**: React 18+
- **Language**: TypeScript
- **State Management**: Context API + React Query
- **Styling**: Tailwind CSS
- **UI Components**: Custom + Headless UI
- **Charts**: Chart.js / Recharts
- **Notifications**: React Hot Toast
- **Export**: jsPDF, xlsx

### Infrastructure
- **Containerization**: Docker
- **Reverse Proxy**: Nginx
- **Process Manager**: PM2
- **Database Backup**: pg_dump

## 📁 Project Structure

```
clinic-management-system/
├── backend/                 # Backend API
│   ├── src/
│   │   ├── controllers/    # Request handlers
│   │   ├── models/         # Data models
│   │   ├── routes/         # API routes
│   │   ├── middleware/     # Custom middleware
│   │   ├── services/       # Business logic
│   │   ├── utils/          # Helper functions
│   │   └── config/         # Configuration
│   └── tests/              # Backend tests
├── frontend/               # React frontend
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── services/      # API services
│   │   ├── hooks/         # Custom hooks
│   │   ├── contexts/      # React contexts
│   │   └── styles/        # CSS/Tailwind
│   └── public/            # Static assets
├── database/              # Database files
│   ├── migrations/        # Database migrations
│   ├── seeds/            # Seed data
│   └── scripts/          # DB scripts
├── docs/                 # Documentation
│   ├── api/             # API docs
│   ├── architecture/    # Architecture docs
│   └── deployment/      # Deployment guides
└── scripts/             # Utility scripts
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd clinic-management-system
```

2. **Install backend dependencies**
```bash
cd backend
npm install
```

3. **Install frontend dependencies**
```bash
cd ../frontend
npm install
```

4. **Setup database**
```bash
cd ../database/scripts
./setup-database.sh
```

5. **Configure environment**
```bash
# Copy example env files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Edit with your configuration
```

6. **Run migrations**
```bash
cd backend
npm run migrate
npm run seed
```

7. **Start development servers**
```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

8. **Access the application**
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- API Docs: http://localhost:5000/api-docs

## 🔧 Configuration

### Environment Variables

#### Backend (.env)
```env
NODE_ENV=development
PORT=5000
DATABASE_URL=postgresql://user:password@localhost:5432/clinic_db
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-password
FRONTEND_URL=http://localhost:3000
```

#### Frontend (.env)
```env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000
VITE_APP_NAME=Clinic Management System
```

## 📚 Documentation

- [API Documentation](docs/api/README.md)
- [Architecture Overview](docs/architecture/README.md)
- [Deployment Guide](docs/deployment/README.md)
- [Migration Guide](docs/MIGRATION.md)
- [QA Checklist](docs/QA_CHECKLIST.md)

## 🧪 Testing

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test

# E2E tests
npm run test:e2e
```

## 📦 Deployment

See [Deployment Guide](docs/deployment/README.md) for detailed instructions.

### Quick Deploy with Docker

```bash
docker-compose up -d
```

## 🔒 Security Features

- JWT token authentication
- Password hashing (bcrypt)
- Rate limiting
- CORS protection
- SQL injection prevention
- XSS protection
- CSRF tokens
- Secure headers (Helmet)
- Input validation
- Activity logging

## 📊 Key Improvements

### ✅ Completed Upgrades
- ✓ Removed doctors table completely
- ✓ Opened all booking tables (no restrictions)
- ✓ Redesigned main booking table
- ✓ Added AI analytics engine
- ✓ Implemented smart notifications
- ✓ Created flexible RBAC system
- ✓ Modernized UI/UX
- ✓ Added real-time updates
- ✓ Implemented export functionality
- ✓ Code optimization
- ✓ Database optimization
- ✓ Security hardening

## 👥 Default Users

After seeding, use these credentials:

**Admin**
- Email: admin@clinic.com
- Password: Admin@123

**Manager**
- Email: manager@clinic.com
- Password: Manager@123

**Staff**
- Email: staff@clinic.com
- Password: Staff@123

## 🤝 Support

For issues and questions, please refer to the documentation or contact the development team.

## 📄 License

Proprietary - All rights reserved

## 🎯 Version

**Current Version**: 2.0.0 (Complete System Overhaul)
**Release Date**: December 2024
