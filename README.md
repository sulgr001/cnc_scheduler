# CNC Scheduler

A mobile-first web application for CNC machine shop scheduling. Schedule jobs and operators onto machines by shift, track production metrics, manage part priorities, and preserve historical schedule data.

## Features

- **Schedule Management**: Drag-and-drop scheduling of parts and operators onto machine/shift slots
- **Part Priority**: Drag-to-reorder parts by shop priority
- **Operator Skills**: Machine-specific qualifications and process skills
- **Shift Templates**: Configurable shifts including weekend tool change windows
- **Production Tracking**: Per-shift completed and scrapped quantity entry
- **Reports & Dashboards**: Visualize output by machine, part, operator, or day
- **SMS Call-outs**: Operators can text "late" or "not coming" to auto-remove from schedule
- **Audit Log**: Full history of schedule changes
- **Copy Week Forward**: Clone schedules to the next week

## Tech Stack

- **Framework**: Next.js 14 (App Router) + TypeScript
- **Styling**: Tailwind CSS
- **Database**: SQLite (dev) / PostgreSQL (prod) via Prisma
- **Auth**: NextAuth.js
- **Drag & Drop**: dnd-kit
- **Charts**: Recharts

## Prerequisites

- Node.js 18+
- npm or yarn

## Quick Start

1. **Clone and install dependencies**
   ```bash
   cd cnc_scheduler
   npm install
   ```

2. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your settings
   ```

3. **Initialize the database**
   ```bash
   # Generate Prisma client
   npm run db:generate

   # Push schema to database
   npm run db:push

   # Seed with sample data
   npm run db:seed
   ```

4. **Start development server**
   ```bash
   npm run dev
   ```

5. **Open in browser**
   - Navigate to http://localhost:3000
   - Login with demo credentials:
     - Admin: `admin@cnc-shop.com` / `password123`
     - Editor: `supervisor1@cnc-shop.com` / `password123`
     - User: `operator1@cnc-shop.com` / `password123`

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | Database connection string | `file:./dev.db` |
| `NEXTAUTH_SECRET` | Session encryption secret | Required |
| `NEXTAUTH_URL` | App URL for auth callbacks | `http://localhost:3000` |
| `TWILIO_ACCOUNT_SID` | Twilio account SID (optional) | - |
| `TWILIO_AUTH_TOKEN` | Twilio auth token (optional) | - |
| `TWILIO_PHONE_NUMBER` | Twilio phone number (optional) | - |
| `TZ` | Timezone for scheduling | `America/Los_Angeles` |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run tests |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push schema changes |
| `npm run db:migrate` | Run migrations |
| `npm run db:seed` | Seed database |
| `npm run db:studio` | Open Prisma Studio |

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── api/               # API routes
│   ├── (protected)/       # Auth-protected pages
│   └── login/             # Login page
├── components/            # React components
│   ├── schedule/         # Schedule-related components
│   ├── parts/            # Parts management
│   └── people/           # User management
├── lib/                   # Utilities and helpers
│   ├── prisma.ts         # Prisma client
│   ├── auth.ts           # NextAuth config
│   ├── utils.ts          # Utility functions
│   └── validation.ts     # Business rule validation
├── types/                 # TypeScript types
└── __tests__/            # Test files

prisma/
├── schema.prisma          # Database schema
└── seed.ts               # Seed data
```

## User Roles

| Role | Permissions |
|------|-------------|
| **User** | View schedule, update own status (call-out), enter production counts for assigned machines |
| **Editor** | All User permissions + modify schedule, edit parts, edit users (except admin settings) |
| **Admin** | Full access including shift definitions, process management, audit logs, system settings |

## Key Pages

- `/schedule` - Main drag-and-drop schedule planner (week view)
- `/parts` - Part list with priority reordering and status management
- `/people` - User list with skills management
- `/reports` - Production dashboards and metrics
- `/admin/shifts` - Shift template management
- `/admin/processes` - Process skill definitions
- `/admin/audit` - Audit log viewer

## SMS Integration (Twilio)

To enable SMS call-outs:

1. Set up a Twilio account and phone number
2. Configure webhook URL in Twilio: `https://your-domain.com/api/webhooks/sms`
3. Add Twilio credentials to `.env`

Supported messages:
- `late` / `running late` - Marks user as late
- `not coming` / `sick` / `out` - Removes user from all assignments for the day

## Database Migrations

For production deployments with PostgreSQL:

1. Update `DATABASE_URL` in `.env` to your PostgreSQL connection string
2. Update `provider` in `prisma/schema.prisma` to `postgresql`
3. Run migrations: `npm run db:migrate`

## Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch
```

## Production Deployment

1. Build the application:
   ```bash
   npm run build
   ```

2. Set production environment variables

3. Run database migrations:
   ```bash
   npm run db:migrate
   ```

4. Start the server:
   ```bash
   npm start
   ```

## License

MIT
