import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'
import { parseISO, addDays } from 'date-fns'
import {
  validateOperatorAssignment,
  validatePartMachineCompatibility,
  validateScheduleModification,
} from '@/lib/validation'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const weekStartStr = searchParams.get('weekStart')

    if (!weekStartStr) {
      return NextResponse.json({ error: 'weekStart is required' }, { status: 400 })
    }

    const weekStart = parseISO(weekStartStr)
    const weekEnd = addDays(weekStart, 6)

    const assignments = await prisma.scheduleAssignment.findMany({
      where: {
        shiftInstance: {
          date: {
            gte: weekStart,
            lte: weekEnd,
          },
        },
      },
      include: {
        machine: true,
        shiftInstance: {
          include: {
            template: true,
          },
        },
        part: true,
        operatorAssignments: {
          include: {
            user: true,
          },
        },
      },
      orderBy: [
        { shiftInstance: { date: 'asc' } },
        { shiftInstance: { startTime: 'asc' } },
        { machine: { name: 'asc' } },
      ],
    })

    return NextResponse.json(assignments)
  } catch (error) {
    console.error('Error fetching schedule:', error)
    return NextResponse.json({ error: 'Failed to fetch schedule' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { machineId, shiftInstanceId, partId, operatorIds, notes } = body

    if (!machineId || !shiftInstanceId) {
      return NextResponse.json(
        { error: 'machineId and shiftInstanceId are required' },
        { status: 400 }
      )
    }

    // Validate schedule modification is allowed
    const modValidation = await validateScheduleModification(shiftInstanceId, session.user.id)
    if (!modValidation.valid) {
      return NextResponse.json({ error: modValidation.errors.join(', ') }, { status: 400 })
    }

    // Check if assignment already exists
    const existing = await prisma.scheduleAssignment.findUnique({
      where: {
        machineId_shiftInstanceId: {
          machineId,
          shiftInstanceId,
        },
      },
    })

    if (existing) {
      return NextResponse.json(
        { error: 'Assignment already exists for this machine/shift' },
        { status: 400 }
      )
    }

    // Validate part-machine compatibility if part provided
    if (partId) {
      const partValidation = await validatePartMachineCompatibility(partId, machineId)
      if (!partValidation.valid) {
        return NextResponse.json({ error: partValidation.errors.join(', ') }, { status: 400 })
      }
    }

    // Validate operator assignments
    if (operatorIds && operatorIds.length > 0) {
      for (const operatorId of operatorIds) {
        const opValidation = await validateOperatorAssignment(
          operatorId,
          machineId,
          shiftInstanceId,
          partId
        )
        if (!opValidation.valid) {
          return NextResponse.json({ error: opValidation.errors.join(', ') }, { status: 400 })
        }
      }
    }

    // Create assignment
    const assignment = await prisma.scheduleAssignment.create({
      data: {
        machineId,
        shiftInstanceId,
        partId,
        notes,
        createdById: session.user.id,
        operatorAssignments: operatorIds?.length
          ? {
              create: operatorIds.map((operatorId: string) => ({
                userId: operatorId,
              })),
            }
          : undefined,
      },
      include: {
        machine: true,
        shiftInstance: {
          include: {
            template: true,
          },
        },
        part: true,
        operatorAssignments: {
          include: {
            user: true,
          },
        },
      },
    })

    // Update priority ranks for operators
    await updateOperatorPriorityRanks(assignment.operatorAssignments.map((oa) => oa.userId))

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'ScheduleAssignment',
        entityId: assignment.id,
        changes: JSON.stringify({ before: null, after: assignment }),
      },
    })

    return NextResponse.json(assignment, { status: 201 })
  } catch (error) {
    console.error('Error creating assignment:', error)
    return NextResponse.json({ error: 'Failed to create assignment' }, { status: 500 })
  }
}

// Helper function to update priority ranks for operators
async function updateOperatorPriorityRanks(operatorIds: string[]) {
  for (const operatorId of operatorIds) {
    // Get all operator assignments for this user
    const assignments = await prisma.operatorAssignment.findMany({
      where: { userId: operatorId },
      include: {
        scheduleAssignment: {
          include: {
            shiftInstance: true,
            part: true,
          },
        },
      },
    })

    // Group by shift instance (same day/time)
    const groupedByShift = new Map<string, typeof assignments>()
    for (const assignment of assignments) {
      const key = `${assignment.scheduleAssignment.shiftInstance.date.toISOString()}-${assignment.scheduleAssignment.shiftInstance.startTime}`
      if (!groupedByShift.has(key)) {
        groupedByShift.set(key, [])
      }
      groupedByShift.get(key)!.push(assignment)
    }

    // Calculate and update priority ranks for each group
    for (const [, group] of groupedByShift) {
      if (group.length <= 1) {
        // Single assignment, no priority needed
        await prisma.operatorAssignment.update({
          where: { id: group[0].id },
          data: { priorityRank: null },
        })
        continue
      }

      // Sort by part priority (lower = higher priority)
      const sorted = group.sort((a, b) => {
        const priorityA = a.scheduleAssignment.part?.priority ?? 999
        const priorityB = b.scheduleAssignment.part?.priority ?? 999
        return priorityA - priorityB
      })

      // Update ranks
      for (let i = 0; i < sorted.length; i++) {
        await prisma.operatorAssignment.update({
          where: { id: sorted[i].id },
          data: { priorityRank: i + 1 },
        })
      }
    }
  }
}
