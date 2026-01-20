'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { redirect } from 'next/navigation'
import { Role } from '@/types'

type Setting = {
  key: string
  label: string
  description: string
  type: 'number' | 'boolean' | 'string'
  value: number | boolean | string
  default: number | boolean | string
}

export default function SettingsPage() {
  const { data: session } = useSession()
  const [settings, setSettings] = useState<Setting[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  if (session?.user?.role !== Role.ADMIN) {
    redirect('/schedule')
  }

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/settings')
      if (!response.ok) throw new Error('Failed to fetch settings')
      setSettings(await response.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings')
    } finally {
      setLoading(false)
    }
  }

  const updateSetting = async (key: string, value: number | boolean | string) => {
    setSaving(key)
    setError(null)
    setSuccess(null)

    try {
      const response = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to update setting')
      }

      const updated = await response.json()

      setSettings((prev) =>
        prev.map((s) => (s.key === key ? { ...s, value: updated.value } : s))
      )

      setSuccess(key)
      setTimeout(() => setSuccess(null), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setSaving(null)
    }
  }

  const resetToDefault = async (setting: Setting) => {
    if (!confirm(`Reset "${setting.label}" to default value (${setting.default})?`)) return
    await updateSetting(setting.key, setting.default)
  }

  // Group settings by category
  const operatorSettings = settings.filter((s) =>
    ['maxMachinesPerOperator', 'maxMachinesForProveOut'].includes(s.key)
  )
  const shiftSettings = settings.filter((s) =>
    ['toolChangeMinPeople', 'weekendSignupDeadlineDays', 'scheduleLockedDays'].includes(s.key)
  )
  const notificationSettings = settings.filter((s) =>
    ['smsNotificationsEnabled', 'emailNotificationsEnabled'].includes(s.key)
  )

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold">System Settings</h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Configure system-wide settings for the scheduler
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-32">
          <div className="spinner w-8 h-8" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Operator Settings */}
          <SettingsSection title="Operator Assignments">
            {operatorSettings.map((setting) => (
              <SettingRow
                key={setting.key}
                setting={setting}
                saving={saving === setting.key}
                success={success === setting.key}
                onUpdate={(value) => updateSetting(setting.key, value)}
                onReset={() => resetToDefault(setting)}
              />
            ))}
          </SettingsSection>

          {/* Shift Settings */}
          <SettingsSection title="Shifts & Schedule">
            {shiftSettings.map((setting) => (
              <SettingRow
                key={setting.key}
                setting={setting}
                saving={saving === setting.key}
                success={success === setting.key}
                onUpdate={(value) => updateSetting(setting.key, value)}
                onReset={() => resetToDefault(setting)}
              />
            ))}
          </SettingsSection>

          {/* Notification Settings */}
          <SettingsSection title="Notifications">
            {notificationSettings.map((setting) => (
              <SettingRow
                key={setting.key}
                setting={setting}
                saving={saving === setting.key}
                success={success === setting.key}
                onUpdate={(value) => updateSetting(setting.key, value)}
                onReset={() => resetToDefault(setting)}
              />
            ))}
          </SettingsSection>
        </div>
      )}
    </div>
  )
}

function SettingsSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-[var(--muted)] uppercase tracking-wide mb-3">
        {title}
      </h2>
      <div className="card divide-y divide-[var(--border)]">{children}</div>
    </div>
  )
}

function SettingRow({
  setting,
  saving,
  success,
  onUpdate,
  onReset,
}: {
  setting: Setting
  saving: boolean
  success: boolean
  onUpdate: (value: number | boolean | string) => void
  onReset: () => void
}) {
  const [localValue, setLocalValue] = useState(setting.value)

  // Sync local value when setting.value changes
  useEffect(() => {
    setLocalValue(setting.value)
  }, [setting.value])

  const handleNumberBlur = () => {
    if (localValue !== setting.value) {
      onUpdate(localValue)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      ;(e.target as HTMLInputElement).blur()
    }
  }

  return (
    <div className="p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium">{setting.label}</span>
            {success && (
              <span className="text-xs text-green-600">Saved!</span>
            )}
            {saving && (
              <span className="spinner w-3 h-3" />
            )}
          </div>
          <p className="text-sm text-[var(--muted)] mt-0.5">{setting.description}</p>
        </div>

        <div className="flex items-center gap-2">
          {setting.type === 'boolean' ? (
            <button
              onClick={() => onUpdate(!setting.value)}
              disabled={saving}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                setting.value ? 'bg-[var(--primary)]' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  setting.value ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          ) : setting.type === 'number' ? (
            <input
              type="number"
              value={localValue as number}
              onChange={(e) => setLocalValue(Number(e.target.value))}
              onBlur={handleNumberBlur}
              onKeyDown={handleKeyDown}
              disabled={saving}
              className="input w-20 text-center"
              min={0}
            />
          ) : (
            <input
              type="text"
              value={localValue as string}
              onChange={(e) => setLocalValue(e.target.value)}
              onBlur={() => localValue !== setting.value && onUpdate(localValue)}
              onKeyDown={handleKeyDown}
              disabled={saving}
              className="input w-40"
            />
          )}

          {setting.value !== setting.default && (
            <button
              onClick={onReset}
              disabled={saving}
              className="text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
              title="Reset to default"
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
