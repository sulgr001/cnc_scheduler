import type {
  User,
  Machine,
  MachineGroup,
  Part,
  Process,
  ShiftTemplate,
  ShiftInstance,
  ScheduleAssignment,
  OperatorAssignment,
  UserSkill,
  PartMachine,
  MachineProcess,
  AuditLog,
} from '@prisma/client'

// String-based enum constants (matching Prisma schema comments)
export const Role = {
  USER: 'USER',
  EDITOR: 'EDITOR',
  ADMIN: 'ADMIN',
} as const
export type Role = (typeof Role)[keyof typeof Role]

export const PartStatus = {
  IN_PRODUCTION: 'IN_PRODUCTION',
  ON_HOLD: 'ON_HOLD',
  IN_PROCESS_DEVELOPMENT: 'IN_PROCESS_DEVELOPMENT',
} as const
export type PartStatus = (typeof PartStatus)[keyof typeof PartStatus]

export const SkillType = {
  MACHINE: 'MACHINE',
  PROCESS: 'PROCESS',
} as const
export type SkillType = (typeof SkillType)[keyof typeof SkillType]

export const AssignmentStatus = {
  SCHEDULED: 'SCHEDULED',
  BLOCKED: 'BLOCKED',
  SETUP: 'SETUP',
  MAINTENANCE: 'MAINTENANCE',
  COMPLETED: 'COMPLETED',
} as const
export type AssignmentStatus = (typeof AssignmentStatus)[keyof typeof AssignmentStatus]

export const CallOutType = {
  LATE: 'LATE',
  NOT_COMING: 'NOT_COMING',
} as const
export type CallOutType = (typeof CallOutType)[keyof typeof CallOutType]

export const WeekendShiftType = {
  TOOL_CHANGE_SAT_AM: 'TOOL_CHANGE_SAT_AM',
  TOOL_CHANGE_SAT_PM: 'TOOL_CHANGE_SAT_PM',
  TOOL_CHANGE_SUN_AM: 'TOOL_CHANGE_SUN_AM',
  TOOL_CHANGE_SUN_PM: 'TOOL_CHANGE_SUN_PM',
  REGULAR_SAT: 'REGULAR_SAT',
  REGULAR_SUN: 'REGULAR_SUN',
} as const
export type WeekendShiftType = (typeof WeekendShiftType)[keyof typeof WeekendShiftType]

export const WeekendSignupStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  DECLINED: 'DECLINED',
} as const
export type WeekendSignupStatus = (typeof WeekendSignupStatus)[keyof typeof WeekendSignupStatus]

// Extended types with relations
export type UserWithSkills = User & {
  skills: (UserSkill & {
    machine?: Machine | null
    process?: Process | null
  })[]
}

export type MachineWithGroup = Machine & {
  group?: MachineGroup | null
}

export type MachineWithProcesses = Machine & {
  group?: MachineGroup | null
  machineProcesses: (MachineProcess & {
    process: Process
  })[]
}

export type PartWithMachines = Part & {
  partMachines: (PartMachine & {
    machine: Machine
  })[]
}

export type ShiftInstanceWithTemplate = ShiftInstance & {
  template: ShiftTemplate
}

export type ScheduleAssignmentFull = ScheduleAssignment & {
  machine: Machine
  shiftInstance: ShiftInstanceWithTemplate
  part?: Part | null
  operatorAssignments: (OperatorAssignment & {
    user: User
  })[]
}

export type ScheduleSlot = {
  machineId: string
  shiftInstanceId: string
  date: string
  shiftName: string
  startTime: string
  endTime: string
  isToolChange: boolean
  assignment?: ScheduleAssignmentFull
}

export type WeekSchedule = {
  weekStart: string // ISO date of Monday
  machines: MachineWithGroup[]
  shifts: ShiftInstanceWithTemplate[]
  slots: Map<string, ScheduleSlot> // key: `${machineId}-${shiftInstanceId}`
}

// API Request/Response types
export type CreateAssignmentRequest = {
  machineId: string
  shiftInstanceId: string
  partId?: string
  operatorIds?: string[]
  notes?: string
}

export type UpdateAssignmentRequest = {
  partId?: string | null
  operatorIds?: string[]
  notes?: string
  status?: AssignmentStatus
  completedQty?: number
  scrappedQty?: number
}

export type CopyWeekRequest = {
  sourceWeekStart: string // ISO date
  targetWeekStart: string // ISO date
}

export type FillWeekRequest = {
  operatorId: string
  machineId: string
  weekStart: string // ISO date
  shiftTemplateId?: string // Optional: only fill specific shift type
}

export type ReorderPartsRequest = {
  partIds: string[] // Ordered list of part IDs
}

// Dashboard/Report types
export type ProductionMetric = {
  date: string
  machineId?: string
  machineName?: string
  partId?: string
  partNumber?: string
  operatorId?: string
  operatorName?: string
  completedQty: number
  scrappedQty: number
  scrapRate: number
}

export type DashboardFilter = {
  startDate: string
  endDate: string
  machineIds?: string[]
  partIds?: string[]
  operatorIds?: string[]
  groupBy: 'day' | 'week' | 'machine' | 'part' | 'operator'
}

// Validation result
export type ValidationResult = {
  valid: boolean
  errors: string[]
  warnings: string[]
}

// Audit log entry for display
export type AuditLogEntry = AuditLog & {
  user: Pick<User, 'id' | 'name' | 'email'>
  changes: {
    before: Record<string, unknown>
    after: Record<string, unknown>
  }
}
