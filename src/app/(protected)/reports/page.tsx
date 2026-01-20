'use client'

import { useState, useEffect } from 'react'
import { format, subDays, startOfWeek, endOfWeek } from 'date-fns'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { cn, formatDate, formatPercentage } from '@/lib/utils'

type MetricData = {
  label: string
  completed: number
  scrapped: number
  scrapRate: number
}

type GroupBy = 'machine' | 'part' | 'operator' | 'day'

export default function ReportsPage() {
  const [dateRange, setDateRange] = useState({
    start: format(subDays(new Date(), 7), 'yyyy-MM-dd'),
    end: format(new Date(), 'yyyy-MM-dd'),
  })
  const [groupBy, setGroupBy] = useState<GroupBy>('machine')
  const [data, setData] = useState<MetricData[]>([])
  const [summary, setSummary] = useState({ completed: 0, scrapped: 0, scrapRate: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchMetrics()
  }, [dateRange, groupBy])

  const fetchMetrics = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        startDate: dateRange.start,
        endDate: dateRange.end,
        groupBy,
      })
      const response = await fetch(`/api/metrics?${params}`)
      if (!response.ok) throw new Error('Failed to fetch metrics')
      const result = await response.json()
      setData(result.data)
      setSummary(result.summary)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load metrics')
    } finally {
      setLoading(false)
    }
  }

  const setQuickRange = (range: 'today' | 'week' | 'month') => {
    const today = new Date()
    let start: Date
    switch (range) {
      case 'today':
        start = today
        break
      case 'week':
        start = startOfWeek(today, { weekStartsOn: 1 })
        break
      case 'month':
        start = subDays(today, 30)
        break
    }
    setDateRange({
      start: format(start, 'yyyy-MM-dd'),
      end: format(today, 'yyyy-MM-dd'),
    })
  }

  const COLORS = ['#171717', '#525252', '#737373', '#a3a3a3', '#d4d4d4']

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-bold">Production Reports</h1>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex gap-2">
            <button
              onClick={() => setQuickRange('today')}
              className="btn btn-ghost text-xs"
            >
              Today
            </button>
            <button
              onClick={() => setQuickRange('week')}
              className="btn btn-ghost text-xs"
            >
              This Week
            </button>
            <button
              onClick={() => setQuickRange('month')}
              className="btn btn-ghost text-xs"
            >
              Last 30 Days
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1">
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange((prev) => ({ ...prev, start: e.target.value }))}
              className="input text-sm flex-1"
            />
            <span className="text-[var(--muted)]">to</span>
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange((prev) => ({ ...prev, end: e.target.value }))}
              className="input text-sm flex-1"
            />
          </div>

          <select
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as GroupBy)}
            className="input text-sm sm:w-40"
          >
            <option value="machine">By Machine</option>
            <option value="part">By Part</option>
            <option value="operator">By Operator</option>
            <option value="day">By Day</option>
          </select>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card text-center">
          <div className="text-2xl font-bold">{summary.completed.toLocaleString()}</div>
          <div className="text-sm text-[var(--muted)]">Completed</div>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-[var(--destructive)]">
            {summary.scrapped.toLocaleString()}
          </div>
          <div className="text-sm text-[var(--muted)]">Scrapped</div>
        </div>
        <div className="card text-center">
          <div className={cn(
            'text-2xl font-bold',
            summary.scrapRate > 0.05 ? 'text-[var(--destructive)]' : 'text-[var(--success)]'
          )}>
            {formatPercentage(summary.scrapRate)}
          </div>
          <div className="text-sm text-[var(--muted)]">Scrap Rate</div>
        </div>
      </div>

      {/* Charts */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="spinner w-8 h-8" />
        </div>
      ) : error ? (
        <div className="text-center text-[var(--destructive)] py-8">{error}</div>
      ) : data.length === 0 ? (
        <div className="text-center text-[var(--muted)] py-8">
          No production data for the selected period
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Bar chart */}
          <div className="card">
            <h3 className="font-medium mb-4">Production by {groupBy}</h3>
            <div className="h-64 md:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} layout="vertical" margin={{ left: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis type="number" stroke="var(--muted)" fontSize={12} />
                  <YAxis
                    dataKey="label"
                    type="category"
                    stroke="var(--muted)"
                    fontSize={11}
                    width={55}
                    tickFormatter={(value) =>
                      value.length > 8 ? value.substring(0, 8) + '...' : value
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--background)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="completed" name="Completed" fill="#171717" />
                  <Bar dataKey="scrapped" name="Scrapped" fill="#dc2626" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pie chart for scrap distribution */}
          <div className="card">
            <h3 className="font-medium mb-4">Scrap Distribution</h3>
            <div className="h-64 md:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.filter((d) => d.scrapped > 0)}
                    dataKey="scrapped"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) =>
                      `${name.length > 6 ? name.substring(0, 6) + '..' : name} ${(percent * 100).toFixed(0)}%`
                    }
                    labelLine={false}
                    fontSize={10}
                  >
                    {data.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--background)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Data table */}
          <div className="card md:col-span-2 overflow-x-auto">
            <h3 className="font-medium mb-4">Detailed Data</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="text-left py-2 font-medium">
                    {groupBy.charAt(0).toUpperCase() + groupBy.slice(1)}
                  </th>
                  <th className="text-right py-2 font-medium">Completed</th>
                  <th className="text-right py-2 font-medium">Scrapped</th>
                  <th className="text-right py-2 font-medium">Scrap Rate</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.label} className="border-b border-[var(--border)]">
                    <td className="py-2">{row.label}</td>
                    <td className="text-right py-2">{row.completed.toLocaleString()}</td>
                    <td className="text-right py-2 text-[var(--destructive)]">
                      {row.scrapped.toLocaleString()}
                    </td>
                    <td
                      className={cn(
                        'text-right py-2',
                        row.scrapRate > 0.05 ? 'text-[var(--destructive)]' : ''
                      )}
                    >
                      {formatPercentage(row.scrapRate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
