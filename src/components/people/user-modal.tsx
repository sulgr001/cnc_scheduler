'use client'

import { useState, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { UserWithSkills, MachineWithGroup, Role, SkillType } from '@/types'

type Process = {
  id: string
  name: string
  description: string | null
}

type UserModalProps = {
  user: UserWithSkills | null
  canEdit: boolean
  currentUserRole: Role
  onClose: () => void
  onSave: () => void
}

export function UserModal({ user, canEdit, currentUserRole, onClose, onSave }: UserModalProps) {
  const [name, setName] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>((user?.role as Role) || 'USER')
  const [active, setActive] = useState(user?.active ?? true)
  const [canEnterAnyCounts, setCanEnterAnyCounts] = useState(user?.canEnterAnyCounts ?? false)
  const [machines, setMachines] = useState<MachineWithGroup[]>([])
  const [processes, setProcesses] = useState<Process[]>([])
  const [selectedMachineIds, setSelectedMachineIds] = useState<string[]>(
    user?.skills.filter((s) => s.type === SkillType.MACHINE).map((s) => s.machineId!) || []
  )
  const [selectedProcessIds, setSelectedProcessIds] = useState<string[]>(
    user?.skills.filter((s) => s.type === SkillType.PROCESS).map((s) => s.processId!) || []
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'info' | 'skills'>('info')

  useEffect(() => {
    fetchMachinesAndProcesses()
  }, [])

  const fetchMachinesAndProcesses = async () => {
    try {
      const [machinesRes, processesRes] = await Promise.all([
        fetch('/api/machines'),
        fetch('/api/processes'),
      ])
      if (machinesRes.ok) setMachines(await machinesRes.json())
      if (processesRes.ok) setProcesses(await processesRes.json())
    } catch (err) {
      console.error('Failed to fetch data:', err)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canEdit) return

    setLoading(true)
    setError(null)

    try {
      const url = user ? `/api/users/${user.id}` : '/api/users'
      const method = user ? 'PATCH' : 'POST'

      const body: Record<string, unknown> = {
        name,
        email,
        phone: phone || null,
        role,
        active,
        canEnterAnyCounts,
        machineSkillIds: selectedMachineIds,
        processSkillIds: selectedProcessIds,
      }

      if (!user || password) {
        body.password = password
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save user')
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

  const toggleProcess = (processId: string) => {
    setSelectedProcessIds((prev) =>
      prev.includes(processId)
        ? prev.filter((id) => id !== processId)
        : [...prev, processId]
    )
  }

  const selectAllMachines = () => {
    setSelectedMachineIds(machines.map((m) => m.id))
  }

  const clearAllMachines = () => {
    setSelectedMachineIds([])
  }

  // Group machines by group
  const groupedMachines = machines.reduce((acc, machine) => {
    const groupName = machine.group?.name || 'Ungrouped'
    if (!acc[groupName]) acc[groupName] = []
    acc[groupName].push(machine)
    return acc
  }, {} as Record<string, MachineWithGroup[]>)

  const canEditRole = currentUserRole === Role.ADMIN

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-[var(--background)] rounded-t-xl md:rounded-xl shadow-xl max-h-[90vh] overflow-auto animate-slide-in md:animate-fade-in">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--background)]">
          <h2 className="font-semibold">
            {user ? (canEdit ? 'Edit User' : 'User Details') : 'New User'}
          </h2>
          <button onClick={onClose} className="btn-ghost p-2">&times;</button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[var(--border)]">
          <button
            onClick={() => setTab('info')}
            className={cn(
              'flex-1 py-2 text-sm font-medium',
              tab === 'info' ? 'border-b-2 border-[var(--foreground)]' : 'text-[var(--muted)]'
            )}
          >
            Info
          </button>
          <button
            onClick={() => setTab('skills')}
            className={cn(
              'flex-1 py-2 text-sm font-medium',
              tab === 'skills' ? 'border-b-2 border-[var(--foreground)]' : 'text-[var(--muted)]'
            )}
          >
            Skills
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {tab === 'info' && (
            <>
              <div>
                <label className="label block mb-1">Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input"
                  required
                  disabled={!canEdit}
                />
              </div>

              <div>
                <label className="label block mb-1">Email *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input"
                  required
                  disabled={!canEdit}
                />
              </div>

              <div>
                <label className="label block mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input"
                  placeholder="+1234567890"
                  disabled={!canEdit}
                />
              </div>

              <div>
                <label className="label block mb-1">
                  {user ? 'New Password (leave blank to keep)' : 'Password *'}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input"
                  required={!user}
                  disabled={!canEdit}
                />
              </div>

              <div>
                <label className="label block mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="input"
                  disabled={!canEditRole}
                >
                  <option value="USER">User</option>
                  <option value="EDITOR">Editor</option>
                  {currentUserRole === Role.ADMIN && <option value="ADMIN">Admin</option>}
                </select>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="rounded border-[var(--border)]"
                    disabled={!canEdit}
                  />
                  <span className="text-sm">Active</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={canEnterAnyCounts}
                    onChange={(e) => setCanEnterAnyCounts(e.target.checked)}
                    className="rounded border-[var(--border)]"
                    disabled={!canEdit}
                  />
                  <span className="text-sm">Can enter counts for any machine</span>
                </label>
              </div>
            </>
          )}

          {tab === 'skills' && (
            <>
              {/* Process skills */}
              <div>
                <label className="label block mb-2">Process Skills</label>
                <div className="flex flex-wrap gap-2">
                  {processes.map((process) => (
                    <button
                      key={process.id}
                      type="button"
                      onClick={() => canEdit && toggleProcess(process.id)}
                      disabled={!canEdit}
                      className={cn(
                        'px-3 py-1.5 text-sm rounded-md border transition-colors',
                        selectedProcessIds.includes(process.id)
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                          : 'bg-[var(--secondary)] border-[var(--border)]',
                        !canEdit && 'cursor-default'
                      )}
                    >
                      {process.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Machine skills */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label">Machine Qualifications</label>
                  {canEdit && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={selectAllMachines}
                        className="text-xs text-[var(--primary)] hover:underline"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={clearAllMachines}
                        className="text-xs text-[var(--muted)] hover:underline"
                      >
                        Clear All
                      </button>
                    </div>
                  )}
                </div>
                <div className="max-h-64 overflow-auto border border-[var(--border)] rounded-md p-2 space-y-3">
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
                  {selectedMachineIds.length} of {machines.length} machines selected
                </p>
              </div>
            </>
          )}
        </form>

        {/* Footer */}
        {canEdit && (
          <div className="sticky bottom-0 flex items-center justify-end p-4 border-t border-[var(--border)] bg-[var(--background)]">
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
              ) : user ? (
                'Save Changes'
              ) : (
                'Create User'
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
