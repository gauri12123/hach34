import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const PORT = process.env.PORT || 3000;

const ROLES = [
  'Admin',
  'HOD',
  'Faculty',
  'Student',
  'Parent',
  'Librarian',
  'PlacementOfficer'
];

// Load users (demo only)
const usersDataPath = path.join(__dirname, 'data', 'users.json');
let users = [];
try {
  const raw = fs.readFileSync(usersDataPath, 'utf-8');
  const parsed = JSON.parse(raw);
  users = parsed.map((u, idx) => ({ id: u.id ?? String(idx + 1), ...u }));
} catch (err) {
  console.error('Failed to read users.json. Ensure /data/users.json exists.', err);
  process.exit(1);
}

// Load domain data (demo only)
function loadJson(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'data', file), 'utf-8')); 
  } catch (e) {
    return [];
  }
}
let departments = loadJson('departments.json');
let faculty = loadJson('faculty.json');
let courses = loadJson('courses.json');
let notifications = loadJson('notifications.json');
let settings = loadJson('settings.json');
let libraryBooks = loadJson('library_books.json');
let timetables = loadJson('timetables.json');
let fees = loadJson('fees.json');

// Ensure users have hashes in memory
for (const user of users) {
  if (!user.uniqueCodeHash && user.uniqueCodePlain) {
    user.uniqueCodeHash = bcrypt.hashSync(user.uniqueCodePlain, 10);
  }
}

function normalizeRole(role) {
  if (!role) return '';
  return String(role).replace(/\s+/g, '').trim();
}

function authenticateJWT(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }
  const token = authHeader.substring('Bearer '.length);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function authorizeRole(...allowedRoles) {
  const allowed = new Set(allowedRoles.map(normalizeRole));
  return (req, res, next) => {
    const userRole = normalizeRole(req.user?.role);
    if (!userRole || !allowed.has(userRole)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' });
    }
    next();
  };
}

app.post('/api/auth/login', (req, res) => {
  const { name, uniqueCode, role } = req.body || {};
  if (!name || !uniqueCode || !role) {
    return res.status(400).json({ error: 'name, uniqueCode, and role are required' });
  }
  const normalizedRole = normalizeRole(role);
  if (!ROLES.map(normalizeRole).includes(normalizedRole)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  const matched = users.find(
    (u) => u.name.toLowerCase().trim() === String(name).toLowerCase().trim() && normalizeRole(u.role) === normalizedRole
  );
  if (!matched) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const ok = bcrypt.compareSync(String(uniqueCode), matched.uniqueCodeHash);
  if (!ok) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign(
    {
      sub: matched.id,
      name: matched.name,
      role: matched.role,
      department: matched.department || null
    },
    JWT_SECRET,
    { expiresIn: '8h' }
  );
  return res.json({ token });
});

app.get('/api/me', authenticateJWT, (req, res) => {
  const me = users.find((u) => String(u.id) === String(req.user.sub));
  if (!me) return res.status(404).json({ error: 'User not found' });
  const { uniqueCodeHash, uniqueCodePlain, ...safe } = me;
  return res.json({ user: safe });
});

// Role-protected demo areas
app.get('/api/secure/admin', authenticateJWT, authorizeRole('Admin'), (req, res) => {
  res.json({ message: 'Admin area accessed', ts: Date.now() });
});
app.get('/api/secure/hod', authenticateJWT, authorizeRole('HOD'), (req, res) => {
  res.json({ message: 'HOD area accessed', ts: Date.now() });
});
app.get('/api/secure/faculty', authenticateJWT, authorizeRole('Faculty'), (req, res) => {
  res.json({ message: 'Faculty area accessed', ts: Date.now() });
});
app.get('/api/secure/student', authenticateJWT, authorizeRole('Student'), (req, res) => {
  res.json({ message: 'Student area accessed', ts: Date.now() });
});
app.get('/api/secure/parent', authenticateJWT, authorizeRole('Parent'), (req, res) => {
  res.json({ message: 'Parent area accessed', ts: Date.now() });
});
app.get('/api/secure/librarian', authenticateJWT, authorizeRole('Librarian'), (req, res) => {
  res.json({ message: 'Librarian area accessed', ts: Date.now() });
});
app.get('/api/secure/placement', authenticateJWT, authorizeRole('PlacementOfficer'), (req, res) => {
  res.json({ message: 'Placement Officer area accessed', ts: Date.now() });
});

// Departments
app.get('/api/departments', authenticateJWT, (req, res) => {
  res.json({ departments });
});
// Faculty listing (Admin/HOD)
app.get('/api/faculty', authenticateJWT, authorizeRole('Admin', 'HOD'), (req, res) => {
  res.json({ faculty });
});
// Courses
app.get('/api/courses', authenticateJWT, (req, res) => {
  res.json({ courses });
});
// Notifications (all roles)
app.get('/api/notifications', authenticateJWT, (req, res) => {
  res.json({ notifications });
});
// Settings (Admin only)
app.get('/api/settings', authenticateJWT, authorizeRole('Admin'), (req, res) => {
  res.json({ settings });
});
// Library books (Librarian + Student + Faculty + Admin)
app.get('/api/library/books', authenticateJWT, authorizeRole('Admin', 'Librarian', 'Student', 'Faculty'), (req, res) => {
  res.json({ books: libraryBooks });
});
// HOD department detail
app.get('/api/hod/department', authenticateJWT, authorizeRole('HOD'), (req, res) => {
  const deptName = req.user.department;
  const dept = departments.find((d) => d.name === deptName);
  res.json({ department: dept || null });
});
// Timetable: my view
app.get('/api/timetable/my', authenticateJWT, (req, res) => {
  const userRole = normalizeRole(req.user.role);
  if (userRole === 'Student') {
    const me = users.find((u) => String(u.id) === String(req.user.sub));
    const entries = timetables.filter((t) => t.department === me?.department && t.semester === me?.semester);
    return res.json({ timetable: entries });
  }
  if (userRole === 'Faculty') {
    const me = users.find((u) => String(u.id) === String(req.user.sub));
    const entries = timetables.filter((t) => t.facultyName === me?.name);
    return res.json({ timetable: entries });
  }
  if (userRole === 'HOD') {
    const entries = timetables.filter((t) => t.department === req.user.department);
    return res.json({ timetable: entries });
  }
  // Default: empty or full based on admin
  if (userRole === 'Admin') {
    return res.json({ timetable: timetables });
  }
  return res.json({ timetable: [] });
});
// Fees: my view
app.get('/api/fees/my', authenticateJWT, (req, res) => {
  const me = users.find((u) => String(u.id) === String(req.user.sub));
  if (!me) return res.status(404).json({ error: 'User not found' });
  const myFees = fees.find((f) => f.department === me.department) || null;
  return res.json({ fee_status: me.fee_status || null, fee_structure: myFees });
});
// Fees: by department (Admin/HOD)
app.get('/api/fees/department/:name', authenticateJWT, authorizeRole('Admin', 'HOD'), (req, res) => {
  const deptName = req.params.name;
  const entry = fees.find((f) => f.department === deptName) || null;
  res.json({ fee_structure: entry });
});

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});