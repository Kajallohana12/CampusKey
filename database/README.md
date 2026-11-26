# Database

SQL Server design notes live in [`../docs/DATABASE.md`](../docs/DATABASE.md).

This folder holds:

- ERD exports (`erd.png` / `erd.mmd`)
- Reference-data notes: only the Computer Science and Electrical Engineering
  departments are seeded. No users, passwords or demo accounts are seeded.
- One-time data migration scripts from the archived prototype, if needed

The schema itself is created by EF Core migrations in
`src/CampusKey.Infrastructure/Persistence/Migrations`.
