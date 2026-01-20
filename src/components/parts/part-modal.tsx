'use client'

import { useState, useEffect } from 'react'
import { cn, formatDate } from '@/lib/utils'
import { PartWithMachines, MachineWithGroup, PartStatus } from '@/types'

type PartModalProps = {
  part: PartWithMachines | null
  canEdit: boolean
  onClose: () => void
  onSave: () => void
}

const statusOptions: { value: PartStatus; label: string }[] = [
  { value: 'IN_PRODUCTION', label: 'In Production' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'IN_PROCESS_DEVELOPMENT', label: 'In Process Development' },
]

export function PartModal({ part, canEdit, onClose, onSave }: PartModalProps) {
  const [partNumber, setPartNumber] = useState(part?.partNumber || '')
  const [description, setDescription] = useState(part?.description || '')
  const [status, setStatus] = useState<PartStatus>((part?.status as PartStatus) || 'IN_PRODUCTION')
  const [customer, setCustomer] = useState(part?.customer || '')
  const [dueDate, setDueDate] = useState(
    part?.dueDate ? formatDate(part.dueDate, 'yyyy-MM-dd') : ''
  )
  const [notes, setNotes] = useState(part?.notes || '')
  const [selectedMachineIds, setSelectedMachineIds] = useState<string[]>(
    part?.partMachines.map((pm) => pm.machineId) || []
  )
  const [machines, setMachines] = useState<MachineWithGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchMachines()
  }, [])

  const fetchMachines = async () => {
    try {
      const response = await fetch('/api/machines')
      if (response.ok) {
        const data = await response.json()
        setMachines(data)
      }
    } catch (err) {
      console.error('Failed to fetch machines:', err)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canEdit) return

    setLoading(true)
    setError(null)

    try {
      const url = part ? `/api/parts/${part.id}` : '/api/parts'
      const method = part ? 'PATCH' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partNumber,
          description: description || null,
          status,
          customer: customer || null,
          dueDate: dueDate || null,
          notes: notes || null,
          machineIds: selectedMachineIds,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save part')
      }

      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!part || !canEdit) return
    if (!confirm('Delete this part? This cannot be undone.')) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/parts/${part.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to delete part')
      }

      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const toggleMachine = (machineId: string) => {
    setSelectedMachineIds((prev) =>
      prev.includes(machineId)
        ? prev.filter((id) => id !== machineId)
        : [...prev, machineId]
    )
  }

  // Group machines by group
  const groupedMachines = machines.reduce((acc, machine) => {
    const groupName = machine.group?.name || 'Ungrouped'
    if (!acc[groupName]) {
      acc[groupName] = []
    }
    acc[groupName].push(machine)
    return acc
  }, {} as Record<string, MachineWithGroup[]>)

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-[var(--background)] rounded-t-xl md:rounded-xl shadow-xl max-h-[90vh] overflow-auto animate-slide-in md:animate-fade-in">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--background)]">
          <h2 className="font-semibold">
            {part ? (canEdit ? 'Edit Part' : 'Part Details') : 'New Part'}
          </h2>
          <button onClick={onClose} className="btn-ghost p-2">
            &times;
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="label block mb-1">Part Number *</label>
            <input
              type="text"
              value={partNumber}
              onChange={(e) => setPartNumber(e.target.value)}
              className="input"
              required
              disabled={!canEdit}
            />
          </div>

          <div>
            <label className="label block mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input"
              disabled={!canEdit}
            />
          </div>

          <div>
            <label className="label block mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PartStatus)}
              className="input"
              disabled={!canEdit}
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label block mb-1">Customer</label>
              <input
                type="text"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                className="input"
                disabled={!canEdit}
              />
            </div>
            <div>
              <label className="label block mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input"
                disabled={!canEdit}
              />
            </div>
          </div>

          <div>
            <label className="label block mb-1">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input min-h-[80px] resize-none"
              disabled={!canEdit}
            />
          </div>

          {/* Machine compatibility */}
          <div>
            <label className="label block mb-2">Compatible Machines</label>
            <div className="max-h-48 overflow-auto border border-[var(--border)] rounded-md p-2 space-y-3">
              {Object.entries(groupedMachines).map(([groupName, groupMachines]) => (
                <div key={groupName}>
                  <div className="text-xs font-medium text-[var(--muted)] mb-1">
                    {groupName}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {groupMachines.map((machine) => (
                      <button
                        key={machine.id}
                        type="button"
                        onClick={() => canEdit && toggleMachine(machine.id)}
                        disabled={!canEdit}
                        className={cn(
                          'px-2 py-1 text-xs rounded-md border transition-colors',
                          selectedMachineIds.includes(machine.id)
                            ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                            : 'bg-[var(--secondary)] border-[var(--border)]',
                          !canEdit && 'cursor-default'
                        )}
                      >
                        {machine.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--muted)] mt-1">
              {selectedMachineIds.length} machines selected
            </p>
          </div>
        </form>

        {/* Footer */}
        {canEdit && (
          <div className="sticky bottom-0 flex items-center justify-between p-4 border-t border-[var(--border)] bg-[var(--background)]">
            {part ? (
              <button
                type="button"
                onClick={handleDelete}
                className="btn btn-destructive"
                disabled={loading}
              >
                Delete
              </button>
            ) : (
              <div />
            )}
            <button
              type="submit"
              onClick={handleSubmit}
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner mr-2" />
                  Saving...
                </>
              ) : part ? (
                'Save Changes'
              ) : (
                'Create Part'
              )}
            </button>
          </div>
        )}

        {!canEdit && (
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
