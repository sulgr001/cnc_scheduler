'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { redirect } from 'next/navigation'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'
import { Role } from '@/types'

type AuditLogEntry = {
  id: string
  userId: string
  user: {
    name: string
    email: string
  }
  action: string
  entityType: string
  entityId: string
  changes: string
  timestamp: string
}

export default function AuditPage() {
  const { data: session } = useSession()
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [filters, setFilters] = useState({
    entityType: 'all',
    action: 'all',
  })

  if (session?.user?.role !== Role.ADMIN) {
    redirect('/schedule')
  }

  useEffect(() => {
    fetchLogs(1)
  }, [filters])

  const fetchLogs = async (pageNum: number) => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: '50',
      })
      if (filters.entityType !== 'all') {
        params.set('entityType', filters.entityType)
      }
      if (filters.action !== 'all') {
        params.set('action', filters.action)
      }

      const response = await fetch(`/api/audit?${params}`)
      if (!response.ok) throw new Error('Failed to fetch audit logs')
      const data = await response.json()

      if (pageNum === 1) {
        setLogs(data.logs)
      } else {
        setLogs((prev) => [...prev, ...data.logs])
      }
      setHasMore(data.hasMore)
      setPage(pageNum)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs')
    } finally {
      setLoading(false)
    }
  }

  const loadMore = () => {
    if (!loading && hasMore) {
      fetchLogs(page + 1)
    }
  }

  const actionColors: Record<string, string> = {
    CREATE: 'bg-green-100 text-green-800',
    UPDATE: 'bg-blue-100 text-blue-800',
    DELETE: 'bg-red-100 text-red-800',
  }

  const entityTypes = [
    'all',
    'ScheduleAssignment',
    'OperatorAssignment',
    'Part',
    'User',
    'Machine',
    'ShiftTemplate',
    'Process',
  ]

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <h1 className="text-xl font-bold mb-6">Audit Log</h1>

      {/* Filters */}
      <div className="card mb-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label className="label block mb-1 text-xs">Entity Type</label>
            <select
              value={filters.entityType}
              onChange={(e) => setFilters((prev) => ({ ...prev, entityType: e.target.value }))}
              className="input text-sm"
            >
              {entityTypes.map((type) => (
                <option key={type} value={type}>
                  {type === 'all' ? 'All Types' : type}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="label block mb-1 text-xs">Action</label>
            <select
              value={filters.action}
              onChange={(e) => setFilters((prev) => ({ ...prev, action: e.target.value }))}
              className="input text-sm"
            >
              <option value="all">All Actions</option>
              <option value="CREATE">Create</option>
              <option value="UPDATE">Update</option>
              <option value="DELETE">Delete</option>
            </select>
          </div>
        </div>
      </div>

      {/* Log entries */}
      {error ? (
        <div className="text-center text-[var(--destructive)] py-8">{error}</div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div key={log.id} className="card">
              <div
                className="flex items-start justify-between cursor-pointer"
                onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={cn('badge text-xs', actionColors[log.action] || 'badge-default')}>
                      {log.action}
                    </span>
                    <span className="font-medium text-sm">{log.entityType}</span>
                    <span className="text-xs text-[var(--muted)]">
                      by {log.user.name}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    {format(new Date(log.timestamp), 'MMM d, yyyy h:mm a')}
                  </p>
                </div>
                <span className="text-[var(--muted)]">
                  {expandedId === log.id ? '−' : '+'}
                </span>
              </div>

              {expandedId === log.id && (
                <div className="mt-3 pt-3 border-t border-[var(--border)]">
                  <div className="text-xs mb-2">
                    <span className="text-[var(--muted)]">Entity ID:</span> {log.entityId}
                  </div>
                  <div className="text-xs">
                    <span className="text-[var(--muted)]">Changes:</span>
                    <pre className="mt-1 p-2 bg-[var(--secondary)] rounded text-[10px] overflow-auto max-h-48">
                      {JSON.stringify(JSON.parse(log.changes), null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center justify-center py-4">
              <div className="spinner w-6 h-6" />
            </div>
          )}

          {!loading && hasMore && (
            <button onClick={loadMore} className="btn btn-secondary w-full">
              Load More
            </button>
          )}

          {!loading && logs.length === 0 && (
            <div className="text-center text-[var(--muted)] py-8">No audit logs found</div>
          )}
        </div>
      )}
    </div>
  )
}
