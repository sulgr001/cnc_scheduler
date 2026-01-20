'use client'

import { useState } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { cn } from '@/lib/utils'
import { UserWithSkills, SkillType } from '@/types'

type OperatorsSidebarProps = {
  operators: UserWithSkills[]
  canDrag: boolean
}

export function OperatorsSidebar({ operators, canDrag }: OperatorsSidebarProps) {
  const [search, setSearch] = useState('')

  const filteredOperators = operators.filter(
    (o) =>
      o.name.toLowerCase().includes(search.toLowerCase()) ||
      o.email.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-2">
      <input
        type="text"
        placeholder="Search operators..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="input text-sm"
      />

      <div className="text-xs text-[var(--muted)] px-1">
        {filteredOperators.length} active operators
      </div>

      <div className="space-y-1">
        {filteredOperators.map((operator) => (
          <DraggableOperator
            key={operator.id}
            operator={operator}
            canDrag={canDrag}
          />
        ))}
      </div>
    </div>
  )
}

function DraggableOperator({
  operator,
  canDrag,
}: {
  operator: UserWithSkills
  canDrag: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `operator:${operator.id}`,
    disabled: !canDrag,
  })

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined

  const machineSkills = operator.skills.filter((s) => s.type === SkillType.MACHINE)
  const processSkills = operator.skills.filter((s) => s.type === SkillType.PROCESS)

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
      <div className="font-medium">{operator.name}</div>
      <div className="text-[var(--muted)]">{operator.email}</div>
      <div className="mt-1 flex flex-wrap gap-1">
        {machineSkills.length > 0 && (
          <span className="badge badge-default text-[10px]">
            {machineSkills.length} machine{machineSkills.length !== 1 ? 's' : ''}
          </span>
        )}
        {processSkills.map((s) => (
          <span key={s.id} className="badge badge-primary text-[10px]">
            {s.process?.name}
          </span>
        ))}
      </div>
    </div>
  )
}
