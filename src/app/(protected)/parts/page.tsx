'use client'

import { useState, useEffect } from 'react'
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
  DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn, formatDate } from '@/lib/utils'
import { PartWithMachines, PartStatus, Role } from '@/types'
import { PartModal } from '@/components/parts/part-modal'

export default function PartsPage() {
  const { data: session } = useSession()
  const [parts, setParts] = useState<PartWithMachines[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<PartStatus | 'all'>('IN_PRODUCTION')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPart, setSelectedPart] = useState<PartWithMachines | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)

  const canEdit = session?.user?.role === Role.ADMIN || session?.user?.role === Role.EDITOR

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  useEffect(() => {
    fetchParts()
  }, [])

  const fetchParts = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/parts')
      if (!response.ok) throw new Error('Failed to fetch parts')
      const data = await response.json()
      setParts(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load parts')
    } finally {
      setLoading(false)
    }
  }

  const filteredParts = parts
    .filter((p) => statusFilter === 'all' || p.status === statusFilter)
    .filter(
      (p) =>
        p.partNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.customer?.toLowerCase().includes(searchQuery.toLowerCase())
    )

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (!over || active.id === over.id || !canEdit || statusFilter !== 'IN_PRODUCTION') {
      return
    }

    const oldIndex = filteredParts.findIndex((p) => p.id === active.id)
    const newIndex = filteredParts.findIndex((p) => p.id === over.id)

    const newOrder = arrayMove(filteredParts, oldIndex, newIndex)

    // Optimistic update
    setParts((prev) => {
      const filtered = prev.filter((p) => p.status !== 'IN_PRODUCTION')
      return [...newOrder, ...filtered]
    })

    // Persist to server
    try {
      const response = await fetch('/api/parts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partIds: newOrder.map((p) => p.id),
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to reorder parts')
      }
    } catch (err) {
      console.error('Reorder error:', err)
      fetchParts() // Revert on error
    }
  }

  const statusOptions: { value: PartStatus | 'all'; label: string }[] = [
    { value: 'all', label: 'All Parts' },
    { value: 'IN_PRODUCTION', label: 'In Production' },
    { value: 'ON_HOLD', label: 'On Hold' },
    { value: 'IN_PROCESS_DEVELOPMENT', label: 'In Development' },
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[var(--background)] border-b border-[var(--border)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Parts</h1>
          {canEdit && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn btn-primary"
            >
              + Add Part
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Search parts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input flex-1"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PartStatus | 'all')}
            className="input sm:w-48"
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {statusFilter === 'IN_PRODUCTION' && canEdit && (
          <p className="text-xs text-[var(--muted)]">
            Drag parts to reorder priority. Top = highest priority.
          </p>
        )}
      </div>

      {/* Parts list */}
      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="spinner w-8 h-8" />
          </div>
        ) : error ? (
          <div className="text-center text-[var(--destructive)] py-8">{error}</div>
        ) : filteredParts.length === 0 ? (
          <div className="text-center text-[var(--muted)] py-8">No parts found</div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={(e) => setActiveId(e.active.id as string)}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={filteredParts.map((p) => p.id)}
              strategy={verticalListSortingStrategy}
              disabled={!canEdit || statusFilter !== 'IN_PRODUCTION'}
            >
              <div className="space-y-2">
                {filteredParts.map((part, index) => (
                  <SortablePartCard
                    key={part.id}
                    part={part}
                    index={index}
                    canDrag={canEdit && statusFilter === 'IN_PRODUCTION'}
                    onClick={() => setSelectedPart(part)}
                  />
                ))}
              </div>
            </SortableContext>

            <DragOverlay>
              {activeId && (
                <div className="bg-[var(--background)] border-2 border-[var(--primary)] rounded-lg p-3 shadow-lg opacity-90">
                  <span className="font-medium">
                    {filteredParts.find((p) => p.id === activeId)?.partNumber}
                  </span>
                </div>
              )}
            </DragOverlay>
          </DndContext>
        )}
      </div>

      {/* Part detail/edit modal */}
      {selectedPart && (
        <PartModal
          part={selectedPart}
          canEdit={canEdit}
          onClose={() => setSelectedPart(null)}
          onSave={() => {
            setSelectedPart(null)
            fetchParts()
          }}
        />
      )}

      {/* Create part modal */}
      {showCreateModal && (
        <PartModal
          part={null}
          canEdit={true}
          onClose={() => setShowCreateModal(false)}
          onSave={() => {
            setShowCreateModal(false)
            fetchParts()
          }}
        />
      )}
    </div>
  )
}

function SortablePartCard({
  part,
  index,
  canDrag,
  onClick,
}: {
  part: PartWithMachines
  index: number
  canDrag: boolean
  onClick: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: part.id,
    disabled: !canDrag,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const statusColors: Record<PartStatus, string> = {
    IN_PRODUCTION: 'bg-green-100 text-green-800',
    ON_HOLD: 'bg-yellow-100 text-yellow-800',
    IN_PROCESS_DEVELOPMENT: 'bg-blue-100 text-blue-800',
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'card flex items-start gap-3 transition-shadow',
        isDragging && 'opacity-50 shadow-lg',
        canDrag && 'cursor-grab active:cursor-grabbing'
      )}
      onClick={onClick}
      {...(canDrag ? { ...attributes, ...listeners } : {})}
    >
      {/* Priority number */}
      {part.status === 'IN_PRODUCTION' && (
        <div
          className={cn(
            'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold',
            index < 3
              ? 'bg-[var(--destructive)] text-white'
              : index < 6
              ? 'bg-[var(--warning)] text-white'
              : 'bg-[var(--secondary)]'
          )}
        >
          {index + 1}
        </div>
      )}

      {/* Part info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold">{part.partNumber}</span>
          <span className={cn('badge text-xs', statusColors[part.status as PartStatus])}>
            {part.status.replace(/_/g, ' ')}
          </span>
        </div>

        {part.description && (
          <p className="text-sm text-[var(--muted)] mt-1 truncate">{part.description}</p>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-[var(--muted)]">
          {part.customer && <span>Customer: {part.customer}</span>}
          {part.dueDate && (
            <span>Due: {formatDate(part.dueDate, 'MMM d, yyyy')}</span>
          )}
          <span>{part.partMachines.length} compatible machines</span>
        </div>
      </div>

      {/* Drag handle indicator */}
      {canDrag && (
        <div className="flex-shrink-0 text-[var(--muted)]">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path d="M7 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 2zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 14zm6-8a2 2 0 1 0-.001-4.001A2 2 0 0 0 13 6zm0 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 14z" />
          </svg>
        </div>
      )}
    </div>
  )
}
