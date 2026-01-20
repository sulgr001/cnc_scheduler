import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'
import { validateOperatorAssignment, validateScheduleModification } from '@/lib/validation'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { operatorId } = body

    if (!operatorId) {
      return NextResponse.json({ error: 'operatorId is required' }, { status: 400 })
    }

    // Get existing assignment
    const assignment = await prisma.scheduleAssignment.findUnique({
      where: { id },
      include: {
        shiftInstance: true,
      },
    })

    if (!assignment) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })
    }

    // Validate schedule modification is allowed
    const modValidation = await validateScheduleModification(
      assignment.shiftInstanceId,
      session.user.id
    )
    if (!modValidation.valid) {
      return NextResponse.json({ error: modValidation.errors.join(', ') }, { status: 400 })
    }

    // Validate operator assignment
    const opValidation = await validateOperatorAssignment(
      operatorId,
      assignment.machineId,
      assignment.shiftInstanceId,
      assignment.partId
    )
    if (!opValidation.valid) {
      return NextResponse.json({ error: opValidation.errors.join(', ') }, { status: 400 })
    }

    // Check if operator already assigned
    const existingOp = await prisma.operatorAssignment.findUnique({
      where: {
        scheduleAssignmentId_userId: {
          scheduleAssignmentId: id,
          userId: operatorId,
        },
      },
    })

    if (existingOp) {
      return NextResponse.json(
        { error: 'Operator already assigned to this slot' },
        { status: 400 }
      )
    }

    // Create operator assignment
    const operatorAssignment = await prisma.operatorAssignment.create({
      data: {
        scheduleAssignmentId: id,
        userId: operatorId,
      },
      include: {
        user: true,
      },
    })

    // Update priority ranks
    await updateOperatorPriorityRanks([operatorId])

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'OperatorAssignment',
        entityId: operatorAssignment.id,
        changes: JSON.stringify({ before: null, after: operatorAssignment }),
      },
    })

    return NextResponse.json(operatorAssignment, { status: 201 })
  } catch (error) {
    console.error('Error adding operator:', error)
    return NextResponse.json({ error: 'Failed to add operator' }, { status: 500 })
  }
}

// Helper function to update priority ranks for operators
async function updateOperatorPriorityRanks(operatorIds: string[]) {
  for (const operatorId of operatorIds) {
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

    const groupedByShift = new Map<string, typeof assignments>()
    for (const assignment of assignments) {
      const key = `${assignment.scheduleAssignment.shiftInstance.date.toISOString()}-${assignment.scheduleAssignment.shiftInstance.startTime}`
      if (!groupedByShift.has(key)) {
        groupedByShift.set(key, [])
      }
      groupedByShift.get(key)!.push(assignment)
    }

    for (const [, group] of groupedByShift) {
      if (group.length <= 1) {
        await prisma.operatorAssignment.update({
          where: { id: group[0].id },
          data: { priorityRank: null },
        })
        continue
      }

      const sorted = group.sort((a, b) => {
        const priorityA = a.scheduleAssignment.part?.priority ?? 999
        const priorityB = b.scheduleAssignment.part?.priority ?? 999
        return priorityA - priorityB
      })

      for (let i = 0; i < sorted.length; i++) {
        await prisma.operatorAssignment.update({
          where: { id: sorted[i].id },
          data: { priorityRank: i + 1 },
        })
      }
    }
  }
}
