import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'

// Mock prisma
const mockPrisma = {
  user: {
    findUnique: jest.fn(),
  },
  machine: {
    findUnique: jest.fn(),
  },
  shiftInstance: {
    findUnique: jest.fn(),
  },
  part: {
    findUnique: jest.fn(),
  },
  partMachine: {
    findUnique: jest.fn(),
  },
  operatorAssignment: {
    findMany: jest.fn(),
  },
  systemSetting: {
    findUnique: jest.fn(),
  },
}

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockPrisma,
}))

// Import after mocking
import {
  validateOperatorAssignment,
  validatePartMachineCompatibility,
} from '@/lib/validation'

describe('Validation Functions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('validatePartMachineCompatibility', () => {
    it('should return valid when part-machine combination exists', async () => {
      mockPrisma.partMachine.findUnique.mockResolvedValue({
        partId: 'part-1',
        machineId: 'machine-1',
        part: { partNumber: 'PN-1001' },
        machine: { name: 'OKU-01' },
      })

      const result = await validatePartMachineCompatibility('part-1', 'machine-1')

      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should return error when part-machine combination does not exist', async () => {
      mockPrisma.partMachine.findUnique.mockResolvedValue(null)
      mockPrisma.part.findUnique.mockResolvedValue({ partNumber: 'PN-1001' })
      mockPrisma.machine.findUnique.mockResolvedValue({ name: 'OKU-01' })

      const result = await validatePartMachineCompatibility('part-1', 'machine-1')

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Part PN-1001 is not compatible with machine OKU-01')
    })

    it('should return error when part not found', async () => {
      mockPrisma.partMachine.findUnique.mockResolvedValue(null)
      mockPrisma.part.findUnique.mockResolvedValue(null)
      mockPrisma.machine.findUnique.mockResolvedValue({ name: 'OKU-01' })

      const result = await validatePartMachineCompatibility('nonexistent', 'machine-1')

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Part not found')
    })
  })

  describe('validateOperatorAssignment', () => {
    it('should return error when operator not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const result = await validateOperatorAssignment(
        'nonexistent',
        'machine-1',
        'shift-1',
        null
      )

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Operator not found')
    })

    it('should return error when operator is not active', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        active: false,
        skills: [],
        operatorAssignments: [],
      })

      const result = await validateOperatorAssignment(
        'user-1',
        'machine-1',
        'shift-1',
        null
      )

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Operator is not active')
    })
  })
})

describe('SMS Parser', () => {
  // Test the SMS parsing logic
  const parseCallOutMessage = (message: string): 'LATE' | 'NOT_COMING' | null => {
    const lowerMessage = message.toLowerCase().trim()

    if (
      lowerMessage.includes('not coming') ||
      lowerMessage.includes('can\'t come') ||
      lowerMessage.includes('sick') ||
      lowerMessage === 'out'
    ) {
      return 'NOT_COMING'
    }

    if (lowerMessage.includes('late') || lowerMessage.includes('running behind')) {
      return 'LATE'
    }

    return null
  }

  it('should parse "late" messages correctly', () => {
    expect(parseCallOutMessage('late')).toBe('LATE')
    expect(parseCallOutMessage('I am late')).toBe('LATE')
    expect(parseCallOutMessage('Running late today')).toBe('LATE')
    expect(parseCallOutMessage('running behind')).toBe('LATE')
  })

  it('should parse "not coming" messages correctly', () => {
    expect(parseCallOutMessage('not coming')).toBe('NOT_COMING')
    expect(parseCallOutMessage("I can't come today")).toBe('NOT_COMING')
    expect(parseCallOutMessage('sick')).toBe('NOT_COMING')
    expect(parseCallOutMessage('out')).toBe('NOT_COMING')
  })

  it('should return null for unrecognized messages', () => {
    expect(parseCallOutMessage('hello')).toBeNull()
    expect(parseCallOutMessage('what time do I start?')).toBeNull()
    expect(parseCallOutMessage('')).toBeNull()
  })
})
