'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { redirect } from 'next/navigation'
import { cn, formatTime } from '@/lib/utils'
import { Role } from '@/types'

type ShiftTemplate = {
  id: string
  name: string
  startTime: string
  endTime: string
  daysOfWeek: string
  isToolChange: boolean
  requiredPeople: number
  active: boolean
}

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function ShiftsPage() {
  const { data: session } = useSession()
  const [shifts, setShifts] = useState<ShiftTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingShift, setEditingShift] = useState<ShiftTemplate | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  if (session?.user?.role !== Role.ADMIN) {
    redirect('/schedule')
  }

  useEffect(() => {
    fetchShifts()
  }, [])

  const fetchShifts = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/shifts')
      if (!response.ok) throw new Error('Failed to fetch shifts')
      setShifts(await response.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shifts')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Shift Templates</h1>
        <button onClick={() => setShowCreate(true)} className="btn btn-primary">
          + Add Shift
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32">
          <div className="spinner w-8 h-8" />
        </div>
      ) : error ? (
        <div className="text-center text-[var(--destructive)] py-8">{error}</div>
      ) : (
        <div className="space-y-3">
          {shifts.map((shift) => (
            <ShiftCard
              key={shift.id}
              shift={shift}
              onClick={() => setEditingShift(shift)}
            />
          ))}
        </div>
      )}

      {(editingShift || showCreate) && (
        <ShiftModal
          shift={editingShift}
          onClose={() => {
            setEditingShift(null)
            setShowCreate(false)
          }}
          onSave={() => {
            setEditingShift(null)
            setShowCreate(false)
            fetchShifts()
          }}
        />
      )}
    </div>
  )
}

function ShiftCard({ shift, onClick }: { shift: ShiftTemplate; onClick: () => void }) {
  const daysOfWeek: number[] = JSON.parse(shift.daysOfWeek)

  return (
    <div
      onClick={onClick}
      className={cn(
        'card cursor-pointer hover:shadow-md transition-shadow',
        !shift.active && 'opacity-60'
      )}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold">{shift.name}</span>
            {shift.isToolChange && (
              <span className="badge bg-amber-100 text-amber-800 text-xs">Tool Change</span>
            )}
            {!shift.active && (
              <span className="badge badge-default text-xs">Inactive</span>
            )}
          </div>
          <p className="text-sm text-[var(--muted)] mt-1">
            {formatTime(shift.startTime)} - {formatTime(shift.endTime)}
          </p>
        </div>
        <div className="text-right text-xs text-[var(--muted)]">
          {shift.requiredPeople} operator{shift.requiredPeople !== 1 ? 's' : ''} required
        </div>
      </div>

      <div className="flex gap-1 mt-3">
        {DAY_NAMES.map((day, idx) => (
          <span
            key={day}
            className={cn(
              'px-2 py-1 text-xs rounded',
              daysOfWeek.includes(idx)
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                : 'bg-[var(--secondary)] text-[var(--muted)]'
            )}
          >
            {day}
          </span>
        ))}
      </div>
    </div>
  )
}

function ShiftModal({
  shift,
  onClose,
  onSave,
}: {
  shift: ShiftTemplate | null
  onClose: () => void
  onSave: () => void
}) {
  const [name, setName] = useState(shift?.name || '')
  const [startTime, setStartTime] = useState(shift?.startTime || '05:00')
  const [endTime, setEndTime] = useState(shift?.endTime || '14:30')
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(
    shift ? JSON.parse(shift.daysOfWeek) : [0, 1, 2, 3, 4]
  )
  const [isToolChange, setIsToolChange] = useState(shift?.isToolChange || false)
  const [requiredPeople, setRequiredPeople] = useState(shift?.requiredPeople || 1)
  const [active, setActive] = useState(shift?.active ?? true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggleDay = (day: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const url = shift ? `/api/shifts/${shift.id}` : '/api/shifts'
      const method = shift ? 'PATCH' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          startTime,
          endTime,
          daysOfWeek: JSON.stringify(daysOfWeek.sort()),
          isToolChange,
          requiredPeople,
          active,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save shift')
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
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-[var(--background)] rounded-t-xl md:rounded-xl shadow-xl max-h-[90vh] overflow-auto animate-slide-in md:animate-fade-in">
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--background)]">
          <h2 className="font-semibold">{shift ? 'Edit Shift' : 'New Shift'}</h2>
          <button onClick={onClose} className="btn-ghost p-2">&times;</button>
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label block mb-1">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="input"
                required
              />
            </div>
            <div>
              <label className="label block mb-1">End Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="input"
                required
              />
            </div>
          </div>

          <div>
            <label className="label block mb-2">Days of Week</label>
            <div className="flex gap-1">
              {DAY_NAMES.map((day, idx) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  className={cn(
                    'px-3 py-2 text-sm rounded-md border transition-colors',
                    daysOfWeek.includes(idx)
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--secondary)] border-[var(--border)]'
                  )}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label block mb-1">Required Operators</label>
            <input
              type="number"
              min="1"
              max="10"
              value={requiredPeople}
              onChange={(e) => setRequiredPeople(parseInt(e.target.value) || 1)}
              className="input w-24"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isToolChange}
                onChange={(e) => setIsToolChange(e.target.checked)}
                className="rounded border-[var(--border)]"
              />
              <span className="text-sm">Tool change shift (consumables only)</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="rounded border-[var(--border)]"
              />
              <span className="text-sm">Active</span>
            </label>
          </div>
        </form>

        <div className="sticky bottom-0 flex items-center justify-end p-4 border-t border-[var(--border)] bg-[var(--background)]">
          <button
            type="submit"
            onClick={handleSubmit}
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? 'Saving...' : shift ? 'Save Changes' : 'Create Shift'}
          </button>
        </div>
      </div>
    </div>
  )
}
