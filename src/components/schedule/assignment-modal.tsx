'use client'

import { useState, useEffect } from 'react'
import { cn } from '@/lib/utils'
import {
  ScheduleAssignmentFull,
  MachineWithGroup,
  ShiftInstanceWithTemplate,
  AssignmentStatus,
} from '@/types'

type AssignmentModalProps = {
  assignment: ScheduleAssignmentFull | null
  slot: { machineId: string; shiftInstanceId: string } | null
  machines: MachineWithGroup[]
  shifts: ShiftInstanceWithTemplate[]
  canEdit: boolean
  onClose: () => void
  onSave: () => void
}

const statusOptions: AssignmentStatus[] = [
  'SCHEDULED',
  'BLOCKED',
  'SETUP',
  'MAINTENANCE',
  'COMPLETED',
]

export function AssignmentModal({
  assignment,
  slot,
  machines,
  shifts,
  canEdit,
  onClose,
  onSave,
}: AssignmentModalProps) {
  const [status, setStatus] = useState<AssignmentStatus>((assignment?.status as AssignmentStatus) || 'SCHEDULED')
  const [completedQty, setCompletedQty] = useState(assignment?.completedQty || 0)
  const [scrappedQty, setScrappedQty] = useState(assignment?.scrappedQty || 0)
  const [notes, setNotes] = useState(assignment?.notes || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const machine = machines.find(
    (m) => m.id === (assignment?.machineId || slot?.machineId)
  )
  const shift = shifts.find(
    (s) => s.id === (assignment?.shiftInstanceId || slot?.shiftInstanceId)
  )

  const handleSave = async () => {
    if (!canEdit) return

    setLoading(true)
    setError(null)

    try {
      if (assignment) {
        // Update existing assignment
        const response = await fetch(`/api/schedule/${assignment.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status,
            completedQty,
            scrappedQty,
            notes: notes || null,
          }),
        })

        if (!response.ok) {
          const data = await response.json()
          throw new Error(data.error || 'Failed to update assignment')
        }
      }

      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!assignment || !canEdit) return

    if (!confirm('Remove this assignment? This cannot be undone.')) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/schedule/${assignment.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to delete assignment')
      }

      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveOperator = async (operatorAssignmentId: string) => {
    if (!assignment || !canEdit) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(
        `/api/schedule/${assignment.id}/operators/${operatorAssignmentId}`,
        { method: 'DELETE' }
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to remove operator')
      }

      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-md bg-[var(--background)] rounded-t-xl md:rounded-xl shadow-xl animate-slide-in md:animate-fade-in max-h-[90vh] overflow-auto">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--background)]">
          <div>
            <h2 className="font-semibold">
              {assignment ? 'Assignment Details' : 'New Assignment'}
            </h2>
            <p className="text-sm text-[var(--muted)]">
              {machine?.name} - {shift?.template.name}
            </p>
          </div>
          <button onClick={onClose} className="btn-ghost p-2">
            &times;
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Part info */}
          {assignment?.part && (
            <div>
              <label className="label block mb-1">Part</label>
              <div className="p-3 rounded-md bg-[var(--secondary)]">
                <div className="font-medium">{assignment.part.partNumber}</div>
                {assignment.part.description && (
                  <div className="text-sm text-[var(--muted)]">
                    {assignment.part.description}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Operators */}
          {assignment && assignment.operatorAssignments.length > 0 && (
            <div>
              <label className="label block mb-1">Operators</label>
              <div className="space-y-2">
                {assignment.operatorAssignments.map((oa) => (
                  <div
                    key={oa.id}
                    className="flex items-center justify-between p-2 rounded-md bg-[var(--secondary)]"
                  >
                    <div>
                      <div className="font-medium text-sm">{oa.user.name}</div>
                      <div className="text-xs text-[var(--muted)]">{oa.user.email}</div>
                    </div>
                    {canEdit && (
                      <button
                        onClick={() => handleRemoveOperator(oa.id)}
                        className="btn-ghost text-xs text-[var(--destructive)]"
                        disabled={loading}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Status */}
          {assignment && (
            <div>
              <label className="label block mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
                className="input"
                disabled={!canEdit}
              >
                {statusOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Production counts */}
          {assignment && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label block mb-1">Completed</label>
                <input
                  type="number"
                  min="0"
                  value={completedQty}
                  onChange={(e) => setCompletedQty(parseInt(e.target.value) || 0)}
                  className="input"
                  disabled={!canEdit}
                />
              </div>
              <div>
                <label className="label block mb-1">Scrapped</label>
                <input
                  type="number"
                  min="0"
                  value={scrappedQty}
                  onChange={(e) => setScrappedQty(parseInt(e.target.value) || 0)}
                  className="input"
                  disabled={!canEdit}
                />
              </div>
            </div>
          )}

          {/* Notes */}
          {assignment && (
            <div>
              <label className="label block mb-1">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input min-h-[80px] resize-none"
                placeholder="Add notes..."
                disabled={!canEdit}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        {canEdit && assignment && (
          <div className="sticky bottom-0 flex items-center justify-between p-4 border-t border-[var(--border)] bg-[var(--background)]">
            <button
              onClick={handleDelete}
              className="btn btn-destructive"
              disabled={loading}
            >
              Delete
            </button>
            <button
              onClick={handleSave}
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner mr-2" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        )}

        {/* Close button for new/view only */}
        {(!canEdit || !assignment) && (
          <div className="p-4 border-t border-[var(--border)]">
            <button onClick={onClose} className="btn btn-secondary w-full">
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
