import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Role } from '@/types'

// Default settings with descriptions
const SETTINGS_SCHEMA = {
  maxMachinesPerOperator: {
    label: 'Max Machines per Operator',
    description: 'Maximum number of machines an operator can be assigned to in a single shift',
    type: 'number',
    default: 3,
  },
  maxMachinesForProveOut: {
    label: 'Max Machines for Prove-Out',
    description: 'Maximum machines when operator is running prove-out parts (typically 1)',
    type: 'number',
    default: 1,
  },
  toolChangeMinPeople: {
    label: 'Tool Change Min People',
    description: 'Minimum number of people required for tool change shifts',
    type: 'number',
    default: 2,
  },
  weekendSignupDeadlineDays: {
    label: 'Weekend Signup Deadline (Days)',
    description: 'Days before weekend that signup closes',
    type: 'number',
    default: 3,
  },
  smsNotificationsEnabled: {
    label: 'SMS Notifications Enabled',
    description: 'Enable SMS notifications for call-outs',
    type: 'boolean',
    default: false,
  },
  emailNotificationsEnabled: {
    label: 'Email Notifications Enabled',
    description: 'Enable email notifications for schedule changes',
    type: 'boolean',
    default: false,
  },
  scheduleLockedDays: {
    label: 'Schedule Lock Days',
    description: 'Days in advance that schedule becomes locked',
    type: 'number',
    default: 0,
  },
} as const

type SettingKey = keyof typeof SETTINGS_SCHEMA

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get all settings from database
    const dbSettings = await prisma.systemSetting.findMany()
    const settingsMap = new Map(dbSettings.map((s) => [s.key, s.value]))

    // Build response with schema info and current values
    const settings = Object.entries(SETTINGS_SCHEMA).map(([key, schema]) => {
      const dbValue = settingsMap.get(key)
      let value = schema.default

      if (dbValue !== undefined) {
        try {
          value = JSON.parse(dbValue)
        } catch {
          value = schema.default
        }
      }

      return {
        key,
        ...schema,
        value,
      }
    })

    return NextResponse.json(settings)
  } catch (error) {
    console.error('Error fetching settings:', error)
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { key, value } = body

    if (!key || !(key in SETTINGS_SCHEMA)) {
      return NextResponse.json({ error: 'Invalid setting key' }, { status: 400 })
    }

    const schema = SETTINGS_SCHEMA[key as SettingKey]

    // Validate value type
    if (schema.type === 'number' && typeof value !== 'number') {
      return NextResponse.json({ error: 'Value must be a number' }, { status: 400 })
    }
    if (schema.type === 'boolean' && typeof value !== 'boolean') {
      return NextResponse.json({ error: 'Value must be a boolean' }, { status: 400 })
    }

    // Upsert the setting
    const setting = await prisma.systemSetting.upsert({
      where: { key },
      update: { value: JSON.stringify(value) },
      create: { key, value: JSON.stringify(value) },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'UPDATE',
        entityType: 'SystemSetting',
        entityId: setting.id,
        changes: JSON.stringify({ key, value }),
      },
    })

    return NextResponse.json({
      key,
      ...schema,
      value,
    })
  } catch (error) {
    console.error('Error updating setting:', error)
    return NextResponse.json({ error: 'Failed to update setting' }, { status: 500 })
  }
}
