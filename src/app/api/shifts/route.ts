import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'

export async function GET() {
  try {
    const shifts = await prisma.shiftTemplate.findMany({
      orderBy: [{ startTime: 'asc' }, { name: 'asc' }],
    })

    return NextResponse.json(shifts)
  } catch (error) {
    console.error('Error fetching shifts:', error)
    return NextResponse.json({ error: 'Failed to fetch shifts' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, startTime, endTime, daysOfWeek, isToolChange, requiredPeople, active } = body

    if (!name || !startTime || !endTime || !daysOfWeek) {
      return NextResponse.json(
        { error: 'Name, start time, end time, and days of week are required' },
        { status: 400 }
      )
    }

    const shift = await prisma.shiftTemplate.create({
      data: {
        name,
        startTime,
        endTime,
        daysOfWeek,
        isToolChange: isToolChange || false,
        requiredPeople: requiredPeople || 1,
        active: active ?? true,
      },
    })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'ShiftTemplate',
        entityId: shift.id,
        changes: JSON.stringify({ before: null, after: shift }),
      },
    })

    return NextResponse.json(shift, { status: 201 })
  } catch (error) {
    console.error('Error creating shift:', error)
    return NextResponse.json({ error: 'Failed to create shift' }, { status: 500 })
  }
}
