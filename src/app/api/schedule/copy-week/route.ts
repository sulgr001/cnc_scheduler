import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'
import { parseISO, addDays, differenceInDays } from 'date-fns'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { sourceWeekStart, targetWeekStart } = body

    if (!sourceWeekStart || !targetWeekStart) {
      return NextResponse.json(
        { error: 'sourceWeekStart and targetWeekStart are required' },
        { status: 400 }
      )
    }

    const sourceStart = parseISO(sourceWeekStart)
    const targetStart = parseISO(targetWeekStart)
    const sourceEnd = addDays(sourceStart, 6)
    const targetEnd = addDays(targetStart, 6)
    const daysDiff = differenceInDays(targetStart, sourceStart)

    // Get source week assignments
    const sourceAssignments = await prisma.scheduleAssignment.findMany({
      where: {
        shiftInstance: {
          date: {
            gte: sourceStart,
            lte: sourceEnd,
          },
        },
      },
      include: {
        shiftInstance: true,
        operatorAssignments: true,
      },
    })

    // Ensure target week shift instances exist
    const targetShiftInstances = await prisma.shiftInstance.findMany({
      where: {
        date: {
          gte: targetStart,
          lte: targetEnd,
        },
      },
    })

    // Create a mapping from source shift instances to target shift instances
    const shiftMapping = new Map<string, string>()
    for (const sourceAssignment of sourceAssignments) {
      const sourceShift = sourceAssignment.shiftInstance
      const targetDate = addDays(sourceShift.date, daysDiff)

      // Find matching target shift instance (same template, target date)
      const targetShift = targetShiftInstances.find(
        (ts) =>
          ts.templateId === sourceShift.templateId &&
          ts.date.toISOString().split('T')[0] === targetDate.toISOString().split('T')[0]
      )

      if (targetShift) {
        shiftMapping.set(sourceShift.id, targetShift.id)
      }
    }

    // Copy assignments
    let copied = 0
    let skipped = 0

    for (const sourceAssignment of sourceAssignments) {
      const targetShiftId = shiftMapping.get(sourceAssignment.shiftInstanceId)
      if (!targetShiftId) {
        skipped++
        continue
      }

      // Check if assignment already exists in target
      const existing = await prisma.scheduleAssignment.findUnique({
        where: {
          machineId_shiftInstanceId: {
            machineId: sourceAssignment.machineId,
            shiftInstanceId: targetShiftId,
          },
        },
      })

      if (existing) {
        skipped++
        continue
      }

      // Create new assignment (without production counts)
      await prisma.scheduleAssignment.create({
        data: {
          machineId: sourceAssignment.machineId,
          shiftInstanceId: targetShiftId,
          partId: sourceAssignment.partId,
          notes: sourceAssignment.notes,
          status: 'SCHEDULED',
          completedQty: 0,
          scrappedQty: 0,
          createdById: session.user.id,
          operatorAssignments: {
            create: sourceAssignment.operatorAssignments.map((oa) => ({
              userId: oa.userId,
            })),
          },
        },
      })

      copied++
    }

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'ScheduleAssignment',
        entityId: 'bulk-copy',
        changes: JSON.stringify({
          action: 'copyWeek',
          sourceWeekStart,
          targetWeekStart,
          copied,
          skipped,
        }),
      },
    })

    return NextResponse.json({
      success: true,
      copied,
      skipped,
      message: `Copied ${copied} assignments, skipped ${skipped}`,
    })
  } catch (error) {
    console.error('Error copying week:', error)
    return NextResponse.json({ error: 'Failed to copy week' }, { status: 500 })
  }
}
