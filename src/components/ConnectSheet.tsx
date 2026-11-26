import { useEffect } from 'react'
import Sheet from '@/components/Sheet'
import { useDisconnect } from 'wagmi'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { Fingerprint, Loader2, LogOut, Wallet } from 'lucide-react'
import { useEmbeddedWallet } from '@/wallet/EmbeddedWallet'

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

function EmbeddedPanel({ onDone }: { onDone: () => void }) {
  const e = useEmbeddedWallet()
  const { disconnect } = useDisconnect()
  const openWith = (action: () => Promise<void>) => {
    disconnect()
    void action()
  }

  useEffect(() => {
    if (e.account) onDone()
  }, [e.account, onDone])

  const blocked = !e.passkeysConfigured
    ? 'Ví passkey cần VITE_CLIENT_KEY (Circle Console, Keys, Client Keys) trong .env.'
    : e.googleConfigured === false
      ? 'Đăng nhập Google cần GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET và SESSION_SECRET trên máy chủ.'
      : undefined

  return (
    <div className="inner p-4">
      <div className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <GoogleMark /> Đăng nhập Google, xác nhận bằng passkey
      </div>
      <p className="mb-3 text-xs" style={{ color: 'var(--muted)' }}>
        Google xác thực phiên của bạn. Passkey cấp quyền ký giao dịch cho ví nhúng. Không cần cài ví.
      </p>

      {blocked ? (
        <p className="rounded-[14px] border-l-2 border-warn bg-[rgba(232,181,76,0.1)] p-3 text-xs leading-relaxed text-warn">{blocked}</p>
      ) : !e.session ? (
        <button className="btn-primary flex w-full items-center justify-center gap-2" onClick={e.signInWithGoogle}>
          <GoogleMark /> Tiếp tục với Google
        </button>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--ink-2)' }}>
            <span className="truncate">Đã đăng nhập: {e.session.email ?? e.session.name}</span>
            <button className="inline-flex items-center gap-1 font-semibold" onClick={e.signOut}>
              <LogOut className="size-3" /> Thoát
            </button>
          </div>
          {e.linkedAddress ? (
            <button className="btn-primary flex w-full items-center justify-center gap-2" disabled={e.busy} onClick={() => openWith(e.openWallet)}>
              {e.busy ? <Loader2 className="size-4 animate-spin" /> : <Fingerprint className="size-4" />} Mở ví bằng passkey
            </button>
          ) : (
            <button className="btn-primary flex w-full items-center justify-center gap-2" disabled={e.busy} onClick={() => openWith(e.createWallet)}>
              {e.busy ? <Loader2 className="size-4 animate-spin" /> : <Fingerprint className="size-4" />} Tạo ví bằng passkey
            </button>
          )}
          <p className="text-xs" style={{ color: 'var(--subtle)' }}>
            Khôi phục khi mất passkey hoặc đổi thiết bị chưa được bật. Chỉ dùng ví nhúng với số tiền thử nghiệm trên Testnet.
          </p>
        </div>
      )}
      {e.error && <p className="mt-3 text-xs" style={{ color: 'var(--danger)' }}>{e.error}</p>}
    </div>
  )
}

export default function ConnectSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Kết nối">
      <div className="space-y-4">
        <ConnectButton.Custom>
          {({ openConnectModal }) => (
            <button
              className="btn-ghost flex w-full !justify-between !py-3"
              onClick={() => {
                onClose()
                openConnectModal()
              }}
            >
              <span className="flex items-center gap-2.5"><Wallet className="size-5" /> Ví EVM</span>
              <span className="text-xs font-medium text-subtle">MetaMask, Coinbase, Rainbow</span>
            </button>
          )}
        </ConnectButton.Custom>

        <div className="flex items-center gap-3 text-xs text-subtle">
          <div className="h-px flex-1 bg-line" />
          hoặc
          <div className="h-px flex-1 bg-line" />
        </div>

        <EmbeddedPanel onDone={onClose} />
      </div>
    </Sheet>
  )
}
