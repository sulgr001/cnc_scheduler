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

    const part = await prisma.part.findUnique({
      where: { id },
      include: {
        partMachines: {
          include: {
            machine: true,
          },
        },
      },
    })

    if (!part) {
      return NextResponse.json({ error: 'Part not found' }, { status: 404 })
    }

    return NextResponse.json(part)
  } catch (error) {
    console.error('Error fetching part:', error)
    return NextResponse.json({ error: 'Failed to fetch part' }, { status: 500 })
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

    const existing = await prisma.part.findUnique({
      where: { id },
      include: {
        partMachines: true,
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Part not found' }, { status: 404 })
    }

    const { partNumber, description, status, customer, dueDate, notes, machineIds } = body

    // Update part and machine associations in a transaction
    const part = await prisma.$transaction(async (tx) => {
      // Update part
      const updatedPart = await tx.part.update({
        where: { id },
        data: {
          partNumber: partNumber ?? existing.partNumber,
          description: description !== undefined ? description : existing.description,
          status: status ?? existing.status,
          customer: customer !== undefined ? customer : existing.customer,
          dueDate: dueDate !== undefined ? (dueDate ? new Date(dueDate) : null) : existing.dueDate,
          notes: notes !== undefined ? notes : existing.notes,
        },
      })

      // Update machine associations if provided
      if (machineIds !== undefined) {
        // Remove existing associations
        await tx.partMachine.deleteMany({
          where: { partId: id },
        })

        // Create new associations
        if (machineIds.length > 0) {
          await tx.partMachine.createMany({
            data: machineIds.map((machineId: string) => ({
              partId: id,
              machineId,
            })),
          })
        }
      }

      return updatedPart
    })

    // Fetch updated part with relations
    const fullPart = await prisma.part.findUnique({
      where: { id },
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
        action: 'UPDATE',
        entityType: 'Part',
        entityId: id,
        changes: JSON.stringify({ before: existing, after: fullPart }),
      },
    })

    return NextResponse.json(fullPart)
  } catch (error) {
    console.error('Error updating part:', error)
    return NextResponse.json({ error: 'Failed to update part' }, { status: 500 })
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

    const existing = await prisma.part.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Part not found' }, { status: 404 })
    }

    await prisma.part.delete({
      where: { id },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'DELETE',
        entityType: 'Part',
        entityId: id,
        changes: JSON.stringify({ before: existing, after: null }),
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting part:', error)
    return NextResponse.json({ error: 'Failed to delete part' }, { status: 500 })
  }
}
