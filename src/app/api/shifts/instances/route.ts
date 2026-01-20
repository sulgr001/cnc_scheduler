import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { parseISO, addDays, format } from 'date-fns'
import { getWeekDays, getDayOfWeek } from '@/lib/utils'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const weekStartStr = searchParams.get('weekStart')

    if (!weekStartStr) {
      return NextResponse.json({ error: 'weekStart is required' }, { status: 400 })
    }

    const weekStart = parseISO(weekStartStr)
    const weekEnd = addDays(weekStart, 6)

    // Get existing shift instances for this week
    let shiftInstances = await prisma.shiftInstance.findMany({
      where: {
        date: {
          gte: weekStart,
          lte: weekEnd,
        },
      },
      include: {
        template: true,
      },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    })

    // If no instances exist for this week, create them from templates
    if (shiftInstances.length === 0) {
      const templates = await prisma.shiftTemplate.findMany({
        where: {
          active: true,
          effectiveFrom: { lte: weekEnd },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: weekStart } }],
        },
      })

      const weekDays = getWeekDays(weekStart)
      const instancesToCreate: {
        templateId: string
        date: Date
        startTime: string
        endTime: string
        isToolChange: boolean
        requiredPeople: number
      }[] = []

      for (const template of templates) {
        const daysOfWeek: number[] = JSON.parse(template.daysOfWeek)

        for (const day of weekDays) {
          const dayOfWeek = getDayOfWeek(day)
          if (daysOfWeek.includes(dayOfWeek)) {
            instancesToCreate.push({
              templateId: template.id,
              date: day,
              startTime: template.startTime,
              endTime: template.endTime,
              isToolChange: template.isToolChange,
              requiredPeople: template.requiredPeople,
            })
          }
        }
      }

      if (instancesToCreate.length > 0) {
        await prisma.shiftInstance.createMany({
          data: instancesToCreate,
        })

        shiftInstances = await prisma.shiftInstance.findMany({
          where: {
            date: {
              gte: weekStart,
              lte: weekEnd,
            },
          },
          include: {
            template: true,
          },
          orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        })
      }
    }

    return NextResponse.json(shiftInstances)
  } catch (error) {
    console.error('Error fetching shift instances:', error)
    return NextResponse.json({ error: 'Failed to fetch shift instances' }, { status: 500 })
  }
}
