'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { redirect } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Role } from '@/types'

type Process = {
  id: string
  name: string
}

type MachineGroup = {
  id: string
  name: string
  description: string | null
}

type MachineProcess = {
  id: string
  processId: string
  required: boolean
  process: Process
}

type Machine = {
  id: string
  name: string
  description: string | null
  groupId: string | null
  active: boolean
  group: MachineGroup | null
  machineProcesses: MachineProcess[]
}

export default function MachinesPage() {
  const { data: session } = useSession()
  const [machines, setMachines] = useState<Machine[]>([])
  const [groups, setGroups] = useState<MachineGroup[]>([])
  const [processes, setProcesses] = useState<Process[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [showGroupModal, setShowGroupModal] = useState(false)
  const [showInactive, setShowInactive] = useState(false)

  if (session?.user?.role !== Role.ADMIN && session?.user?.role !== Role.EDITOR) {
    redirect('/schedule')
  }

  const isAdmin = session?.user?.role === Role.ADMIN

  useEffect(() => {
    fetchData()
  }, [showInactive])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [machinesRes, groupsRes, processesRes] = await Promise.all([
        fetch(`/api/machines?includeInactive=${showInactive}`),
        fetch('/api/machine-groups'),
        fetch('/api/processes'),
      ])

      if (!machinesRes.ok) throw new Error('Failed to fetch machines')
      if (!groupsRes.ok) throw new Error('Failed to fetch groups')
      if (!processesRes.ok) throw new Error('Failed to fetch processes')

      setMachines(await machinesRes.json())
      setGroups(await groupsRes.json())
      setProcesses(await processesRes.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  // Group machines by their group
  const groupedMachines = machines.reduce(
    (acc, machine) => {
      const groupName = machine.group?.name || 'Ungrouped'
      if (!acc[groupName]) acc[groupName] = []
      acc[groupName].push(machine)
      return acc
    },
    {} as Record<string, Machine[]>
  )

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Machines</h1>
        <div className="flex gap-2">
          {isAdmin && (
            <button onClick={() => setShowGroupModal(true)} className="btn btn-secondary">
              Manage Groups
            </button>
          )}
          <button onClick={() => setShowCreate(true)} className="btn btn-primary">
            + Add Machine
          </button>
        </div>
      </div>

      <div className="flex items-center gap-4 mb-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="rounded border-gray-300"
          />
          Show inactive machines
        </label>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32">
          <div className="spinner w-8 h-8" />
        </div>
      ) : error ? (
        <div className="text-center text-[var(--destructive)] py-8">{error}</div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedMachines)
            .sort(([a], [b]) => (a === 'Ungrouped' ? 1 : b === 'Ungrouped' ? -1 : a.localeCompare(b)))
            .map(([groupName, groupMachines]) => (
              <div key={groupName}>
                <h2 className="text-sm font-semibold text-[var(--muted)] uppercase tracking-wide mb-2">
                  {groupName}
                </h2>
                <div className="space-y-2">
                  {groupMachines.map((machine) => (
                    <div
                      key={machine.id}
                      onClick={() => setEditingMachine(machine)}
                      className={cn(
                        'card cursor-pointer hover:shadow-md transition-shadow',
                        !machine.active && 'opacity-60'
                      )}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{machine.name}</span>
                            {!machine.active && (
                              <span className="badge badge-default text-xs">Inactive</span>
                            )}
                          </div>
                          {machine.description && (
                            <p className="text-sm text-[var(--muted)] mt-1">{machine.description}</p>
                          )}
                          {machine.machineProcesses.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {machine.machineProcesses.map((mp) => (
                                <span
                                  key={mp.id}
                                  className="badge badge-default text-xs"
                                >
                                  {mp.process.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}

      {(editingMachine || showCreate) && (
        <MachineModal
          machine={editingMachine}
          groups={groups}
          processes={processes}
          isAdmin={isAdmin}
          onClose={() => {
            setEditingMachine(null)
            setShowCreate(false)
          }}
          onSave={() => {
            setEditingMachine(null)
            setShowCreate(false)
            fetchData()
          }}
        />
      )}

      {showGroupModal && (
        <GroupsModal
          groups={groups}
          onClose={() => setShowGroupModal(false)}
          onSave={() => {
            setShowGroupModal(false)
            fetchData()
          }}
        />
      )}
    </div>
  )
}

function MachineModal({
  machine,
  groups,
  processes,
  isAdmin,
  onClose,
  onSave,
}: {
  machine: Machine | null
  groups: MachineGroup[]
  processes: Process[]
  isAdmin: boolean
  onClose: () => void
  onSave: () => void
}) {
  const [name, setName] = useState(machine?.name || '')
  const [description, setDescription] = useState(machine?.description || '')
  const [groupId, setGroupId] = useState(machine?.groupId || '')
  const [active, setActive] = useState(machine?.active ?? true)
  const [selectedProcessIds, setSelectedProcessIds] = useState<string[]>(
    machine?.machineProcesses.map((mp) => mp.processId) || []
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const url = machine ? `/api/machines/${machine.id}` : '/api/machines'
      const method = machine ? 'PATCH' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description || null,
          groupId: groupId || null,
          active,
          requiredProcessIds: selectedProcessIds,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save machine')
      }

      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!machine || !confirm('Deactivate this machine? It will be hidden from the schedule.')) return

    setLoading(true)
    try {
      const response = await fetch(`/api/machines/${machine.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Failed to delete machine')
      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const toggleProcess = (processId: string) => {
    setSelectedProcessIds((prev) =>
      prev.includes(processId) ? prev.filter((id) => id !== processId) : [...prev, processId]
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-[var(--background)] rounded-t-xl md:rounded-xl shadow-xl max-h-[90vh] overflow-auto animate-slide-in md:animate-fade-in">
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--background)]">
          <h2 className="font-semibold">{machine ? 'Edit Machine' : 'New Machine'}</h2>
          <button onClick={onClose} className="btn-ghost p-2">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="label block mb-1">Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
              required
            />
          </div>

          <div>
            <label className="label block mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input min-h-[80px] resize-none"
            />
          </div>

          <div>
            <label className="label block mb-1">Group</label>
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="input"
            >
              <option value="">No group</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label block mb-2">Required Process Skills</label>
            <p className="text-xs text-[var(--muted)] mb-2">
              Operators must have these skills to be assigned to this machine
            </p>
            <div className="space-y-2 max-h-32 overflow-auto">
              {processes.map((process) => (
                <label key={process.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedProcessIds.includes(process.id)}
                    onChange={() => toggleProcess(process.id)}
                    className="rounded border-gray-300"
                  />
                  <span className="text-sm">{process.name}</span>
                </label>
              ))}
            </div>
          </div>

          {machine && isAdmin && (
            <div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-gray-300"
                />
                <span className="text-sm">Active</span>
              </label>
              <p className="text-xs text-[var(--muted)] mt-1">
                Inactive machines are hidden from the schedule
              </p>
            </div>
          )}
        </form>

        <div className="sticky bottom-0 flex items-center justify-between p-4 border-t border-[var(--border)] bg-[var(--background)]">
          {machine && isAdmin ? (
            <button
              type="button"
              onClick={handleDelete}
              className="btn btn-destructive"
              disabled={loading}
            >
              Deactivate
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
            {loading ? 'Saving...' : machine ? 'Save Changes' : 'Create Machine'}
          </button>
        </div>
      </div>
    </div>
  )
}

function GroupsModal({
  groups,
  onClose,
  onSave,
}: {
  groups: MachineGroup[]
  onClose: () => void
  onSave: () => void
}) {
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupDesc, setNewGroupDesc] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newGroupName.trim()) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/machine-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newGroupName, description: newGroupDesc || null }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to create group')
      }

      setNewGroupName('')
      setNewGroupDesc('')
      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-[var(--background)] rounded-t-xl md:rounded-xl shadow-xl max-h-[90vh] overflow-auto animate-slide-in md:animate-fade-in">
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--background)]">
          <h2 className="font-semibold">Machine Groups</h2>
          <button onClick={onClose} className="btn-ghost p-2">
            &times;
          </button>
        </div>

        <div className="p-4 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-sm font-medium">Existing Groups</h3>
            {groups.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No groups created yet</p>
            ) : (
              groups.map((group) => (
                <div key={group.id} className="p-2 rounded bg-[var(--secondary)]">
                  <div className="font-medium">{group.name}</div>
                  {group.description && (
                    <p className="text-xs text-[var(--muted)]">{group.description}</p>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleCreateGroup} className="space-y-3 pt-4 border-t border-[var(--border)]">
            <h3 className="text-sm font-medium">Add New Group</h3>
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Group name"
              className="input"
            />
            <input
              type="text"
              value={newGroupDesc}
              onChange={(e) => setNewGroupDesc(e.target.value)}
              placeholder="Description (optional)"
              className="input"
            />
            <button type="submit" className="btn btn-primary w-full" disabled={loading || !newGroupName.trim()}>
              {loading ? 'Creating...' : 'Create Group'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
