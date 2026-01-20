'use client'

import { ReactNode, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { cn } from '@/lib/utils'
import { Role } from '@/types'

// Icons as simple SVG components
const CalendarIcon = () => (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
)

const BoxIcon = () => (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
  </svg>
)

const UsersIcon = () => (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>
)

const ChartIcon = () => (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
  </svg>
)

const CogIcon = () => (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
)

const MenuIcon = () => (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
  </svg>
)

const CloseIcon = () => (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
)

const LogoutIcon = () => (
  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
  </svg>
)

type NavItem = {
  href: string
  label: string
  icon?: React.ReactNode
  roles?: Role[]
}

const mainNavItems: NavItem[] = [
  { href: '/schedule', label: 'Schedule', icon: <CalendarIcon /> },
  { href: '/parts', label: 'Parts', icon: <BoxIcon /> },
  { href: '/people', label: 'People', icon: <UsersIcon /> },
  { href: '/reports', label: 'Reports', icon: <ChartIcon /> },
]

const adminNavItems: NavItem[] = [
  { href: '/admin/shifts', label: 'Shifts', roles: [Role.ADMIN] },
  { href: '/admin/processes', label: 'Processes', roles: [Role.ADMIN] },
  { href: '/admin/machines', label: 'Machines', roles: [Role.ADMIN, Role.EDITOR] },
  { href: '/admin/audit', label: 'Audit Log', roles: [Role.ADMIN] },
  { href: '/admin/settings', label: 'Settings', roles: [Role.ADMIN] },
]

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const userRole = session?.user?.role || Role.USER

  const filteredAdminItems = adminNavItems.filter(
    (item) => !item.roles || item.roles.includes(userRole)
  )

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top header - visible on all screens */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--background)] pt-safe">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="btn-ghost p-2 md:hidden"
              aria-label="Open menu"
            >
              <MenuIcon />
            </button>
            <Link href="/schedule" className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight">CNC Scheduler</span>
            </Link>
          </div>

          {/* Desktop navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {mainNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'px-3 py-2 text-sm font-medium rounded-md transition-colors',
                  pathname === item.href || pathname.startsWith(item.href + '/')
                    ? 'bg-[var(--secondary)] text-[var(--foreground)]'
                    : 'text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)]'
                )}
              >
                {item.label}
              </Link>
            ))}
            {filteredAdminItems.length > 0 && (
              <div className="relative group">
                <button className="px-3 py-2 text-sm font-medium rounded-md text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] flex items-center gap-1">
                  <CogIcon />
                  <span>Admin</span>
                </button>
                <div className="absolute right-0 top-full mt-1 hidden group-hover:block w-48 rounded-md border border-[var(--border)] bg-[var(--background)] py-1 shadow-lg">
                  {filteredAdminItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'block px-4 py-2 text-sm',
                        pathname === item.href
                          ? 'bg-[var(--secondary)] text-[var(--foreground)]'
                          : 'text-[var(--muted)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)]'
                      )}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden sm:block text-sm text-[var(--muted)]">
              {session?.user?.name}
            </span>
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="btn-ghost p-2"
              title="Sign out"
            >
              <LogoutIcon />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 transform bg-[var(--background)] border-r border-[var(--border)] transition-transform duration-200 ease-in-out md:hidden',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-14 items-center justify-between px-4 border-b border-[var(--border)]">
          <span className="text-lg font-bold">Menu</span>
          <button
            onClick={() => setSidebarOpen(false)}
            className="btn-ghost p-2"
            aria-label="Close menu"
          >
            <CloseIcon />
          </button>
        </div>
        <nav className="p-4 space-y-1">
          {mainNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium',
                pathname === item.href || pathname.startsWith(item.href + '/')
                  ? 'bg-[var(--secondary)] text-[var(--foreground)]'
                  : 'text-[var(--muted)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)]'
              )}
            >
              {item.icon}
              {item.label}
            </Link>
          ))}

          {filteredAdminItems.length > 0 && (
            <>
              <div className="pt-4 pb-2">
                <span className="px-3 text-xs font-semibold uppercase text-[var(--muted)]">
                  Admin
                </span>
              </div>
              {filteredAdminItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium',
                    pathname === item.href
                      ? 'bg-[var(--secondary)] text-[var(--foreground)]'
                      : 'text-[var(--muted)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)]'
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </>
          )}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-[var(--border)]">
          <div className="text-sm text-[var(--muted)] mb-2">{session?.user?.name}</div>
          <div className="text-xs text-[var(--muted)]">{session?.user?.email}</div>
          <div className="mt-2">
            <span className="badge badge-default">{session?.user?.role}</span>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 pb-20 md:pb-4">
        {children}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="bottom-nav md:hidden">
        {mainNavItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'bottom-nav-item',
              (pathname === item.href || pathname.startsWith(item.href + '/')) &&
                'bottom-nav-item-active'
            )}
          >
            {item.icon}
            <span className="mt-1">{item.label}</span>
          </Link>
        ))}
        {filteredAdminItems.length > 0 && (
          <Link
            href="/admin/shifts"
            className={cn(
              'bottom-nav-item',
              pathname.startsWith('/admin') && 'bottom-nav-item-active'
            )}
          >
            <CogIcon />
            <span className="mt-1">Admin</span>
          </Link>
        )}
      </nav>
    </div>
  )
}
