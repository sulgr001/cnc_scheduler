import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'
import { validateScheduleModification } from '@/lib/validation'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; operatorAssignmentId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id, operatorAssignmentId } = await params

    // Get existing operator assignment
    const operatorAssignment = await prisma.operatorAssignment.findUnique({
      where: { id: operatorAssignmentId },
      include: {
        scheduleAssignment: {
          include: {
            shiftInstance: true,
          },
        },
      },
    })

    if (!operatorAssignment) {
      return NextResponse.json({ error: 'Operator assignment not found' }, { status: 404 })
    }

    if (operatorAssignment.scheduleAssignmentId !== id) {
      return NextResponse.json({ error: 'Operator assignment does not belong to this schedule' }, { status: 400 })
    }

    // Validate schedule modification is allowed
    const modValidation = await validateScheduleModification(
      operatorAssignment.scheduleAssignment.shiftInstanceId,
      session.user.id
    )
    if (!modValidation.valid) {
      return NextResponse.json({ error: modValidation.errors.join(', ') }, { status: 400 })
    }

    const userId = operatorAssignment.userId

    await prisma.operatorAssignment.delete({
      where: { id: operatorAssignmentId },
    })

    // Update priority ranks for the removed operator
    await updateOperatorPriorityRanks([userId])

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'DELETE',
        entityType: 'OperatorAssignment',
        entityId: operatorAssignmentId,
        changes: JSON.stringify({ before: operatorAssignment, after: null }),
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error removing operator:', error)
    return NextResponse.json({ error: 'Failed to remove operator' }, { status: 500 })
  }
}

// Helper function to update priority ranks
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
        if (group.length === 1) {
          await prisma.operatorAssignment.update({
            where: { id: group[0].id },
            data: { priorityRank: null },
          })
        }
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
