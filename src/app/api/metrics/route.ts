import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { parseISO, format } from 'date-fns'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const groupBy = searchParams.get('groupBy') || 'machine'

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'startDate and endDate are required' },
        { status: 400 }
      )
    }

    const start = parseISO(startDate)
    const end = parseISO(endDate)

    // Get all assignments with production data in the date range
    const assignments = await prisma.scheduleAssignment.findMany({
      where: {
        shiftInstance: {
          date: {
            gte: start,
            lte: end,
          },
        },
        OR: [{ completedQty: { gt: 0 } }, { scrappedQty: { gt: 0 } }],
      },
      include: {
        machine: true,
        part: true,
        shiftInstance: true,
        operatorAssignments: {
          include: {
            user: true,
          },
        },
      },
    })

    // Calculate summary
    const totals = assignments.reduce(
      (acc, a) => ({
        completed: acc.completed + a.completedQty,
        scrapped: acc.scrapped + a.scrappedQty,
      }),
      { completed: 0, scrapped: 0 }
    )
    const totalProduced = totals.completed + totals.scrapped
    const summary = {
      ...totals,
      scrapRate: totalProduced > 0 ? totals.scrapped / totalProduced : 0,
    }

    // Group data based on groupBy parameter
    type MetricRow = {
      label: string
      completed: number
      scrapped: number
      scrapRate: number
    }

    const grouped = new Map<string, { completed: number; scrapped: number }>()

    for (const assignment of assignments) {
      let key: string

      switch (groupBy) {
        case 'machine':
          key = assignment.machine.name
          break
        case 'part':
          key = assignment.part?.partNumber || 'No Part'
          break
        case 'operator':
          // Use first operator or "Unassigned"
          key =
            assignment.operatorAssignments.length > 0
              ? assignment.operatorAssignments[0].user.name
              : 'Unassigned'
          break
        case 'day':
          key = format(assignment.shiftInstance.date, 'MM/dd')
          break
        default:
          key = assignment.machine.name
      }

      const existing = grouped.get(key) || { completed: 0, scrapped: 0 }
      grouped.set(key, {
        completed: existing.completed + assignment.completedQty,
        scrapped: existing.scrapped + assignment.scrappedQty,
      })
    }

    // Convert to array and calculate scrap rates
    const data: MetricRow[] = Array.from(grouped.entries())
      .map(([label, values]) => {
        const total = values.completed + values.scrapped
        return {
          label,
          completed: values.completed,
          scrapped: values.scrapped,
          scrapRate: total > 0 ? values.scrapped / total : 0,
        }
      })
      .sort((a, b) => b.completed + b.scrapped - (a.completed + a.scrapped))

    return NextResponse.json({
      data,
      summary: {
        ...summary,
        scrapRate: summary.scrapRate,
      },
    })
  } catch (error) {
    console.error('Error fetching metrics:', error)
    return NextResponse.json({ error: 'Failed to fetch metrics' }, { status: 500 })
  }
}
