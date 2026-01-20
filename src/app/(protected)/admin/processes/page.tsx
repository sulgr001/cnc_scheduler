'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { redirect } from 'next/navigation'
import { Role } from '@/types'

type Process = {
  id: string
  name: string
  description: string | null
}

export default function ProcessesPage() {
  const { data: session } = useSession()
  const [processes, setProcesses] = useState<Process[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingProcess, setEditingProcess] = useState<Process | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  if (session?.user?.role !== Role.ADMIN) {
    redirect('/schedule')
  }

  useEffect(() => {
    fetchProcesses()
  }, [])

  const fetchProcesses = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/processes')
      if (!response.ok) throw new Error('Failed to fetch processes')
      setProcesses(await response.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load processes')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Process Skills</h1>
        <button onClick={() => setShowCreate(true)} className="btn btn-primary">
          + Add Process
        </button>
      </div>

      <p className="text-sm text-[var(--muted)] mb-4">
        Define process skills that can be assigned to operators. Examples: CNC Operator, Tool
        Changer, Prove-Out, Setup, etc.
      </p>

      {loading ? (
        <div className="flex items-center justify-center h-32">
          <div className="spinner w-8 h-8" />
        </div>
      ) : error ? (
        <div className="text-center text-[var(--destructive)] py-8">{error}</div>
      ) : (
        <div className="space-y-2">
          {processes.map((process) => (
            <div
              key={process.id}
              onClick={() => setEditingProcess(process)}
              className="card cursor-pointer hover:shadow-md transition-shadow"
            >
              <div className="font-semibold">{process.name}</div>
              {process.description && (
                <p className="text-sm text-[var(--muted)] mt-1">{process.description}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {(editingProcess || showCreate) && (
        <ProcessModal
          process={editingProcess}
          onClose={() => {
            setEditingProcess(null)
            setShowCreate(false)
          }}
          onSave={() => {
            setEditingProcess(null)
            setShowCreate(false)
            fetchProcesses()
          }}
        />
      )}
    </div>
  )
}

function ProcessModal({
  process,
  onClose,
  onSave,
}: {
  process: Process | null
  onClose: () => void
  onSave: () => void
}) {
  const [name, setName] = useState(process?.name || '')
  const [description, setDescription] = useState(process?.description || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const url = process ? `/api/processes/${process.id}` : '/api/processes'
      const method = process ? 'PATCH' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description: description || null }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save process')
      }

      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!process || !confirm('Delete this process? This cannot be undone.')) return

    setLoading(true)
    try {
      const response = await fetch(`/api/processes/${process.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Failed to delete process')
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
          <h2 className="font-semibold">{process ? 'Edit Process' : 'New Process'}</h2>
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

          <div>
            <label className="label block mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input min-h-[80px] resize-none"
            />
          </div>
        </form>

        <div className="sticky bottom-0 flex items-center justify-between p-4 border-t border-[var(--border)] bg-[var(--background)]">
          {process ? (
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
            {loading ? 'Saving...' : process ? 'Save Changes' : 'Create Process'}
          </button>
        </div>
      </div>
    </div>
  )
}
