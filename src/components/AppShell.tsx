import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import ToastViewport from '@/components/ToastViewport'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import { Home, LineChart, FileText, Shield } from 'lucide-react'
import { track } from '@/utils/telemetry'

function NavItem({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Home }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        [
          'flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition',
          isActive ? 'bg-blue-50 text-blue-700' : 'text-zinc-700 hover:bg-zinc-100',
        ].join(' ')
      }
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </NavLink>
  )
}

export default function AppShell() {
  const online = useOnlineStatus()
  const { account, role, signOut } = useAuthStore()
  const { patients, patientId, refresh, setPatientId } = usePatientStore()
  const loc = useLocation()

  useEffect(() => {
    void refresh()
  }, [role, account, refresh])

  useEffect(() => {
    track('page_view', { path: loc.pathname, role: role || 'unknown' })
  }, [loc.pathname, role])

  const showAdmin = role === 'admin'

  return (
    <div className="min-h-screen bg-zinc-50">
      <ToastViewport />

      <div className="mx-auto max-w-6xl px-4 py-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-xl font-semibold text-zinc-900">高龄糖尿病居家监测</div>
            <div className="mt-1 text-sm text-zinc-600">
              {account?.display_name || account?.id.slice(0, 8)} · {role || 'unknown'} ·{' '}
              {online ? '在线' : '离线（将暂存录入）'}
            </div>
          </div>

          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            {patients.length > 0 ? (
              <div className="min-w-[240px]">
                <Select
                  aria-label="当前患者"
                  value={patientId ?? ''}
                  onChange={(e) => {
                    setPatientId(e.target.value)
                    track('patient_select')
                  }}
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </div>
            ) : role && role !== 'patient' ? (
              <div className="text-sm text-zinc-600">未绑定患者，请在管理页绑定</div>
            ) : null}
            <Button
              variant="ghost"
              onClick={() => {
                track('sign_out')
                void signOut()
              }}
            >
              退出
            </Button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[220px_1fr]">
          <div className="hidden md:block">
            <div className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm">
              <div className="space-y-1">
                <NavItem to="/" label="首页" icon={Home} />
                <NavItem to="/history" label="历史" icon={LineChart} />
                <NavItem to="/reports" label="报告" icon={FileText} />
                {showAdmin ? <NavItem to="/admin" label="管理" icon={Shield} /> : null}
              </div>
            </div>
          </div>

          <div>
            <Outlet />
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white md:hidden">
          <div className="mx-auto grid max-w-6xl grid-cols-4 px-2 py-2">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                ['flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-sm', isActive ? 'text-blue-700' : 'text-zinc-700'].join(' ')
              }
            >
              <Home className="h-5 w-5" />
              首页
            </NavLink>
            <NavLink
              to="/history"
              className={({ isActive }) =>
                ['flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-sm', isActive ? 'text-blue-700' : 'text-zinc-700'].join(' ')
              }
            >
              <LineChart className="h-5 w-5" />
              历史
            </NavLink>
            <NavLink
              to="/reports"
              className={({ isActive }) =>
                ['flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-sm', isActive ? 'text-blue-700' : 'text-zinc-700'].join(' ')
              }
            >
              <FileText className="h-5 w-5" />
              报告
            </NavLink>
            {showAdmin ? (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  ['flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-sm', isActive ? 'text-blue-700' : 'text-zinc-700'].join(
                    ' ',
                  )
                }
              >
                <Shield className="h-5 w-5" />
                管理
              </NavLink>
            ) : (
              <div className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-sm text-zinc-300" aria-disabled="true">
                <Shield className="h-5 w-5" />
                管理
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
