'use client'

import { useState } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { cn, sortByPriority } from '@/lib/utils'
import { PartWithMachines, PartStatus } from '@/types'

type PartsSidebarProps = {
  parts: PartWithMachines[]
  canDrag: boolean
}

export function PartsSidebar({ parts, canDrag }: PartsSidebarProps) {
  const [search, setSearch] = useState('')

  const filteredParts = sortByPriority(parts).filter(
    (p) =>
      p.partNumber.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase()) ||
      p.customer?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-2">
      <input
        type="text"
        placeholder="Search parts..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="input text-sm"
      />

      <div className="text-xs text-[var(--muted)] px-1">
        {filteredParts.length} parts ready to schedule
      </div>

      <div className="space-y-1">
        {filteredParts.map((part, idx) => (
          <DraggablePart key={part.id} part={part} index={idx} canDrag={canDrag} />
        ))}
      </div>
    </div>
  )
}

function DraggablePart({
  part,
  index,
  canDrag,
}: {
  part: PartWithMachines
  index: number
  canDrag: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `part:${part.id}`,
    disabled: !canDrag,
  })

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(canDrag ? { ...listeners, ...attributes } : {})}
      className={cn(
        'p-2 rounded-md border border-[var(--border)] bg-[var(--background)] text-xs',
        canDrag && 'cursor-grab touch-none',
        isDragging && 'opacity-50 shadow-lg'
      )}
    >
      <div className="flex items-start gap-2">
        <span
          className={cn(
            'flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold',
            index < 3
              ? 'bg-[var(--destructive)] text-white'
              : index < 6
              ? 'bg-[var(--warning)] text-white'
              : 'bg-[var(--secondary)]'
          )}
        >
          {index + 1}
        </span>
        <div className="flex-1 min-w-0">
          <div className="font-medium truncate">{part.partNumber}</div>
          {part.description && (
            <div className="text-[var(--muted)] truncate">{part.description}</div>
          )}
          {part.customer && (
            <div className="text-[var(--muted)] truncate">{part.customer}</div>
          )}
          <div className="text-[10px] text-[var(--muted)] mt-1">
            {part.partMachines.length} machine{part.partMachines.length !== 1 ? 's' : ''}
          </div>
        </div>
      </div>
    </div>
  )
}
