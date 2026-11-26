import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { WagmiProvider } from 'wagmi'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RainbowKitProvider, darkTheme } from '@rainbow-me/rainbowkit'
import { MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import '@fontsource-variable/inter'
import '@fontsource-variable/inter-tight'
import '@fontsource-variable/jetbrains-mono'
import '@rainbow-me/rainbowkit/styles.css'
import './index.css'
import App from './App'
import { wagmiConfig } from '@/config/wagmi'
import { arcChain } from '@/config/network'
import { EmbeddedWalletProvider } from '@/wallet/EmbeddedWallet'
import { ActiveWalletProvider } from '@/wallet/ActiveWallet'
import { installShareSync } from '@/lib/share'

installShareSync()

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5_000, retry: 1, refetchOnWindowFocus: false } },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          initialChain={arcChain}
          modalSize="compact"
          theme={darkTheme({ accentColor: '#9b5de5', accentColorForeground: '#0f0c12', borderRadius: 'small', fontStack: 'system', overlayBlur: 'small' })}
        >
          <EmbeddedWalletProvider>
            <ActiveWalletProvider>
              <MotionConfig reducedMotion="user">
                <BrowserRouter>
                  <App />
                </BrowserRouter>
              </MotionConfig>
              <Toaster position="top-center" theme="dark" toastOptions={{ style: { background: '#1d1829', border: '1px solid #2a2438', color: '#f4f2f7' } }} />
            </ActiveWalletProvider>
          </EmbeddedWalletProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </React.StrictMode>,
)
