'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { cn } from '@/lib/utils'
import { UserWithSkills, Role, SkillType } from '@/types'
import { UserModal } from '@/components/people/user-modal'

export default function PeoplePage() {
  const { data: session } = useSession()
  const [users, setUsers] = useState<UserWithSkills[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all')
  const [showInactive, setShowInactive] = useState(false)
  const [selectedUser, setSelectedUser] = useState<UserWithSkills | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)

  const canEdit = session?.user?.role === Role.ADMIN || session?.user?.role === Role.EDITOR

  useEffect(() => {
    fetchUsers()
  }, [showInactive])

  const fetchUsers = async () => {
    setLoading(true)
    setError(null)
    try {
      const url = showInactive ? '/api/users' : '/api/users?active=true'
      const response = await fetch(url)
      if (!response.ok) throw new Error('Failed to fetch users')
      const data = await response.json()
      setUsers(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  const filteredUsers = users
    .filter((u) => roleFilter === 'all' || u.role === roleFilter)
    .filter(
      (u) =>
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase())
    )

  const roleOptions: { value: Role | 'all'; label: string }[] = [
    { value: 'all', label: 'All Roles' },
    { value: 'ADMIN', label: 'Admins' },
    { value: 'EDITOR', label: 'Editors' },
    { value: 'USER', label: 'Users' },
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[var(--background)] border-b border-[var(--border)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">People</h1>
          {canEdit && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn btn-primary"
            >
              + Add User
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input flex-1"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as Role | 'all')}
            className="input sm:w-40"
          >
            {roleOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="rounded border-[var(--border)]"
          />
          Show inactive users
        </label>
      </div>

      {/* Users list */}
      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="spinner w-8 h-8" />
          </div>
        ) : error ? (
          <div className="text-center text-[var(--destructive)] py-8">{error}</div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center text-[var(--muted)] py-8">No users found</div>
        ) : (
          <div className="space-y-2">
            {filteredUsers.map((user) => (
              <UserCard
                key={user.id}
                user={user}
                onClick={() => setSelectedUser(user)}
              />
            ))}
          </div>
        )}
      </div>

      {/* User detail/edit modal */}
      {selectedUser && (
        <UserModal
          user={selectedUser}
          canEdit={canEdit}
          currentUserRole={session?.user?.role || Role.USER}
          onClose={() => setSelectedUser(null)}
          onSave={() => {
            setSelectedUser(null)
            fetchUsers()
          }}
        />
      )}

      {/* Create user modal */}
      {showCreateModal && (
        <UserModal
          user={null}
          canEdit={true}
          currentUserRole={session?.user?.role || Role.USER}
          onClose={() => setShowCreateModal(false)}
          onSave={() => {
            setShowCreateModal(false)
            fetchUsers()
          }}
        />
      )}
    </div>
  )
}

function UserCard({
  user,
  onClick,
}: {
  user: UserWithSkills
  onClick: () => void
}) {
  const machineSkills = user.skills.filter((s) => s.type === SkillType.MACHINE)
  const processSkills = user.skills.filter((s) => s.type === SkillType.PROCESS)

  const roleColors: Record<Role, string> = {
    ADMIN: 'bg-purple-100 text-purple-800',
    EDITOR: 'bg-blue-100 text-blue-800',
    USER: 'bg-gray-100 text-gray-800',
  }

  return (
    <div
      onClick={onClick}
      className={cn(
        'card cursor-pointer hover:shadow-md transition-shadow',
        !user.active && 'opacity-60'
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold">{user.name}</span>
            <span className={cn('badge text-xs', roleColors[user.role as Role])}>
              {user.role}
            </span>
            {!user.active && (
              <span className="badge badge-default text-xs">Inactive</span>
            )}
          </div>
          <p className="text-sm text-[var(--muted)] mt-1">{user.email}</p>
          {user.phone && (
            <p className="text-xs text-[var(--muted)]">{user.phone}</p>
          )}
        </div>
      </div>

      {/* Skills summary */}
      <div className="mt-3 flex flex-wrap gap-1">
        {machineSkills.length > 0 && (
          <span className="badge badge-default text-xs">
            {machineSkills.length} machines
          </span>
        )}
        {processSkills.map((s) => (
          <span key={s.id} className="badge badge-primary text-xs">
            {s.process?.name}
          </span>
        ))}
      </div>

      {/* Status indicators */}
      <div className="mt-2 flex items-center gap-3 text-xs text-[var(--muted)]">
        {user.phoneVerified && (
          <span className="flex items-center gap-1">
            <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Phone verified
          </span>
        )}
        {user.canEnterAnyCounts && (
          <span>Can enter all counts</span>
        )}
      </div>
    </div>
  )
}
