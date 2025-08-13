# College ERP - Auth Demo

Quick start for the updated authentication flow using Name + Unique Code + Role dropdown, with role-based protected routes.

## Run

1. Install dependencies:

```bash
npm install
```

2. Start server:

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

## Demo users

- Admin: Name "Alice Admin", Role "Admin", Unique Code `admin123`
- HOD: Name "Henry HOD", Role "HOD", Unique Code `hod123`
- Faculty: Name "Fiona Faculty", Role "Faculty", Unique Code `faculty123`
- Student: Name "Sam Student", Role "Student", Unique Code `student123`
- Parent: Name "Paula Parent", Role "Parent", Unique Code `parent123`
- Librarian: Name "Larry Librarian", Role "Librarian", Unique Code `librarian123`
- Placement Officer: Name "Peter Placement", Role "PlacementOfficer", Unique Code `placement123`

Tokens last for 8 hours. Set `JWT_SECRET` in your environment for production.