'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core'
import { format, addWeeks, subWeeks, parseISO } from 'date-fns'
import { cn, getWeekStart, getWeekDays, formatDate, formatTime } from '@/lib/utils'
import { ScheduleGrid } from '@/components/schedule/schedule-grid'
import { PartsSidebar } from '@/components/schedule/parts-sidebar'
import { OperatorsSidebar } from '@/components/schedule/operators-sidebar'
import { ScheduleAssignmentFull, MachineWithGroup, ShiftInstanceWithTemplate, PartWithMachines, UserWithSkills, Role } from '@/types'

type DragItem = {
  type: 'part' | 'operator'
  id: string
  data: PartWithMachines | UserWithSkills
}

export default function SchedulePage() {
  const { data: session } = useSession()
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()))
  const [machines, setMachines] = useState<MachineWithGroup[]>([])
  const [shifts, setShifts] = useState<ShiftInstanceWithTemplate[]>([])
  const [assignments, setAssignments] = useState<ScheduleAssignmentFull[]>([])
  const [parts, setParts] = useState<PartWithMachines[]>([])
  const [operators, setOperators] = useState<UserWithSkills[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeItem, setActiveItem] = useState<DragItem | null>(null)
  const [sidebarTab, setSidebarTab] = useState<'parts' | 'operators'>('parts')
  const [showSidebar, setShowSidebar] = useState(false)

  const canEdit = session?.user?.role === Role.ADMIN || session?.user?.role === Role.EDITOR

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 8,
      },
    }),
    useSensor(KeyboardSensor)
  )

  const fetchScheduleData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const weekStartStr = formatDate(weekStart)
      const [machinesRes, shiftsRes, assignmentsRes, partsRes, operatorsRes] = await Promise.all([
        fetch('/api/machines'),
        fetch(`/api/shifts/instances?weekStart=${weekStartStr}`),
        fetch(`/api/schedule?weekStart=${weekStartStr}`),
        fetch('/api/parts?status=IN_PRODUCTION'),
        fetch('/api/users?active=true'),
      ])

      if (!machinesRes.ok || !shiftsRes.ok || !assignmentsRes.ok || !partsRes.ok || !operatorsRes.ok) {
        throw new Error('Failed to fetch schedule data')
      }

      const [machinesData, shiftsData, assignmentsData, partsData, operatorsData] = await Promise.all([
        machinesRes.json(),
        shiftsRes.json(),
        assignmentsRes.json(),
        partsRes.json(),
        operatorsRes.json(),
      ])

      setMachines(machinesData)
      setShifts(shiftsData)
      setAssignments(assignmentsData)
      setParts(partsData)
      setOperators(operatorsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load schedule')
    } finally {
      setLoading(false)
    }
  }, [weekStart])

  useEffect(() => {
    fetchScheduleData()
  }, [fetchScheduleData])

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    const [type, id] = (active.id as string).split(':')

    if (type === 'part') {
      const part = parts.find((p) => p.id === id)
      if (part) {
        setActiveItem({ type: 'part', id, data: part })
      }
    } else if (type === 'operator') {
      const operator = operators.find((o) => o.id === id)
      if (operator) {
        setActiveItem({ type: 'operator', id, data: operator })
      }
    }
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveItem(null)

    if (!over || !canEdit) return

    const [type, itemId] = (active.id as string).split(':')
    const [, machineId, shiftInstanceId] = (over.id as string).split(':')

    if (!machineId || !shiftInstanceId) return

    try {
      if (type === 'part') {
        // Assign part to slot
        const response = await fetch('/api/schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            machineId,
            shiftInstanceId,
            partId: itemId,
          }),
        })

        if (!response.ok) {
          const data = await response.json()
          alert(data.error || 'Failed to assign part')
          return
        }
      } else if (type === 'operator') {
        // Assign operator to slot
        const existingAssignment = assignments.find(
          (a) => a.machineId === machineId && a.shiftInstanceId === shiftInstanceId
        )

        if (existingAssignment) {
          const response = await fetch(`/api/schedule/${existingAssignment.id}/operators`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ operatorId: itemId }),
          })

          if (!response.ok) {
            const data = await response.json()
            alert(data.error || 'Failed to assign operator')
            return
          }
        } else {
          // Create assignment with just operator
          const response = await fetch('/api/schedule', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              machineId,
              shiftInstanceId,
              operatorIds: [itemId],
            }),
          })

          if (!response.ok) {
            const data = await response.json()
            alert(data.error || 'Failed to create assignment')
            return
          }
        }
      }

      // Refresh schedule data
      fetchScheduleData()
    } catch (err) {
      console.error('Assignment error:', err)
      alert('Failed to update schedule')
    }
  }

  const handleCopyWeek = async () => {
    if (!confirm('Copy this week\'s schedule to next week? Existing assignments in next week will be preserved.')) {
      return
    }

    try {
      const response = await fetch('/api/schedule/copy-week', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceWeekStart: formatDate(weekStart),
          targetWeekStart: formatDate(addWeeks(weekStart, 1)),
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        alert(data.error || 'Failed to copy week')
        return
      }

      alert('Week copied successfully!')
    } catch (err) {
      console.error('Copy week error:', err)
      alert('Failed to copy week')
    }
  }

  const weekDays = getWeekDays(weekStart)

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex flex-col h-[calc(100vh-3.5rem)] md:h-[calc(100vh-3.5rem-1rem)]">
        {/* Week navigation header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--background)]">
          <button
            onClick={() => setWeekStart(subWeeks(weekStart, 1))}
            className="btn btn-outline"
          >
            &larr; Prev
          </button>

          <div className="text-center">
            <h1 className="text-lg font-semibold">
              Week of {format(weekStart, 'MMM d, yyyy')}
            </h1>
            <p className="text-xs text-[var(--muted)]">
              {format(weekStart, 'MMM d')} - {format(weekDays[6], 'MMM d, yyyy')}
            </p>
          </div>

          <button
            onClick={() => setWeekStart(addWeeks(weekStart, 1))}
            className="btn btn-outline"
          >
            Next &rarr;
          </button>
        </div>

        {/* Action bar */}
        {canEdit && (
          <div className="flex items-center gap-2 p-2 border-b border-[var(--border)] bg-[var(--secondary)] overflow-x-auto">
            <button
              onClick={() => setWeekStart(getWeekStart(new Date()))}
              className="btn btn-ghost text-xs whitespace-nowrap"
            >
              Today
            </button>
            <button onClick={handleCopyWeek} className="btn btn-ghost text-xs whitespace-nowrap">
              Copy to Next Week
            </button>
            <button
              onClick={() => setShowSidebar(!showSidebar)}
              className="btn btn-primary text-xs ml-auto md:hidden"
            >
              {showSidebar ? 'Hide Panel' : 'Parts/People'}
            </button>
          </div>
        )}

        {/* Main content area */}
        <div className="flex flex-1 overflow-hidden">
          {/* Schedule grid */}
          <div className="flex-1 overflow-auto">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="spinner w-8 h-8" />
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-full text-[var(--destructive)]">
                {error}
              </div>
            ) : (
              <ScheduleGrid
                weekDays={weekDays}
                machines={machines}
                shifts={shifts}
                assignments={assignments}
                canEdit={canEdit}
                onRefresh={fetchScheduleData}
              />
            )}
          </div>

          {/* Desktop sidebar */}
          <div className="hidden md:flex md:w-72 border-l border-[var(--border)] flex-col bg-[var(--background)]">
            {/* Sidebar tabs */}
            <div className="flex border-b border-[var(--border)]">
              <button
                onClick={() => setSidebarTab('parts')}
                className={cn(
                  'flex-1 py-2 text-sm font-medium',
                  sidebarTab === 'parts'
                    ? 'border-b-2 border-[var(--foreground)]'
                    : 'text-[var(--muted)]'
                )}
              >
                Parts
              </button>
              <button
                onClick={() => setSidebarTab('operators')}
                className={cn(
                  'flex-1 py-2 text-sm font-medium',
                  sidebarTab === 'operators'
                    ? 'border-b-2 border-[var(--foreground)]'
                    : 'text-[var(--muted)]'
                )}
              >
                Operators
              </button>
            </div>

            {/* Sidebar content */}
            <div className="flex-1 overflow-auto p-2">
              {sidebarTab === 'parts' ? (
                <PartsSidebar parts={parts} canDrag={canEdit} />
              ) : (
                <OperatorsSidebar operators={operators} canDrag={canEdit} />
              )}
            </div>
          </div>

          {/* Mobile sidebar overlay */}
          {showSidebar && (
            <>
              <div
                className="fixed inset-0 bg-black/50 z-40 md:hidden"
                onClick={() => setShowSidebar(false)}
              />
              <div className="fixed inset-y-0 right-0 w-72 bg-[var(--background)] border-l border-[var(--border)] z-50 flex flex-col md:hidden animate-slide-in">
                <div className="flex items-center justify-between p-2 border-b border-[var(--border)]">
                  <div className="flex">
                    <button
                      onClick={() => setSidebarTab('parts')}
                      className={cn(
                        'px-3 py-1 text-sm font-medium rounded-l-md',
                        sidebarTab === 'parts'
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                          : 'bg-[var(--secondary)]'
                      )}
                    >
                      Parts
                    </button>
                    <button
                      onClick={() => setSidebarTab('operators')}
                      className={cn(
                        'px-3 py-1 text-sm font-medium rounded-r-md',
                        sidebarTab === 'operators'
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                          : 'bg-[var(--secondary)]'
                      )}
                    >
                      Operators
                    </button>
                  </div>
                  <button
                    onClick={() => setShowSidebar(false)}
                    className="btn-ghost p-1"
                  >
                    &times;
                  </button>
                </div>
                <div className="flex-1 overflow-auto p-2">
                  {sidebarTab === 'parts' ? (
                    <PartsSidebar parts={parts} canDrag={canEdit} />
                  ) : (
                    <OperatorsSidebar operators={operators} canDrag={canEdit} />
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Drag overlay */}
      <DragOverlay>
        {activeItem && (
          <div className="bg-[var(--background)] border border-[var(--primary)] rounded-md p-2 shadow-lg opacity-90">
            {activeItem.type === 'part' ? (
              <div className="text-sm font-medium">
                {(activeItem.data as PartWithMachines).partNumber}
              </div>
            ) : (
              <div className="text-sm font-medium">
                {(activeItem.data as UserWithSkills).name}
              </div>
            )}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}
