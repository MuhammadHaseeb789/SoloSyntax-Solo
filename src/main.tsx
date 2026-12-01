import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import { AuthProvider } from '@/lib/auth'
import { AppRoutes } from '@/routes/AppRoutes'
import { TooltipProvider } from '@/components/ui/misc'
import { ApiError } from '@/middleware/apiClient'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // retries for GET are handled by the API interceptor; don't double-retry
      retry: false,
    },
    mutations: {
      onError: (e) => {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return // handled by interceptors
      },
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <TooltipProvider>
            <AppRoutes />
            <Toaster richColors position="top-right" closeButton />
          </TooltipProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
