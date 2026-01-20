import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const includeInactive = searchParams.get('includeInactive') === 'true'

    const machines = await prisma.machine.findMany({
      where: includeInactive ? {} : { active: true },
      include: {
        group: true,
        machineProcesses: {
          include: {
            process: true,
          },
        },
      },
      orderBy: [{ group: { name: 'asc' } }, { name: 'asc' }],
    })

    return NextResponse.json(machines)
  } catch (error) {
    console.error('Error fetching machines:', error)
    return NextResponse.json({ error: 'Failed to fetch machines' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, description, groupId } = body

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const machine = await prisma.machine.create({
      data: {
        name,
        description,
        groupId,
      },
      include: {
        group: true,
      },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'Machine',
        entityId: machine.id,
        changes: JSON.stringify({ before: null, after: machine }),
      },
    })

    return NextResponse.json(machine, { status: 201 })
  } catch (error) {
    console.error('Error creating machine:', error)
    return NextResponse.json({ error: 'Failed to create machine' }, { status: 500 })
  }
}
