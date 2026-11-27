import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { WagmiProvider } from 'wagmi'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RainbowKitProvider, darkTheme } from '@rainbow-me/rainbowkit'
import { Toaster } from 'sonner'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/geist-mono'
import '@rainbow-me/rainbowkit/styles.css'
import './index.css'
import App from './App'
import { wagmiConfig } from '@/config/wagmi'
import { arcChain } from '@/config/network'
import { ConnectProvider } from '@/components/ConnectModal'
import { OrderDraftProvider } from '@/order/draft'
import { EmbeddedWalletProvider } from '@/wallet/EmbeddedWallet'
import { ActiveWalletProvider } from '@/wallet/ActiveWallet'
import { installShareSync } from '@/lib/share'

installShareSync()

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5_000, retry: 1, refetchOnWindowFocus: false } },
})

const rainbowTheme = darkTheme({
  accentColor: '#29d3ee',
  accentColorForeground: '#031a22',
  borderRadius: 'medium',
  fontStack: 'system',
  overlayBlur: 'small',
})
rainbowTheme.colors.modalBackground = '#0a1b25'
rainbowTheme.colors.modalBorder = '#264a5e'
rainbowTheme.fonts.body = "'Instrument Sans Variable', ui-sans-serif, system-ui, sans-serif"

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider initialChain={arcChain} modalSize="compact" theme={rainbowTheme}>
          <EmbeddedWalletProvider>
            <ActiveWalletProvider>
              <OrderDraftProvider>
                <BrowserRouter>
                  <ConnectProvider>
                    <App />
                  </ConnectProvider>
                </BrowserRouter>
              </OrderDraftProvider>
              <Toaster
                position="bottom-right"
                theme="dark"
                className="oc-toast-host"
                toastOptions={{ style: { background: '#153245', border: '1px solid #264a5e', color: '#f2eee3' } }}
              />
            </ActiveWalletProvider>
          </EmbeddedWalletProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </React.StrictMode>,
)
