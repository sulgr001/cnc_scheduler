import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const machine = await prisma.machine.findUnique({
      where: { id },
      include: {
        group: true,
        machineProcesses: {
          include: {
            process: true,
          },
        },
      },
    })

    if (!machine) {
      return NextResponse.json({ error: 'Machine not found' }, { status: 404 })
    }

    return NextResponse.json(machine)
  } catch (error) {
    console.error('Error fetching machine:', error)
    return NextResponse.json({ error: 'Failed to fetch machine' }, { status: 500 })
  }
}

export async function PATCH(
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
    const { name, description, groupId, active, requiredProcessIds } = body

    // Get current machine for audit log
    const currentMachine = await prisma.machine.findUnique({
      where: { id },
      include: { machineProcesses: true },
    })

    if (!currentMachine) {
      return NextResponse.json({ error: 'Machine not found' }, { status: 404 })
    }

    // Update machine
    const machine = await prisma.machine.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(groupId !== undefined && { groupId: groupId || null }),
        ...(active !== undefined && { active }),
      },
      include: {
        group: true,
        machineProcesses: {
          include: {
            process: true,
          },
        },
      },
    })

    // Update required processes if provided
    if (requiredProcessIds !== undefined) {
      // Delete existing process associations
      await prisma.machineProcess.deleteMany({
        where: { machineId: id },
      })

      // Create new process associations
      if (requiredProcessIds.length > 0) {
        await prisma.machineProcess.createMany({
          data: requiredProcessIds.map((processId: string) => ({
            machineId: id,
            processId,
            required: true,
          })),
        })
      }
    }

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'UPDATE',
        entityType: 'Machine',
        entityId: id,
        changes: JSON.stringify({ before: currentMachine, after: machine }),
      },
    })

    // Fetch updated machine with processes
    const updatedMachine = await prisma.machine.findUnique({
      where: { id },
      include: {
        group: true,
        machineProcesses: {
          include: {
            process: true,
          },
        },
      },
    })

    return NextResponse.json(updatedMachine)
  } catch (error) {
    console.error('Error updating machine:', error)
    return NextResponse.json({ error: 'Failed to update machine' }, { status: 500 })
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

    const machine = await prisma.machine.findUnique({
      where: { id },
    })

    if (!machine) {
      return NextResponse.json({ error: 'Machine not found' }, { status: 404 })
    }

    // Soft delete by setting active to false
    await prisma.machine.update({
      where: { id },
      data: { active: false },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'DELETE',
        entityType: 'Machine',
        entityId: id,
        changes: JSON.stringify({ before: machine, after: { ...machine, active: false } }),
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting machine:', error)
    return NextResponse.json({ error: 'Failed to delete machine' }, { status: 500 })
  }
}
