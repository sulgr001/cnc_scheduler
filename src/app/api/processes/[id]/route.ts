import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()

    const existing = await prisma.process.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Process not found' }, { status: 404 })
    }

    const process = await prisma.process.update({
      where: { id },
      data: body,
    })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'UPDATE',
        entityType: 'Process',
        entityId: id,
        changes: JSON.stringify({ before: existing, after: process }),
      },
    })

    return NextResponse.json(process)
  } catch (error) {
    console.error('Error updating process:', error)
    return NextResponse.json({ error: 'Failed to update process' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const existing = await prisma.process.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Process not found' }, { status: 404 })
    }

    await prisma.process.delete({ where: { id } })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'DELETE',
        entityType: 'Process',
        entityId: id,
        changes: JSON.stringify({ before: existing, after: null }),
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting process:', error)
    return NextResponse.json({ error: 'Failed to delete process' }, { status: 500 })
  }
}
