import prisma from './prisma'
import { ValidationResult, PartStatus, SkillType } from '@/types'

// ============================================================================
// OPERATOR ASSIGNMENT VALIDATION
// ============================================================================

export async function validateOperatorAssignment(
  operatorId: string,
  machineId: string,
  shiftInstanceId: string,
  partId?: string | null
): Promise<ValidationResult> {
  const errors: string[] = []
  const warnings: string[] = []

  // Get operator with skills
  const operator = await prisma.user.findUnique({
    where: { id: operatorId },
    include: {
      skills: {
        include: {
          machine: true,
          process: true,
        },
      },
      operatorAssignments: {
        include: {
          scheduleAssignment: {
            include: {
              shiftInstance: true,
              part: true,
            },
          },
        },
      },
    },
  })

  if (!operator) {
    errors.push('Operator not found')
    return { valid: false, errors, warnings }
  }

  if (!operator.active) {
    errors.push('Operator is not active')
    return { valid: false, errors, warnings }
  }

  // Get machine with required processes
  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
    include: {
      machineProcesses: {
        where: { required: true },
        include: { process: true },
      },
    },
  })

  if (!machine) {
    errors.push('Machine not found')
    return { valid: false, errors, warnings }
  }

  // Check machine-specific skill
  const hasMachineSkill = operator.skills.some(
    (s) => s.type === SkillType.MACHINE && s.machineId === machineId
  )

  // Check required process skills
  const requiredProcesses = machine.machineProcesses.map((mp) => mp.process)
  const missingProcesses: string[] = []

  for (const process of requiredProcesses) {
    const hasProcessSkill = operator.skills.some(
      (s) => s.type === SkillType.PROCESS && s.processId === process.id
    )
    if (!hasProcessSkill) {
      missingProcesses.push(process.name)
    }
  }

  if (!hasMachineSkill && missingProcesses.length > 0) {
    errors.push(
      `Operator lacks required skills: Machine qualification for ${machine.name} or process skills: ${missingProcesses.join(', ')}`
    )
  } else if (!hasMachineSkill) {
    warnings.push(`Operator does not have specific qualification for ${machine.name}`)
  }

  // Get shift instance to check for concurrent assignments
  const shiftInstance = await prisma.shiftInstance.findUnique({
    where: { id: shiftInstanceId },
  })

  if (!shiftInstance) {
    errors.push('Shift not found')
    return { valid: false, errors, warnings }
  }

  // Check part status for prove-out constraint
  let isProveOutPart = false
  if (partId) {
    const part = await prisma.part.findUnique({
      where: { id: partId },
    })
    if (part && part.status === PartStatus.IN_PROCESS_DEVELOPMENT) {
      isProveOutPart = true
    }
  }

  // Count concurrent assignments for this operator in this shift
  const concurrentAssignments = operator.operatorAssignments.filter((oa) => {
    const sa = oa.scheduleAssignment
    return (
      sa.shiftInstanceId === shiftInstanceId ||
      (sa.shiftInstance.date.toISOString().split('T')[0] ===
        shiftInstance.date.toISOString().split('T')[0] &&
        sa.shiftInstance.startTime === shiftInstance.startTime)
    )
  })

  // Get system settings for max machines
  const maxMachinesSetting = await prisma.systemSetting.findUnique({
    where: { key: 'maxMachinesPerOperator' },
  })
  const maxProveOutSetting = await prisma.systemSetting.findUnique({
    where: { key: 'maxMachinesForProveOut' },
  })

  const maxMachines = maxMachinesSetting ? JSON.parse(maxMachinesSetting.value) : 3
  const maxProveOut = maxProveOutSetting ? JSON.parse(maxProveOutSetting.value) : 1

  // Check if any existing assignment is prove-out
  const hasExistingProveOut = concurrentAssignments.some(
    (oa) => oa.scheduleAssignment.part?.status === PartStatus.IN_PROCESS_DEVELOPMENT
  )

  if (isProveOutPart) {
    if (concurrentAssignments.length > 0) {
      errors.push(
        `Operator can only be assigned to ${maxProveOut} machine when running prove-out parts`
      )
    }
  } else if (hasExistingProveOut) {
    errors.push('Operator is already assigned to a prove-out part and cannot take additional machines')
  } else if (concurrentAssignments.length >= maxMachines) {
    warnings.push(
      `Operator is already assigned to ${concurrentAssignments.length} machines this shift (max ${maxMachines})`
    )
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

// ============================================================================
// PART-MACHINE COMPATIBILITY VALIDATION
// ============================================================================

export async function validatePartMachineCompatibility(
  partId: string,
  machineId: string
): Promise<ValidationResult> {
  const errors: string[] = []
  const warnings: string[] = []

  const partMachine = await prisma.partMachine.findUnique({
    where: {
      partId_machineId: {
        partId,
        machineId,
      },
    },
    include: {
      part: true,
      machine: true,
    },
  })

  if (!partMachine) {
    const part = await prisma.part.findUnique({ where: { id: partId } })
    const machine = await prisma.machine.findUnique({ where: { id: machineId } })

    if (!part) {
      errors.push('Part not found')
    } else if (!machine) {
      errors.push('Machine not found')
    } else {
      errors.push(`Part ${part.partNumber} is not compatible with machine ${machine.name}`)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

// ============================================================================
// WEEKEND SHIFT VALIDATION
// ============================================================================

export async function validateWeekendShiftAvailability(
  weekStart: string,
  isToolChange: boolean
): Promise<ValidationResult> {
  const errors: string[] = []
  const warnings: string[] = []

  if (!isToolChange) {
    // For regular weekend shifts, check if all tool change shifts are filled
    const toolChangeShifts = await prisma.shiftInstance.findMany({
      where: {
        date: {
          gte: new Date(weekStart),
          lt: new Date(new Date(weekStart).getTime() + 7 * 24 * 60 * 60 * 1000),
        },
        isToolChange: true,
      },
      include: {
        scheduleAssignments: {
          include: {
            operatorAssignments: true,
          },
        },
      },
    })

    for (const shift of toolChangeShifts) {
      const totalOperators = shift.scheduleAssignments.reduce(
        (sum, sa) => sum + sa.operatorAssignments.length,
        0
      )

      if (totalOperators < shift.requiredPeople) {
        warnings.push(
          `Tool change shift on ${shift.date.toISOString().split('T')[0]} requires ${shift.requiredPeople} operators but only has ${totalOperators}`
        )
      }
    }

    if (warnings.length > 0) {
      warnings.unshift('Tool change shifts should be filled before opening regular weekend shifts')
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

// ============================================================================
// SCHEDULE MODIFICATION VALIDATION
// ============================================================================

export async function validateScheduleModification(
  shiftInstanceId: string,
  userId: string
): Promise<ValidationResult> {
  const errors: string[] = []
  const warnings: string[] = []

  const shiftInstance = await prisma.shiftInstance.findUnique({
    where: { id: shiftInstanceId },
  })

  if (!shiftInstance) {
    errors.push('Shift not found')
    return { valid: false, errors, warnings }
  }

  // Check if shift is locked (past)
  if (shiftInstance.locked) {
    errors.push('Cannot modify past/locked shifts')
    return { valid: false, errors, warnings }
  }

  // Check if shift date is in the past
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const shiftDate = new Date(shiftInstance.date)
  shiftDate.setHours(0, 0, 0, 0)

  if (shiftDate < today) {
    errors.push('Cannot modify schedules for past dates')
    return { valid: false, errors, warnings }
  }

  // Check user permissions
  const user = await prisma.user.findUnique({
    where: { id: userId },
  })

  if (!user) {
    errors.push('User not found')
    return { valid: false, errors, warnings }
  }

  if (user.role === 'USER') {
    errors.push('Users cannot modify schedules')
    return { valid: false, errors, warnings }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}
