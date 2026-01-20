import {
  startOfWeek,
  endOfWeek,
  addDays,
  format,
  parseISO,
  isAfter,
  isBefore,
  isSameDay,
  addWeeks,
  differenceInDays,
} from 'date-fns'
import { toZonedTime, formatInTimeZone } from 'date-fns-tz'

const TIMEZONE = process.env.TZ || 'America/Los_Angeles'

// ============================================================================
// DATE UTILITIES
// ============================================================================

export function getTimezone(): string {
  return TIMEZONE
}

export function now(): Date {
  return toZonedTime(new Date(), TIMEZONE)
}

export function toLocalDate(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date
  return toZonedTime(d, TIMEZONE)
}

export function formatDate(date: Date | string, formatStr: string = 'yyyy-MM-dd'): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return formatInTimeZone(d, TIMEZONE, formatStr)
}

export function formatTime(time: string): string {
  // Convert HH:MM to 12-hour format
  const [hours, minutes] = time.split(':').map(Number)
  const period = hours >= 12 ? 'PM' : 'AM'
  const displayHours = hours % 12 || 12
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`
}

export function getWeekStart(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date
  // Week starts on Monday (weekStartsOn: 1)
  return startOfWeek(toLocalDate(d), { weekStartsOn: 1 })
}

export function getWeekEnd(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date
  return endOfWeek(toLocalDate(d), { weekStartsOn: 1 })
}

export function getWeekDays(weekStart: Date | string): Date[] {
  const start = typeof weekStart === 'string' ? parseISO(weekStart) : weekStart
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function getDayOfWeek(date: Date | string): number {
  // 0 = Monday, 6 = Sunday
  const d = toLocalDate(date)
  const day = d.getDay()
  return day === 0 ? 6 : day - 1
}

export function isWeekend(date: Date | string): boolean {
  const dow = getDayOfWeek(date)
  return dow === 5 || dow === 6 // Saturday or Sunday
}

export function isPastDate(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date
  const today = now()
  return isBefore(d, startOfWeek(today, { weekStartsOn: 1 }))
}

export function isCurrentWeek(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date
  const today = now()
  const weekStart = getWeekStart(today)
  const weekEnd = getWeekEnd(today)
  return !isBefore(d, weekStart) && !isAfter(d, weekEnd)
}

export function getNextWeekStart(weekStart: Date | string): Date {
  const d = typeof weekStart === 'string' ? parseISO(weekStart) : weekStart
  return addWeeks(d, 1)
}

export function getPreviousWeekStart(weekStart: Date | string): Date {
  const d = typeof weekStart === 'string' ? parseISO(weekStart) : weekStart
  return addWeeks(d, -1)
}

// ============================================================================
// SLOT KEY UTILITIES
// ============================================================================

const SLOT_KEY_DELIMITER = '::'

export function createSlotKey(machineId: string, shiftInstanceId: string): string {
  return `${machineId}${SLOT_KEY_DELIMITER}${shiftInstanceId}`
}

export function parseSlotKey(key: string): { machineId: string; shiftInstanceId: string } {
  const [machineId, shiftInstanceId] = key.split(SLOT_KEY_DELIMITER)
  return { machineId, shiftInstanceId }
}

// ============================================================================
// VALIDATION UTILITIES
// ============================================================================

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

export function validatePhone(phone: string): boolean {
  // Basic validation for US phone numbers
  const phoneRegex = /^\+?1?\d{10,14}$/
  return phoneRegex.test(phone.replace(/\D/g, ''))
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) {
    return `+1${digits}`
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`
  }
  return `+${digits}`
}

// ============================================================================
// FORMATTING UTILITIES
// ============================================================================

export function formatShiftTime(startTime: string, endTime: string): string {
  return `${formatTime(startTime)} - ${formatTime(endTime)}`
}

export function formatQuantity(qty: number): string {
  return qty.toLocaleString()
}

export function formatPercentage(value: number, decimals: number = 1): string {
  return `${(value * 100).toFixed(decimals)}%`
}

export function calculateScrapRate(completed: number, scrapped: number): number {
  const total = completed + scrapped
  if (total === 0) return 0
  return scrapped / total
}

// ============================================================================
// ARRAY UTILITIES
// ============================================================================

export function groupBy<T>(array: T[], keyFn: (item: T) => string): Record<string, T[]> {
  return array.reduce((acc, item) => {
    const key = keyFn(item)
    if (!acc[key]) {
      acc[key] = []
    }
    acc[key].push(item)
    return acc
  }, {} as Record<string, T[]>)
}

export function sortByPriority<T extends { priority: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.priority - b.priority)
}

// ============================================================================
// CN (CLASS NAME) UTILITY
// ============================================================================

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ')
}
