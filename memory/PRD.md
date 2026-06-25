# Medical Rep Reporting App - PRD

## Overview
A comprehensive medical representative reporting system with mobile app for field MRs and admin panel for management. Built with React Native (Expo) frontend and FastAPI backend with MongoDB.

## Architecture
- **Mobile App (MR Only)**: Expo Router (file-based routing), React Native — for field MRs
- **Admin Web Portal**: HTML/CSS/JS SPA served at `/api/admin-web/` — for administrators
- **Backend**: FastAPI with MongoDB
- **Auth**: JWT-based, admin creates MR credentials

## User Roles
1. **Admin**: System administrator who manages employees, doctors, targets, approvals, configuration
2. **MR (Medical Representative)**: Field worker who marks attendance, visits doctors, tracks expenses

## Features Implemented (MVP)

### Authentication
- [x] JWT-based login for both Admin and MR
- [x] Admin seeded on startup (admin@medrep.com)
- [x] Demo MR seeded on startup (mr1@medrep.com)
- [x] Admin creates MR accounts with credentials
- [x] Role-based routing (admin → admin panel, MR → MR app)
- [x] Secure token storage using expo-secure-store
- [x] Auto-redirect on logout

### Admin Panel
- [x] Dashboard with key stats (total MRs, attendance, doctors, pending approvals)
- [x] Monthly attendance trend chart (6 months)
- [x] Employee management (CRUD - create, list, search, delete MRs)
- [x] Doctor management (CRUD with classification: Nurture/Intent/Activation)
- [x] Chemist management (CRUD - create, list, update, delete)
- [x] Doctor-Chemist bidirectional mapping
- [x] Gift distribution approval/rejection
- [x] Fuel rate configuration (configurable ₹/km)
- [x] Monthly target setting per MR
- [x] 10-day cycle beat plan auto-generation
- [x] Salary configuration (basic + allowances + incentives - deductions)

### MR Mobile App
- [x] Dashboard with attendance status, visit count, fuel expense, target progress
- [x] Target vs Achievement with color-coded progress bar (Green ≥100%, Orange 60-99%, Red <60%)
- [x] Attendance marking with live camera selfie + GPS location capture
- [x] Attendance calendar view and monthly summary
- [x] Beat plan view (today/weekly) with doctor and chemist details
- [x] Fuel expense tracking (Bajaj Freedom 125 CNG) with start/end meter readings
- [x] Gift distribution with live camera photo proof capture
- [x] Automatic distance and expense calculation
- [x] Salary view with earnings and deductions breakdown

### Backend API
- [x] 30+ REST endpoints for all features
- [x] Role-based access control (admin-only, MR-only endpoints)
- [x] Validation (meter reading validation, attendance time check)
- [x] MongoDB with proper _id exclusion

## Features Pending (Phase 2)
- [ ] Live camera capture for attendance selfie (requires device build)
- [ ] GPS verification for doctor visits (requires device build)
- [ ] Photo proof for gift distribution (requires device build)
- [ ] Doctor-Chemist mapping management
- [ ] 10-day cycle beat plan auto-generation
- [ ] Attendance reminder notifications
- [ ] Export reports (PDF/Excel)
- [ ] Visit verification with location matching
- [ ] Salary report generation

## Tech Stack
- **Frontend**: React Native 0.81, Expo SDK 54, Expo Router 6, TypeScript
- **Backend**: FastAPI, Motor (async MongoDB), PyJWT, Passlib (bcrypt)
- **Database**: MongoDB
- **State**: React Context API
- **Storage**: expo-secure-store (tokens), AsyncStorage (general)

## API Endpoints

### Auth
- POST /api/auth/login
- GET /api/auth/me

### Admin
- GET/POST/PUT/DELETE /api/admin/employees
- GET/POST/PUT/DELETE /api/admin/doctors
- GET/POST /api/admin/chemists
- GET/POST /api/admin/beat-plans
- GET/POST/PUT /api/admin/targets
- GET/PUT /api/admin/config
- GET /api/admin/gift-distributions, PUT /api/admin/gift-distributions/:id/status
- POST /api/admin/gift-assignments
- GET /api/admin/attendance
- GET/POST/PUT /api/admin/salary-configs
- GET /api/admin/dashboard
- GET /api/admin/reports/visits
- GET /api/admin/reports/targets

### MR
- GET /api/mr/dashboard
- POST/GET /api/mr/attendance
- GET /api/mr/beat-plan, GET /api/mr/beat-plan/weekly
- POST/GET /api/mr/visits
- POST/GET /api/mr/fuel-expenses
- GET /api/mr/gift-distributions, POST /api/mr/gift-distributions/:id/submit
- GET /api/mr/salary
- GET /api/mr/targets

## Color Coding System
- **Green (#16A34A)**: Target achieved ≥100%
- **Orange (#F97316)**: Target in progress 60-99%
- **Red (#DC2626)**: Target below 60%
