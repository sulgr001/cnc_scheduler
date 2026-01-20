import { describe, it, expect } from '@jest/globals'
import {
  formatTime,
  getDayOfWeek,
  isWeekend,
  createSlotKey,
  parseSlotKey,
  calculateScrapRate,
  cn,
  groupBy,
  sortByPriority,
} from '@/lib/utils'

describe('Utility Functions', () => {
  describe('formatTime', () => {
    it('should format 24h time to 12h format', () => {
      expect(formatTime('05:00')).toBe('5:00 AM')
      expect(formatTime('14:30')).toBe('2:30 PM')
      expect(formatTime('00:00')).toBe('12:00 AM')
      expect(formatTime('12:00')).toBe('12:00 PM')
      expect(formatTime('23:59')).toBe('11:59 PM')
    })
  })

  describe('getDayOfWeek', () => {
    it('should return 0 for Monday', () => {
      // Monday Jan 6, 2025
      expect(getDayOfWeek('2025-01-06')).toBe(0)
    })

    it('should return 6 for Sunday', () => {
      // Sunday Jan 12, 2025
      expect(getDayOfWeek('2025-01-12')).toBe(6)
    })

    it('should return 5 for Saturday', () => {
      // Saturday Jan 11, 2025
      expect(getDayOfWeek('2025-01-11')).toBe(5)
    })
  })

  describe('isWeekend', () => {
    it('should return true for Saturday and Sunday', () => {
      expect(isWeekend('2025-01-11')).toBe(true) // Saturday
      expect(isWeekend('2025-01-12')).toBe(true) // Sunday
    })

    it('should return false for weekdays', () => {
      expect(isWeekend('2025-01-06')).toBe(false) // Monday
      expect(isWeekend('2025-01-10')).toBe(false) // Friday
    })
  })

  describe('createSlotKey and parseSlotKey', () => {
    it('should create and parse slot keys correctly', () => {
      const key = createSlotKey('machine-1', 'shift-1')
      expect(key).toBe('machine-1::shift-1')

      const parsed = parseSlotKey(key)
      expect(parsed.machineId).toBe('machine-1')
      expect(parsed.shiftInstanceId).toBe('shift-1')
    })
  })

  describe('calculateScrapRate', () => {
    it('should calculate scrap rate correctly', () => {
      expect(calculateScrapRate(90, 10)).toBeCloseTo(0.1)
      expect(calculateScrapRate(100, 0)).toBe(0)
      expect(calculateScrapRate(0, 0)).toBe(0)
      expect(calculateScrapRate(0, 10)).toBe(1)
    })
  })

  describe('cn (class name utility)', () => {
    it('should combine class names', () => {
      expect(cn('a', 'b')).toBe('a b')
      expect(cn('a', undefined, 'b')).toBe('a b')
      expect(cn('a', false && 'b', 'c')).toBe('a c')
      expect(cn('a', true && 'b', 'c')).toBe('a b c')
    })
  })

  describe('groupBy', () => {
    it('should group items by key function', () => {
      const items = [
        { name: 'a', type: 'x' },
        { name: 'b', type: 'y' },
        { name: 'c', type: 'x' },
      ]

      const grouped = groupBy(items, (item) => item.type)

      expect(grouped['x']).toHaveLength(2)
      expect(grouped['y']).toHaveLength(1)
    })
  })

  describe('sortByPriority', () => {
    it('should sort items by priority (ascending)', () => {
      const items = [
        { priority: 3, name: 'c' },
        { priority: 1, name: 'a' },
        { priority: 2, name: 'b' },
      ]

      const sorted = sortByPriority(items)

      expect(sorted[0].name).toBe('a')
      expect(sorted[1].name).toBe('b')
      expect(sorted[2].name).toBe('c')
    })
  })
})

describe('Schedule Copy Week', () => {
  // Mock test for copy week logic
  it('should correctly calculate days difference for copy', () => {
    const source = new Date('2025-01-06') // Monday
    const target = new Date('2025-01-13') // Next Monday

    const diff = Math.floor((target.getTime() - source.getTime()) / (1000 * 60 * 60 * 24))

    expect(diff).toBe(7)
  })

  it('should shift dates correctly when copying', () => {
    const sourceDate = new Date('2025-01-06')
    const daysDiff = 7
    const targetDate = new Date(sourceDate.getTime() + daysDiff * 24 * 60 * 60 * 1000)

    expect(targetDate.toISOString().split('T')[0]).toBe('2025-01-13')
  })
})
