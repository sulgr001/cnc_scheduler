import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'
import { validateScheduleModification } from '@/lib/validation'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const assignment = await prisma.scheduleAssignment.findUnique({
      where: { id },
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

    if (!assignment) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })
    }

    return NextResponse.json(assignment)
  } catch (error) {
    console.error('Error fetching assignment:', error)
    return NextResponse.json({ error: 'Failed to fetch assignment' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()

    // Get existing assignment
    const existing = await prisma.scheduleAssignment.findUnique({
      where: { id },
      include: {
        machine: true,
        shiftInstance: true,
        part: true,
        operatorAssignments: {
          include: {
            user: true,
          },
        },
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })
    }

    // Check if user can modify
    const isEditor = session.user.role === Role.ADMIN || session.user.role === Role.EDITOR
    const isAssignedOperator = existing.operatorAssignments.some(
      (oa) => oa.userId === session.user.id
    )

    // Operators can only update completedQty and scrappedQty for their own assignments
    if (!isEditor) {
      if (!isAssignedOperator && !session.user.canEnterAnyCounts) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }

      // Only allow count updates
      const allowedFields = ['completedQty', 'scrappedQty']
      const requestedFields = Object.keys(body)
      const hasDisallowedFields = requestedFields.some((f) => !allowedFields.includes(f))

      if (hasDisallowedFields) {
        return NextResponse.json(
          { error: 'You can only update production counts' },
          { status: 403 }
        )
      }
    } else {
      // Validate schedule modification is allowed
      const modValidation = await validateScheduleModification(
        existing.shiftInstanceId,
        session.user.id
      )
      if (!modValidation.valid) {
        return NextResponse.json({ error: modValidation.errors.join(', ') }, { status: 400 })
      }
    }

    const { partId, status, completedQty, scrappedQty, notes } = body

    const updateData: Record<string, unknown> = {}
    if (partId !== undefined) updateData.partId = partId
    if (status !== undefined) updateData.status = status
    if (completedQty !== undefined) updateData.completedQty = completedQty
    if (scrappedQty !== undefined) updateData.scrappedQty = scrappedQty
    if (notes !== undefined) updateData.notes = notes

    const assignment = await prisma.scheduleAssignment.update({
      where: { id },
      data: updateData,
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

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'UPDATE',
        entityType: 'ScheduleAssignment',
        entityId: assignment.id,
        changes: JSON.stringify({ before: existing, after: assignment }),
      },
    })

    return NextResponse.json(assignment)
  } catch (error) {
    console.error('Error updating assignment:', error)
    return NextResponse.json({ error: 'Failed to update assignment' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const existing = await prisma.scheduleAssignment.findUnique({
      where: { id },
      include: {
        shiftInstance: true,
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })
    }

    // Validate schedule modification is allowed
    const modValidation = await validateScheduleModification(
      existing.shiftInstanceId,
      session.user.id
    )
    if (!modValidation.valid) {
      return NextResponse.json({ error: modValidation.errors.join(', ') }, { status: 400 })
    }

    await prisma.scheduleAssignment.delete({
      where: { id },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'DELETE',
        entityType: 'ScheduleAssignment',
        entityId: id,
        changes: JSON.stringify({ before: existing, after: null }),
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting assignment:', error)
    return NextResponse.json({ error: 'Failed to delete assignment' }, { status: 500 })
  }
}
