# CNC Scheduler - Architecture & Data Model

## Overview

A mobile-first web application for scheduling CNC machine shop operations, tracking production metrics, and managing operators across shifts.

## Tech Stack

- **Framework**: Next.js 14 (App Router) + TypeScript
- **Styling**: Tailwind CSS (black/white industrial theme)
- **Database**: SQLite (dev) / PostgreSQL (prod) via Prisma ORM
- **Auth**: NextAuth.js with credentials provider
- **Drag & Drop**: dnd-kit
- **Charts**: Recharts
- **SMS**: Twilio webhook integration

## Data Model

### Core Entities

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DATA MODEL DIAGRAM                              │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│    User      │       │   Machine    │       │    Part      │
├──────────────┤       ├──────────────┤       ├──────────────┤
│ id           │       │ id           │       │ id           │
│ email        │       │ name         │       │ partNumber   │
│ name         │       │ description  │       │ description  │
│ phone        │       │ groupId?     │       │ status       │
│ role         │       │ active       │       │ priority     │
│ active       │       │ createdAt    │       │ dueDate?     │
│ canEnterAnyCounts    │ updatedAt    │       │ customer?    │
│ createdAt    │       └──────┬───────┘       │ notes?       │
│ updatedAt    │              │               │ createdAt    │
└──────┬───────┘              │               │ updatedAt    │
       │                      │               └──────┬───────┘
       │                      │                      │
       ▼                      ▼                      ▼
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│  UserSkill   │       │MachineGroup  │       │PartMachine   │
├──────────────┤       ├──────────────┤       │ (Junction)   │
│ userId       │       │ id           │       ├──────────────┤
│ type         │       │ name         │       │ partId       │
│ machineId?   │       │ description? │       │ machineId    │
│ processId?   │       │ flags        │       └──────────────┘
└──────────────┘       └──────────────┘

┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│   Process    │       │ShiftTemplate │       │ ShiftInstance│
├──────────────┤       ├──────────────┤       ├──────────────┤
│ id           │       │ id           │       │ id           │
│ name         │       │ name         │       │ templateId   │
│ description  │       │ startTime    │       │ date         │
│ createdAt    │       │ endTime      │       │ startTime    │
│ updatedAt    │       │ daysOfWeek   │       │ endTime      │
└──────────────┘       │ isToolChange │       │ isToolChange │
                       │ requiredPpl  │       │ requiredPpl  │
┌──────────────┐       │ active       │       │ locked       │
│ProcessMachine│       │ effectiveFrom│       └──────────────┘
│ (Junction)   │       │ effectiveTo? │
├──────────────┤       └──────────────┘
│ processId    │
│ machineId    │
│ required     │
└──────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                           SCHEDULE ASSIGNMENT                                │
└─────────────────────────────────────────────────────────────────────────────┘

┌────────────────────┐
│ ScheduleAssignment │
├────────────────────┤
│ id                 │
│ machineId          │──────► Machine
│ shiftInstanceId    │──────► ShiftInstance
│ partId?            │──────► Part (nullable for tool change shifts)
│ notes              │
│ status             │ (scheduled, blocked, setup, maintenance)
│ completedQty       │
│ scrappedQty        │
│ createdAt          │
│ updatedAt          │
│ createdById        │──────► User (audit)
└────────┬───────────┘
         │
         ▼
┌────────────────────┐
│OperatorAssignment  │
├────────────────────┤
│ id                 │
│ scheduleAssignmentId│──────► ScheduleAssignment
│ userId             │──────► User
│ priorityRank       │ (calculated from part priority)
│ createdAt          │
└────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                              AUDIT & HISTORY                                 │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│  AuditLog    │       │  CallOut     │       │WeekendSignup │
├──────────────┤       ├──────────────┤       ├──────────────┤
│ id           │       │ id           │       │ id           │
│ userId       │       │ userId       │       │ userId       │
│ action       │       │ date         │       │ weekOf       │
│ entityType   │       │ type         │       │ shiftType    │
│ entityId     │       │ reason?      │       │ status       │
│ changes      │       │ notifiedAt   │       │ createdAt    │
│ timestamp    │       │ processedAt  │       └──────────────┘
└──────────────┘       │ smsBody?     │
                       └──────────────┘
```

### Key Relationships

1. **User → Skills**: Users have skills via `UserSkill` junction table
   - Machine-specific: `type='machine'`, links to specific `machineId`
   - Process-based: `type='process'`, links to specific `processId`

2. **Part → Machines**: Parts are compatible with specific machines via `PartMachine`

3. **Process → Machines**: Processes can be required/allowed on machines via `ProcessMachine`

4. **Schedule Structure**:
   - `ShiftTemplate` defines recurring shift patterns
   - `ShiftInstance` is a concrete shift on a specific date (snapshot of template)
   - `ScheduleAssignment` is a machine+shift+part combination
   - `OperatorAssignment` links operators to schedule assignments

### Scheduling Rules

1. **Operator Assignment Validation**:
   - Operator must have machine-specific skill OR required process skill for that machine
   - Parts in "prove-out" status: operator limited to 1 machine per shift
   - Stable parts: operator can be assigned up to 3 machines per shift

2. **Weekend Logic**:
   - Tool change shifts require 2 operators each
   - All tool change shifts for a weekend must be filled before regular weekend shifts open
   - Volunteer signup tracked in `WeekendSignup` table

3. **Priority Display**:
   - When operator has multiple concurrent assignments, show "Priority X of Y"
   - Priority derived from Part.priority field (lower number = higher priority)

### Historical Integrity

1. **Shift Snapshots**: `ShiftInstance` stores actual times at creation
2. **Schedule Immutability**: Past schedules (date < today) are read-only
3. **Audit Trail**: All changes logged to `AuditLog` with before/after JSON
4. **2-Year Retention**: Automated cleanup of records older than 2 years

## API Routes

```
/api/auth/*           - NextAuth endpoints
/api/machines         - CRUD machines
/api/machine-groups   - CRUD machine groups
/api/parts            - CRUD parts + priority reorder
/api/users            - CRUD users + skills
/api/processes        - CRUD processes
/api/shifts           - CRUD shift templates
/api/schedule         - Schedule assignments
  GET    ?week=2024-01-15&machineId=...
  POST   (create assignment)
  PATCH  (update assignment)
  DELETE (remove assignment)
/api/schedule/copy-week  - Copy week forward
/api/schedule/fill-week  - Fill operator for week
/api/metrics          - Production metrics queries
/api/audit            - Audit log queries
/api/webhooks/sms     - Twilio incoming SMS
/api/callouts         - Call-out management
/api/weekend-signup   - Weekend volunteer management
```

## Page Structure

```
/                     - Redirect to /schedule
/login                - Authentication
/schedule             - Main drag-and-drop scheduler (week view)
/parts                - Part list with priority drag reorder
/people               - User list with skills management
/reports              - Production dashboards
/admin/shifts         - Shift template management
/admin/processes      - Process definitions
/admin/machines       - Machine management
/admin/audit          - Audit log viewer
/admin/settings       - System settings (SMS, notifications)
/profile              - Current user profile + call-out status
```

## Mobile-First Design Principles

1. **Bottom Navigation**: Primary nav fixed at bottom for thumb access
2. **Swipe Gestures**: Swipe between days/weeks on schedule
3. **Compact Cards**: Condensed info with expand-on-tap for details
4. **Touch Targets**: Minimum 44px touch targets
5. **Pull to Refresh**: Standard mobile pattern for data refresh

## Security Model

| Role   | View Schedule | Edit Schedule | Edit Parts | Edit Users | Admin Settings |
|--------|---------------|---------------|------------|------------|----------------|
| User   | ✓             | Own status    | -          | -          | -              |
| Editor | ✓             | ✓             | ✓          | ✓ (limited)| -              |
| Admin  | ✓             | ✓             | ✓          | ✓          | ✓              |

## Environment Variables

```env
DATABASE_URL=file:./dev.db
NEXTAUTH_SECRET=<random-secret>
NEXTAUTH_URL=http://localhost:3000
TWILIO_ACCOUNT_SID=<optional>
TWILIO_AUTH_TOKEN=<optional>
TWILIO_PHONE_NUMBER=<optional>
SMTP_HOST=<optional>
SMTP_PORT=<optional>
SMTP_USER=<optional>
SMTP_PASS=<optional>
TZ=America/Los_Angeles
```
