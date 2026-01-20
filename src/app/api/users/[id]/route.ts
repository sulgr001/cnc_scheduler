import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role, SkillType } from '@/types'
import bcrypt from 'bcryptjs'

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

    const existing = await prisma.user.findUnique({
      where: { id },
      include: { skills: true },
    })

    if (!existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Only admins can modify admin users or change roles to admin
    if (
      (existing.role === Role.ADMIN || body.role === Role.ADMIN) &&
      session.user.role !== Role.ADMIN
    ) {
      return NextResponse.json(
        { error: 'Only admins can modify admin users' },
        { status: 403 }
      )
    }

    const {
      name,
      email,
      phone,
      password,
      role,
      active,
      canEnterAnyCounts,
      machineSkillIds,
      processSkillIds,
    } = body

    // Build update data
    const updateData: Record<string, unknown> = {}
    if (name !== undefined) updateData.name = name
    if (email !== undefined) updateData.email = email
    if (phone !== undefined) updateData.phone = phone
    if (role !== undefined && session.user.role === Role.ADMIN) updateData.role = role
    if (active !== undefined) updateData.active = active
    if (canEnterAnyCounts !== undefined) updateData.canEnterAnyCounts = canEnterAnyCounts
    if (password) {
      updateData.passwordHash = await bcrypt.hash(password, 10)
    }

    // Update user and skills in a transaction
    const user = await prisma.$transaction(async (tx) => {
      // Update user
      const updatedUser = await tx.user.update({
        where: { id },
        data: updateData,
      })

      // Update skills if provided
      if (machineSkillIds !== undefined || processSkillIds !== undefined) {
        // Remove existing skills
        await tx.userSkill.deleteMany({
          where: { userId: id },
        })

        // Create new machine skills
        if (machineSkillIds && machineSkillIds.length > 0) {
          await tx.userSkill.createMany({
            data: machineSkillIds.map((machineId: string) => ({
              userId: id,
              type: SkillType.MACHINE,
              machineId,
            })),
          })
        }

        // Create new process skills
        if (processSkillIds && processSkillIds.length > 0) {
          await tx.userSkill.createMany({
            data: processSkillIds.map((processId: string) => ({
              userId: id,
              type: SkillType.PROCESS,
              processId,
            })),
          })
        }
      }

      return updatedUser
    })

    // Fetch updated user with relations
    const fullUser = await prisma.user.findUnique({
      where: { id },
      include: {
        skills: {
          include: {
            machine: true,
            process: true,
          },
        },
      },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'UPDATE',
        entityType: 'User',
        entityId: id,
        changes: JSON.stringify({
          before: { ...existing, passwordHash: '[redacted]' },
          after: { ...fullUser, passwordHash: '[redacted]' },
        }),
      },
    })

    // Remove password hash from response
    const { passwordHash: _, ...sanitizedUser } = fullUser!

    return NextResponse.json(sanitizedUser)
  } catch (error) {
    console.error('Error updating user:', error)
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 })
  }
}
