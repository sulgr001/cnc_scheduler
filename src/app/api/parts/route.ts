import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role, PartStatus } from '@/types'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const status = searchParams.get('status') as PartStatus | null

    const where: { status?: PartStatus } = {}
    if (status) {
      where.status = status
    }

    const parts = await prisma.part.findMany({
      where,
      include: {
        partMachines: {
          include: {
            machine: true,
          },
        },
      },
      orderBy: { priority: 'asc' },
    })

    return NextResponse.json(parts)
  } catch (error) {
    console.error('Error fetching parts:', error)
    return NextResponse.json({ error: 'Failed to fetch parts' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { partNumber, description, status, priority, dueDate, customer, notes, machineIds } = body

    if (!partNumber) {
      return NextResponse.json({ error: 'Part number is required' }, { status: 400 })
    }

    // Get max priority if not provided
    let finalPriority = priority
    if (finalPriority === undefined) {
      const maxPriority = await prisma.part.aggregate({
        _max: { priority: true },
      })
      finalPriority = (maxPriority._max.priority || 0) + 1
    }

    const part = await prisma.part.create({
      data: {
        partNumber,
        description,
        status: status || PartStatus.IN_PRODUCTION,
        priority: finalPriority,
        dueDate: dueDate ? new Date(dueDate) : null,
        customer,
        notes,
        partMachines: machineIds?.length
          ? {
              create: machineIds.map((machineId: string) => ({
                machineId,
              })),
            }
          : undefined,
      },
      include: {
        partMachines: {
          include: {
            machine: true,
          },
        },
      },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'Part',
        entityId: part.id,
        changes: JSON.stringify({ before: null, after: part }),
      },
    })

    return NextResponse.json(part, { status: 201 })
  } catch (error) {
    console.error('Error creating part:', error)
    return NextResponse.json({ error: 'Failed to create part' }, { status: 500 })
  }
}

// Reorder parts priority
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { partIds } = body

    if (!Array.isArray(partIds)) {
      return NextResponse.json({ error: 'partIds array is required' }, { status: 400 })
    }

    // Update priorities in transaction
    await prisma.$transaction(
      partIds.map((id, index) =>
        prisma.part.update({
          where: { id },
          data: { priority: index + 1 },
        })
      )
    )

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'UPDATE',
        entityType: 'Part',
        entityId: 'bulk',
        changes: JSON.stringify({ action: 'reorder', partIds }),
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error reordering parts:', error)
    return NextResponse.json({ error: 'Failed to reorder parts' }, { status: 500 })
  }
}
