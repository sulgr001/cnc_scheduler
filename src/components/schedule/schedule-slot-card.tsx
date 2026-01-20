'use client'

import { cn } from '@/lib/utils'
import { ScheduleAssignmentFull, AssignmentStatus } from '@/types'

type ScheduleSlotCardProps = {
  assignment: ScheduleAssignmentFull
  compact?: boolean
}

const statusColors: Record<AssignmentStatus, string> = {
  SCHEDULED: 'bg-blue-100 text-blue-800',
  BLOCKED: 'bg-red-100 text-red-800',
  SETUP: 'bg-yellow-100 text-yellow-800',
  MAINTENANCE: 'bg-orange-100 text-orange-800',
  COMPLETED: 'bg-green-100 text-green-800',
}

export function ScheduleSlotCard({ assignment, compact }: ScheduleSlotCardProps) {
  const hasProduction = assignment.completedQty > 0 || assignment.scrappedQty > 0
  const operators = assignment.operatorAssignments.map((oa) => oa.user)

  return (
    <div className={cn('text-xs', compact && 'space-y-0.5')}>
      {/* Part */}
      {assignment.part && (
        <div className="font-medium truncate" title={assignment.part.description || undefined}>
          {assignment.part.partNumber}
        </div>
      )}

      {/* Operators */}
      {operators.length > 0 && (
        <div className="text-[var(--muted)] truncate">
          {operators.map((op, idx) => (
            <span key={op.id}>
              {idx > 0 && ', '}
              {compact ? op.name.split(' ')[0] : op.name}
              {assignment.operatorAssignments[idx].priorityRank && (
                <span
                  className={cn(
                    'ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold',
                    assignment.operatorAssignments[idx].priorityRank === 1
                      ? 'bg-[var(--destructive)] text-white'
                      : 'bg-[var(--secondary)]'
                  )}
                >
                  {assignment.operatorAssignments[idx].priorityRank}
                </span>
              )}
            </span>
          ))}
        </div>
      )}

      {/* Status badge */}
      {assignment.status !== 'SCHEDULED' && (
        <span
          className={cn(
            'inline-block px-1.5 py-0.5 rounded text-[10px] font-medium',
            statusColors[assignment.status as AssignmentStatus]
          )}
        >
          {assignment.status}
        </span>
      )}

      {/* Production counts */}
      {hasProduction && (
        <div className="flex items-center gap-2 text-[10px]">
          <span className="text-green-600">
            {assignment.completedQty} done
          </span>
          {assignment.scrappedQty > 0 && (
            <span className="text-red-600">
              {assignment.scrappedQty} scrap
            </span>
          )}
        </div>
      )}

      {/* Notes indicator */}
      {assignment.notes && !compact && (
        <div className="text-[var(--muted)] truncate italic">
          {assignment.notes}
        </div>
      )}
    </div>
  )
}
