import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'
import bcrypt from 'bcryptjs'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const active = searchParams.get('active')

    const where: { active?: boolean } = {}
    if (active === 'true') {
      where.active = true
    }

    const users = await prisma.user.findMany({
      where,
      include: {
        skills: {
          include: {
            machine: true,
            process: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    })

    // Remove password hashes from response
    const sanitizedUsers = users.map(({ passwordHash, ...user }) => user)

    return NextResponse.json(sanitizedUsers)
  } catch (error) {
    console.error('Error fetching users:', error)
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== Role.ADMIN && session.user.role !== Role.EDITOR)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { email, password, name, phone, role } = body

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Email, password, and name are required' },
        { status: 400 }
      )
    }

    // Only admins can create admins
    if (role === Role.ADMIN && session.user.role !== Role.ADMIN) {
      return NextResponse.json(
        { error: 'Only admins can create admin users' },
        { status: 403 }
      )
    }

    const passwordHash = await bcrypt.hash(password, 10)

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        phone,
        role: role || Role.USER,
      },
      include: {
        skills: {
          include: {
            machine: true,
            process: true,
          },
        },
      },
    })

    // Remove password hash from response
    const { passwordHash: _, ...sanitizedUser } = user

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'CREATE',
        entityType: 'User',
        entityId: user.id,
        changes: JSON.stringify({ before: null, after: sanitizedUser }),
      },
    })

    return NextResponse.json(sanitizedUser, { status: 201 })
  } catch (error) {
    console.error('Error creating user:', error)
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 })
  }
}
