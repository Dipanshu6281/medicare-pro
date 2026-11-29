# MediCare Pro

A responsive hospital administration portfolio demo built with React, Vite, Node.js, Express and MongoDB. Fictional data only — not for clinical or real patient use.

## Features
- Dashboard with patient and appointment counts, appointment status charts, paid and outstanding invoice totals, and paid invoices grouped by issue month.
- Fictional patient registration and searchable records.
- Staff and doctor accounts, appointment scheduling with duplicate scheduled-slot prevention.
- Demo visit/prescription record text attached to an assigned appointment (no prescribing or clinical decision support).
- Billing, paid status, printable demo invoices and browser Save as PDF.
- Server-enforced role permissions, bcrypt password hashes, expiring JWTs and basic request rate limits.
- Responsive light/dark interface.

## Roles
| Role | Access |
| --- | --- |
| Admin | Patient registration, staff account creation, appointments, read-only demo visit records, billing |
| Doctor | Assigned appointments, their patients, own visit records and scoped dashboard |
| Receptionist | Patient registration, doctor directory, appointments and billing; no visit records |

## Local setup
Node.js 20+ and MongoDB required.

```sh
npm install
cp .env.example .env
```

Set a unique JWT_SECRET of at least 32 characters and a unique ADMIN_PASSWORD of 12–72 bytes in .env. The first startup creates username admin with that password. Subsequent startups do not reset it. Never commit .env. Default database is medicare_demo and default port is 3002.

```sh
npm run build
npm start
```

Open http://127.0.0.1:3002. Sign in as admin with the configured password. Create fictional staff accounts, register a sample patient, schedule an appointment, and test the doctor and receptionist roles in separate browser profiles. To print a demo invoice, open Billing & invoices, create a record and choose Invoice → Print / Save as PDF.

For development, run npm start and npm run dev in separate terminals. Vite uses port 5175.

## Automated checks
npm test runs role and validation unit tests. GitHub Actions runs tests, server syntax checking and frontend build.

## Status
AI-assisted portfolio MVP. No public deployment or clinical use. API integration and browser end-to-end tests, audit trails, account revocation, backups, encryption and compliance review are pending. No real patient records, medication orders, payment processing or clinical advice. Use fictional data only. The default server binds to localhost.
