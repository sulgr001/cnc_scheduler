import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'

export async function GET() {
  try {
    const processes = await prisma.process.findMany({
      orderBy: { name: 'asc' },
    })

    return NextResponse.json(processes)
  } catch (error) {
    console.error('Error fetching processes:', error)
    return NextResponse.json({ error: 'Failed to fetch processes' }, { status: 500 })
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

    const process = await prisma.process.create({
      data: {
        name,
        description,
      },
    })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'Process',
        entityId: process.id,
        changes: JSON.stringify({ before: null, after: process }),
      },
    })

    return NextResponse.json(process, { status: 201 })
  } catch (error) {
    console.error('Error creating process:', error)
    return NextResponse.json({ error: 'Failed to create process' }, { status: 500 })
  }
}
