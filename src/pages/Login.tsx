import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'

export default function Login() {
  const toast = useToastStore()
  const { account, status, init, listAccounts, bootstrapAdmin, signIn } = useAuthStore()
  const [accounts, setAccounts] = useState<{ id: string; label: string }[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [pin, setPin] = useState('')

  const [firstName, setFirstName] = useState('管理员')
  const [firstPin, setFirstPin] = useState('')
  const [firstPin2, setFirstPin2] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (status === 'idle') void init()
  }, [status, init])

  useEffect(() => {
    async function load() {
      const list = await listAccounts()
      setAccounts(list.map((a) => ({ id: a.id, label: `${a.display_name} · ${a.role}` })))
      if (list.length > 0) setSelectedId((prev) => prev || list[0].id)
    }
    void load()
  }, [listAccounts])

  if (account) return <Navigate to="/" replace />

  const needsBootstrap = accounts.length === 0

  async function doBootstrap() {
    if (!firstPin || firstPin.length < 4) {
      toast.push({ level: 'warning', title: 'PIN 至少4位' })
      return
    }
    if (firstPin !== firstPin2) {
      toast.push({ level: 'warning', title: '两次 PIN 不一致' })
      return
    }
    setBusy(true)
    try {
      await bootstrapAdmin({ display_name: firstName.trim() || '管理员', pin: firstPin })
    } finally {
      setBusy(false)
    }
  }

  async function doSignIn() {
    if (!selectedId) {
      toast.push({ level: 'warning', title: '请选择账号' })
      return
    }
    if (!pin) {
      toast.push({ level: 'warning', title: '请输入 PIN' })
      return
    }
    setBusy(true)
    try {
      const ok = await signIn({ account_id: selectedId, pin })
      if (!ok) {
        toast.push({ level: 'error', title: 'PIN 错误' })
        return
      }
      setPin('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 p-4">
      <div className="mx-auto flex max-w-md flex-col gap-4 pt-10">
        <div className="text-center">
          <div className="text-2xl font-semibold text-zinc-900">高龄糖尿病居家监测</div>
          <div className="mt-2 text-base text-zinc-600">本地存储模式（可加密导入/导出共享）</div>
        </div>

        {needsBootstrap ? (
          <Card>
            <div className="text-lg font-semibold text-zinc-900">首次初始化</div>
            <div className="mt-2 text-sm text-zinc-600">创建一个管理员账号（用于管理患者、共享与权限）</div>

            <div className="mt-3">
              <label className="text-sm font-medium text-zinc-700" htmlFor="bootstrap_name">
                管理员名称
              </label>
              <Input id="bootstrap_name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div className="mt-3">
              <label className="text-sm font-medium text-zinc-700" htmlFor="bootstrap_pin">
                PIN（至少4位）
              </label>
              <Input
                id="bootstrap_pin"
                inputMode="numeric"
                autoComplete="new-password"
                type="password"
                value={firstPin}
                onChange={(e) => setFirstPin(e.target.value)}
              />
            </div>
            <div className="mt-3">
              <label className="text-sm font-medium text-zinc-700" htmlFor="bootstrap_pin2">
                再次输入 PIN
              </label>
              <Input
                id="bootstrap_pin2"
                inputMode="numeric"
                autoComplete="new-password"
                type="password"
                value={firstPin2}
                onChange={(e) => setFirstPin2(e.target.value)}
              />
            </div>
            <div className="mt-4">
              <Button className="w-full" onClick={() => void doBootstrap()} disabled={busy}>
                创建并进入
              </Button>
            </div>
          </Card>
        ) : (
          <Card>
            <div className="text-lg font-semibold text-zinc-900">登录</div>
            <div className="mt-3">
              <label className="text-sm font-medium text-zinc-700" htmlFor="login_account">
                账号
              </label>
              <Select id="login_account" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="mt-3">
              <label className="text-sm font-medium text-zinc-700" htmlFor="login_pin">
                PIN
              </label>
              <Input
                id="login_pin"
                inputMode="numeric"
                autoComplete="current-password"
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
            </div>

            <div className="mt-4">
              <Button className="w-full" onClick={() => void doSignIn()} disabled={busy}>
                登录
              </Button>
            </div>
            <div className="mt-3 text-sm text-zinc-600">提示：管理员可在“管理”页创建更多账号与患者绑定。</div>
          </Card>
        )}
      </div>
    </div>
  )
}
