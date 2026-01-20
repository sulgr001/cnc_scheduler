'use client'

import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { format, isSameDay } from 'date-fns'
import { cn, formatTime, createSlotKey } from '@/lib/utils'
import { ScheduleAssignmentFull, MachineWithGroup, ShiftInstanceWithTemplate } from '@/types'
import { ScheduleSlotCard } from './schedule-slot-card'
import { AssignmentModal } from './assignment-modal'

type ScheduleGridProps = {
  weekDays: Date[]
  machines: MachineWithGroup[]
  shifts: ShiftInstanceWithTemplate[]
  assignments: ScheduleAssignmentFull[]
  canEdit: boolean
  onRefresh: () => void
}

export function ScheduleGrid({
  weekDays,
  machines,
  shifts,
  assignments,
  canEdit,
  onRefresh,
}: ScheduleGridProps) {
  const [selectedAssignment, setSelectedAssignment] = useState<ScheduleAssignmentFull | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<{
    machineId: string
    shiftInstanceId: string
  } | null>(null)
  const [expandedMachine, setExpandedMachine] = useState<string | null>(null)

  // Group shifts by day
  const shiftsByDay = weekDays.map((day) =>
    shifts.filter((s) => isSameDay(new Date(s.date), day))
  )

  // Get unique shift templates for column headers
  const uniqueShiftNames = Array.from(
    new Set(shifts.map((s) => `${s.template.name}|${s.startTime}|${s.endTime}`))
  ).map((key) => {
    const [name, startTime, endTime] = key.split('|')
    return { name, startTime, endTime }
  })

  // Create assignment lookup map
  const assignmentMap = new Map<string, ScheduleAssignmentFull>()
  assignments.forEach((a) => {
    assignmentMap.set(createSlotKey(a.machineId, a.shiftInstanceId), a)
  })

  const handleSlotClick = (machineId: string, shiftInstanceId: string) => {
    const assignment = assignmentMap.get(createSlotKey(machineId, shiftInstanceId))
    if (assignment) {
      setSelectedAssignment(assignment)
    } else if (canEdit) {
      setSelectedSlot({ machineId, shiftInstanceId })
    }
  }

  // Mobile: Show one day at a time with expandable machines
  const [activeDayIndex, setActiveDayIndex] = useState(() => {
    const today = new Date()
    const idx = weekDays.findIndex((d) => isSameDay(d, today))
    return idx >= 0 ? idx : 0
  })

  return (
    <>
      {/* Mobile view - single day */}
      <div className="md:hidden">
        {/* Day selector */}
        <div className="flex overflow-x-auto border-b border-[var(--border)] bg-[var(--secondary)]">
          {weekDays.map((day, idx) => (
            <button
              key={idx}
              onClick={() => setActiveDayIndex(idx)}
              className={cn(
                'flex-shrink-0 px-4 py-2 text-sm font-medium',
                activeDayIndex === idx
                  ? 'border-b-2 border-[var(--foreground)] bg-[var(--background)]'
                  : 'text-[var(--muted)]'
              )}
            >
              <div>{format(day, 'EEE')}</div>
              <div className="text-xs">{format(day, 'M/d')}</div>
            </button>
          ))}
        </div>

        {/* Machine list for active day */}
        <div className="divide-y divide-[var(--border)]">
          {machines.map((machine) => (
            <div key={machine.id}>
              <button
                onClick={() =>
                  setExpandedMachine(expandedMachine === machine.id ? null : machine.id)
                }
                className="w-full flex items-center justify-between p-3 hover:bg-[var(--secondary)]"
              >
                <div>
                  <div className="font-medium text-sm">{machine.name}</div>
                  {machine.group && (
                    <div className="text-xs text-[var(--muted)]">{machine.group.name}</div>
                  )}
                </div>
                <span className="text-[var(--muted)]">
                  {expandedMachine === machine.id ? '−' : '+'}
                </span>
              </button>

              {expandedMachine === machine.id && (
                <div className="bg-[var(--secondary)] p-2 space-y-2">
                  {shiftsByDay[activeDayIndex].map((shift) => {
                    const key = createSlotKey(machine.id, shift.id)
                    const assignment = assignmentMap.get(key)

                    return (
                      <ScheduleSlotMobile
                        key={shift.id}
                        machineId={machine.id}
                        shift={shift}
                        assignment={assignment}
                        canEdit={canEdit}
                        onClick={() => handleSlotClick(machine.id, shift.id)}
                      />
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Desktop view - full grid */}
      <div className="hidden md:block overflow-auto">
        <table className="w-full border-collapse min-w-[800px]">
          <thead className="sticky top-0 z-10 bg-[var(--background)]">
            <tr>
              <th className="border border-[var(--border)] p-2 text-left text-sm font-medium bg-[var(--secondary)] min-w-[120px]">
                Machine
              </th>
              {weekDays.map((day, dayIdx) => (
                <th
                  key={dayIdx}
                  colSpan={shiftsByDay[dayIdx].length || 1}
                  className="border border-[var(--border)] p-2 text-center text-sm font-medium bg-[var(--secondary)]"
                >
                  <div>{format(day, 'EEE')}</div>
                  <div className="text-xs text-[var(--muted)]">{format(day, 'M/d')}</div>
                </th>
              ))}
            </tr>
            <tr>
              <th className="border border-[var(--border)] p-2 text-left text-xs text-[var(--muted)] bg-[var(--secondary)]">
                Shifts →
              </th>
              {weekDays.map((day, dayIdx) =>
                shiftsByDay[dayIdx].length > 0 ? (
                  shiftsByDay[dayIdx].map((shift) => (
                    <th
                      key={shift.id}
                      className="border border-[var(--border)] p-1 text-center text-xs bg-[var(--secondary)] min-w-[100px]"
                    >
                      <div className="font-medium">{shift.template.name}</div>
                      <div className="text-[var(--muted)]">
                        {formatTime(shift.startTime)}-{formatTime(shift.endTime)}
                      </div>
                    </th>
                  ))
                ) : (
                  <th
                    key={dayIdx}
                    className="border border-[var(--border)] p-1 text-center text-xs text-[var(--muted)] bg-[var(--secondary)]"
                  >
                    No shifts
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {machines.map((machine) => (
              <tr key={machine.id}>
                <td className="border border-[var(--border)] p-2 bg-[var(--secondary)]">
                  <div className="font-medium text-sm">{machine.name}</div>
                  {machine.group && (
                    <div className="text-xs text-[var(--muted)]">{machine.group.name}</div>
                  )}
                </td>
                {weekDays.map((day, dayIdx) =>
                  shiftsByDay[dayIdx].length > 0 ? (
                    shiftsByDay[dayIdx].map((shift) => {
                      const key = createSlotKey(machine.id, shift.id)
                      const assignment = assignmentMap.get(key)

                      return (
                        <ScheduleSlotCell
                          key={shift.id}
                          machineId={machine.id}
                          shiftInstanceId={shift.id}
                          assignment={assignment}
                          isToolChange={shift.isToolChange}
                          canEdit={canEdit}
                          onClick={() => handleSlotClick(machine.id, shift.id)}
                        />
                      )
                    })
                  ) : (
                    <td
                      key={dayIdx}
                      className="border border-[var(--border)] p-2 bg-[var(--input)] text-center text-xs text-[var(--muted)]"
                    >
                      -
                    </td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Assignment modal */}
      {(selectedAssignment || selectedSlot) && (
        <AssignmentModal
          assignment={selectedAssignment}
          slot={selectedSlot}
          machines={machines}
          shifts={shifts}
          canEdit={canEdit}
          onClose={() => {
            setSelectedAssignment(null)
            setSelectedSlot(null)
          }}
          onSave={() => {
            setSelectedAssignment(null)
            setSelectedSlot(null)
            onRefresh()
          }}
        />
      )}
    </>
  )
}

// Desktop cell component with drop zone
function ScheduleSlotCell({
  machineId,
  shiftInstanceId,
  assignment,
  isToolChange,
  canEdit,
  onClick,
}: {
  machineId: string
  shiftInstanceId: string
  assignment?: ScheduleAssignmentFull
  isToolChange: boolean
  canEdit: boolean
  onClick: () => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot:${machineId}:${shiftInstanceId}`,
    disabled: !canEdit,
  })

  return (
    <td
      ref={setNodeRef}
      onClick={onClick}
      className={cn(
        'border border-[var(--border)] p-1 min-h-[60px] cursor-pointer transition-colors',
        isOver && 'bg-[var(--input)] ring-2 ring-inset ring-[var(--primary)]',
        isToolChange && 'bg-amber-50',
        !assignment && 'hover:bg-[var(--secondary)]'
      )}
    >
      {assignment ? (
        <ScheduleSlotCard assignment={assignment} compact />
      ) : (
        <div className="h-full min-h-[40px] flex items-center justify-center text-xs text-[var(--muted)]">
          {isToolChange ? 'Tool Change' : 'Empty'}
        </div>
      )}
    </td>
  )
}

// Mobile slot component
function ScheduleSlotMobile({
  machineId,
  shift,
  assignment,
  canEdit,
  onClick,
}: {
  machineId: string
  shift: ShiftInstanceWithTemplate
  assignment?: ScheduleAssignmentFull
  canEdit: boolean
  onClick: () => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot:${machineId}:${shift.id}`,
    disabled: !canEdit,
  })

  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
      className={cn(
        'rounded-md border p-2 transition-colors',
        isOver && 'ring-2 ring-[var(--primary)]',
        shift.isToolChange
          ? 'bg-amber-50 border-amber-200'
          : assignment
          ? 'bg-[var(--background)] border-[var(--border)]'
          : 'bg-[var(--input)] border-dashed border-[var(--border)]'
      )}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium">{shift.template.name}</span>
        <span className="text-xs text-[var(--muted)]">
          {formatTime(shift.startTime)}-{formatTime(shift.endTime)}
        </span>
      </div>
      {assignment ? (
        <ScheduleSlotCard assignment={assignment} />
      ) : (
        <div className="text-xs text-[var(--muted)]">
          {shift.isToolChange ? 'Tool change slot' : 'Tap to assign'}
        </div>
      )}
    </div>
  )
}
