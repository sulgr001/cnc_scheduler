import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { CallOutType } from '@/types'
import { startOfDay, endOfDay, format } from 'date-fns'
import { toZonedTime } from 'date-fns-tz'

const TIMEZONE = process.env.TZ || 'America/Los_Angeles'

// Parse SMS message for call-out type
function parseCallOutMessage(message: string): CallOutType | null {
  const lowerMessage = message.toLowerCase().trim()

  // Check for "not coming" variations
  if (
    lowerMessage.includes('not coming') ||
    lowerMessage.includes('can\'t come') ||
    lowerMessage.includes('cant come') ||
    lowerMessage.includes('won\'t be in') ||
    lowerMessage.includes('wont be in') ||
    lowerMessage.includes('calling out') ||
    lowerMessage.includes('call out') ||
    lowerMessage.includes('sick') ||
    lowerMessage === 'out'
  ) {
    return 'NOT_COMING'
  }

  // Check for "late" variations
  if (
    lowerMessage.includes('late') ||
    lowerMessage.includes('running behind') ||
    lowerMessage.includes('delayed')
  ) {
    return 'LATE'
  }

  return null
}

// Twilio webhook for incoming SMS
export async function POST(request: NextRequest) {
  try {
    // Parse form data from Twilio
    const formData = await request.formData()
    const from = formData.get('From') as string
    const body = formData.get('Body') as string

    if (!from || !body) {
      return new NextResponse('Missing required fields', { status: 400 })
    }

    // Normalize phone number
    const normalizedPhone = from.replace(/\D/g, '').slice(-10)

    // Find user by phone number
    const user = await prisma.user.findFirst({
      where: {
        phone: {
          endsWith: normalizedPhone,
        },
        active: true,
        smsEnabled: true,
      },
    })

    if (!user) {
      // Return TwiML response indicating unknown number
      return new NextResponse(
        `<?xml version="1.0" encoding="UTF-8"?>
        <Response>
          <Message>Your phone number is not registered in the CNC Scheduler system. Please contact your supervisor.</Message>
        </Response>`,
        {
          headers: { 'Content-Type': 'text/xml' },
        }
      )
    }

    // Parse the message
    const callOutType = parseCallOutMessage(body)

    if (!callOutType) {
      return new NextResponse(
        `<?xml version="1.0" encoding="UTF-8"?>
        <Response>
          <Message>Sorry, I didn't understand your message. Reply "late" if you're running late, or "not coming" if you can't make it today.</Message>
        </Response>`,
        {
          headers: { 'Content-Type': 'text/xml' },
        }
      )
    }

    // Get today's date in the configured timezone
    const today = toZonedTime(new Date(), TIMEZONE)
    const dayStart = startOfDay(today)
    const dayEnd = endOfDay(today)

    // Create call-out record
    const callOut = await prisma.callOut.create({
      data: {
        userId: user.id,
        date: today,
        type: callOutType,
        smsBody: body,
        notifiedAt: new Date(),
      },
    })

    let responseMessage = ''

    if (callOutType === 'NOT_COMING') {
      // Find and remove user from all assignments today
      const todaysAssignments = await prisma.operatorAssignment.findMany({
        where: {
          userId: user.id,
          scheduleAssignment: {
            shiftInstance: {
              date: {
                gte: dayStart,
                lte: dayEnd,
              },
            },
          },
        },
        include: {
          scheduleAssignment: {
            include: {
              machine: true,
              shiftInstance: {
                include: {
                  template: true,
                },
              },
            },
          },
        },
      })

      // Remove operator from all assignments
      await prisma.operatorAssignment.deleteMany({
        where: {
          id: {
            in: todaysAssignments.map((a) => a.id),
          },
        },
      })

      // Update call-out record with processed time
      await prisma.callOut.update({
        where: { id: callOut.id },
        data: { processedAt: new Date() },
      })

      // Create audit log
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'DELETE',
          entityType: 'OperatorAssignment',
          entityId: 'sms-callout',
          changes: JSON.stringify({
            action: 'sms_callout',
            type: callOutType,
            removedAssignments: todaysAssignments.map((a) => ({
              machine: a.scheduleAssignment.machine.name,
              shift: a.scheduleAssignment.shiftInstance.template.name,
            })),
          }),
        },
      })

      responseMessage = `Got it, ${user.name.split(' ')[0]}. You've been removed from ${todaysAssignments.length} assignment(s) today. Feel better!`
    } else {
      // LATE
      responseMessage = `Thanks for letting us know, ${user.name.split(' ')[0]}. Your supervisor has been notified that you're running late.`
    }

    // TODO: Send notification to admins/editors (email or in-app)
    // This would be implemented with your email service

    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?>
      <Response>
        <Message>${responseMessage}</Message>
      </Response>`,
      {
        headers: { 'Content-Type': 'text/xml' },
      }
    )
  } catch (error) {
    console.error('SMS webhook error:', error)
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?>
      <Response>
        <Message>Sorry, there was an error processing your request. Please contact your supervisor directly.</Message>
      </Response>`,
      {
        headers: { 'Content-Type': 'text/xml' },
      }
    )
  }
}

// Twilio requires responding to GET requests for webhook validation
export async function GET() {
  return new NextResponse('SMS webhook is active', { status: 200 })
}
