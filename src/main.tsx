import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { AxiosError } from 'axios'
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { handleServerError } from '@/lib/handle-server-error'
import { DirectionProvider } from './context/direction-provider'
import { LanguageProvider } from './lib/i18n'
import { FontProvider } from './context/font-provider'
import { ThemeProvider } from './context/theme-provider'
import { MaintenanceError } from '@/features/errors/maintenance-error'
import { ClerkProvider } from '@clerk/react'
// Generated Routes
import { routeTree } from './routeTree.gen'
// Styles
import './styles/index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        // eslint-disable-next-line no-console
        if (import.meta.env.DEV) console.log({ failureCount, error })

        if (failureCount >= 0 && import.meta.env.DEV) return false
        if (failureCount > 3 && import.meta.env.PROD) return false

        return !(
          error instanceof AxiosError &&
          [401, 403].includes(error.response?.status ?? 0)
        )
      },
      refetchOnWindowFocus: import.meta.env.PROD,
      staleTime: 10 * 1000, // 10s
    },
    mutations: {
      onError: (error) => {
        handleServerError(error)

        if (error instanceof AxiosError) {
          if (error.response?.status === 304) {
            toast.error('Content not modified!')
          }
          if ([500, 502, 503, 504].includes(error.response?.status ?? 0)) {
            toast.error('الخدمة غير متاحة مؤقتًا!')
            if (import.meta.env.PROD) {
              router.navigate({ to: '/503' })
            }
          }
        }
      },
    },
  },
  queryCache: new QueryCache({
    onError: (error) => {
      if (error instanceof AxiosError) {
        if (error.response?.status === 401) {
          toast.error('Session expired!')
          useAuthStore.getState().auth.reset()
          const redirect = `${router.history.location.href}`
          router.navigate({ to: '/sign-in', search: { redirect } })
        }
        if ([500, 502, 503, 504].includes(error.response?.status ?? 0)) {
          toast.error('الخدمة غير متاحة مؤقتًا!')
          if (import.meta.env.PROD) {
            router.navigate({ to: '/503' })
          }
        }
        if (error.response?.status === 403) {
          // router.navigate("/forbidden", { replace: true });
        }
      }
    },
  }),
})

// Create a new router instance
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
})

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Render the app
const rootElement = document.getElementById('root')!
if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  const maintenanceMode = import.meta.env.VITE_MAINTENANCE_MODE === 'true'
  const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

  root.render(
    <StrictMode>
      {maintenanceMode ? (
        <MaintenanceError />
      ) : (
        <QueryClientProvider client={queryClient}>
          <ClerkProvider
            publishableKey={clerkPublishableKey ?? ''}
            signInUrl='/clerk/sign-in'
            signUpUrl='/clerk/sign-up'
            signInFallbackRedirectUrl='/'
            signUpFallbackRedirectUrl='/'
          >
            <ThemeProvider>
              <FontProvider>
                <DirectionProvider>
                  <LanguageProvider>
                    <RouterProvider router={router} />
                  </LanguageProvider>
                </DirectionProvider>
              </FontProvider>
            </ThemeProvider>
          </ClerkProvider>
        </QueryClientProvider>
      )}
    </StrictMode>
  )
}
