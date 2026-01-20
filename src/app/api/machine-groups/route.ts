import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'

export async function GET() {
  try {
    const groups = await prisma.machineGroup.findMany({
      include: {
        _count: {
          select: { machines: true },
        },
      },
      orderBy: { name: 'asc' },
    })

    return NextResponse.json(groups)
  } catch (error) {
    console.error('Error fetching machine groups:', error)
    return NextResponse.json({ error: 'Failed to fetch machine groups' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, description } = body

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const group = await prisma.machineGroup.create({
      data: {
        name,
        description,
      },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'MachineGroup',
        entityId: group.id,
        changes: JSON.stringify({ before: null, after: group }),
      },
    })

    return NextResponse.json(group, { status: 201 })
  } catch (error) {
    console.error('Error creating machine group:', error)
    return NextResponse.json({ error: 'Failed to create machine group' }, { status: 500 })
  }
}
