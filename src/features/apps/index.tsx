import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useState,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { ClerkProvider, useAuth } from '@clerk/react'
import {
  ArrowDownAZ,
  ArrowUpAZ,
  KeyRound,
  LoaderCircle,
  SlidersHorizontal,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { apps } from './data/apps'
import {
  connectTelegram,
  connectWhatsApp,
  disconnectIntegration,
  getIntegrations,
  getOAuthAuthorizationUrl,
  isIntegrationApiConfigured,
  type IntegrationProvider,
} from './integrations-api'

const route = getRouteApi('/_authenticated/apps/')
const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
const META_APP_ID = import.meta.env.VITE_META_APP_ID
const META_CONFIG_ID = import.meta.env.VITE_META_CONFIG_ID
const META_GRAPH_API_VERSION = import.meta.env.VITE_META_GRAPH_API_VERSION

type AppType = 'all' | 'connected' | 'notConnected'
type MetaLoginResponse = { authResponse?: { code?: string } }
type MetaSignupData = { wabaId: string; phoneNumberId: string }

const appText = new Map<AppType, string>([
  ['all', 'All Apps'],
  ['connected', 'Connected'],
  ['notConnected', 'Not Connected'],
])

declare global {
  interface Window {
    FB?: {
      init: (options: {
        appId: string
        version: string
        xfbml: boolean
      }) => void
      login: (
        callback: (response: MetaLoginResponse) => void,
        options: {
          config_id: string
          response_type: 'code'
          override_default_response_type: boolean
          extras: { setup: Record<string, never> }
        }
      ) => void
    }
    fbAsyncInit?: () => void
  }
}

function readMetaMessage(value: unknown): Record<string, unknown> | null {
  let message = value
  if (typeof message === 'string') {
    try {
      message = JSON.parse(message)
    } catch {
      return null
    }
  }

  return typeof message === 'object' && message !== null
    ? (message as Record<string, unknown>)
    : null
}

function getMetaSignupData(value: unknown): MetaSignupData | null {
  const message = readMetaMessage(value)
  if (!message || message.type !== 'WA_EMBEDDED_SIGNUP') return null

  if (message.event === 'CANCEL' || message.event === 'ERROR') {
    throw new Error('WhatsApp signup was cancelled or could not be completed.')
  }
  if (message.event !== 'FINISH') return null

  const data = readMetaMessage(message.data)
  const wabaId = data?.waba_id ?? data?.wabaId
  const phoneNumberId = data?.phone_number_id ?? data?.phoneNumberId
  if (
    (typeof wabaId !== 'string' && typeof wabaId !== 'number') ||
    (typeof phoneNumberId !== 'string' && typeof phoneNumberId !== 'number')
  ) {
    throw new Error(
      'Meta did not return the WhatsApp business account details.'
    )
  }

  return { wabaId: String(wabaId), phoneNumberId: String(phoneNumberId) }
}

function beginMetaSignup(): Promise<{
  code: string
  wabaId: string
  phoneNumberId: string
}> {
  const sdk = window.FB
  if (!sdk || !META_CONFIG_ID) {
    return Promise.reject(
      new Error('WhatsApp Embedded Signup is not configured for this app.')
    )
  }

  return new Promise((resolve, reject) => {
    let code: string | undefined
    let signupData: MetaSignupData | null = null
    let completed = false

    const cleanup = () => {
      window.removeEventListener('message', onMessage)
      window.clearTimeout(timeout)
    }
    const fail = (error: Error) => {
      if (completed) return
      completed = true
      cleanup()
      reject(error)
    }
    const finishIfReady = () => {
      if (completed || !code || !signupData) return
      completed = true
      cleanup()
      resolve({ code, ...signupData })
    }
    const onMessage = (event: MessageEvent<unknown>) => {
      let hostname: string
      try {
        hostname = new URL(event.origin).hostname
      } catch {
        return
      }
      if (hostname !== 'facebook.com' && !hostname.endsWith('.facebook.com')) {
        return
      }

      try {
        signupData = getMetaSignupData(event.data)
        finishIfReady()
      } catch (error) {
        fail(
          error instanceof Error
            ? error
            : new Error('WhatsApp signup could not be completed.')
        )
      }
    }
    const timeout = window.setTimeout(
      () => fail(new Error('WhatsApp signup timed out. Please try again.')),
      120_000
    )

    window.addEventListener('message', onMessage)
    sdk.login(
      (response) => {
        code = response.authResponse?.code
        if (!code) {
          fail(new Error('Meta did not return an authorization code.'))
          return
        }
        finishIfReady()
      },
      {
        config_id: META_CONFIG_ID,
        response_type: 'code',
        override_default_response_type: true,
        extras: { setup: {} },
      }
    )
  })
}

export function Apps() {
  if (!PUBLISHABLE_KEY) {
    return (
      <Main fixed className='flex items-center justify-center'>
        <Alert className='max-w-xl'>
          <KeyRound className='size-4' />
          <AlertTitle>Clerk is required for integrations</AlertTitle>
          <AlertDescription>
            Add <code>VITE_CLERK_PUBLISHABLE_KEY</code> to the frontend
            environment and rebuild the site before connecting accounts.
          </AlertDescription>
        </Alert>
      </Main>
    )
  }

  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      signInUrl='/clerk/sign-in'
      signUpUrl='/clerk/sign-up'
      signInFallbackRedirectUrl='/apps'
      signUpFallbackRedirectUrl='/apps'
    >
      <AppsContent />
    </ClerkProvider>
  )
}

function AppsContent() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth()
  const queryClient = useQueryClient()
  const {
    filter = '',
    type = 'all',
    sort: initSort = 'asc',
  } = route.useSearch()
  const navigate = route.useNavigate()

  const [sort, setSort] = useState(initSort)
  const [appType, setAppType] = useState(type)
  const [searchTerm, setSearchTerm] = useState(filter)
  const [busyProvider, setBusyProvider] = useState<IntegrationProvider | null>(
    null
  )
  const [telegramDialogOpen, setTelegramDialogOpen] = useState(false)
  const [telegramToken, setTelegramToken] = useState('')
  const [metaSdkReady, setMetaSdkReady] = useState(false)
  const [metaSdkFailed, setMetaSdkFailed] = useState(false)

  const integrationQueryKey = ['integrations', userId] as const
  const integrationsQuery = useQuery({
    queryKey: integrationQueryKey,
    queryFn: async () => {
      const token = await getToken()
      if (!token)
        throw new Error('Your Clerk session has expired. Sign in again.')
      return getIntegrations(token)
    },
    enabled: isLoaded && Boolean(isSignedIn) && isIntegrationApiConfigured,
  })
  const integrations = integrationsQuery.data ?? []
  const isLoadingIntegrations = integrationsQuery.isFetching
  const refreshIntegrations = useCallback(async () => {
    const result = await integrationsQuery.refetch()
    if (result.error) throw result.error
  }, [integrationsQuery.refetch])

  useEffect(() => {
    const url = new URL(window.location.href)
    const provider = url.searchParams.get('integration')
    const status = url.searchParams.get('status')
    if (!provider || !status) return

    if (status === 'connected') {
      toast.success(`${provider} connected successfully.`)
      void refreshIntegrations()
    } else {
      toast.error(
        url.searchParams.get('reason') === 'authorization_denied'
          ? `${provider} authorization was cancelled.`
          : `Could not connect ${provider}. Check the API and provider configuration.`
      )
    }

    url.searchParams.delete('integration')
    url.searchParams.delete('status')
    url.searchParams.delete('reason')
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`
    )
  }, [refreshIntegrations])

  useEffect(() => {
    if (!META_APP_ID || !META_GRAPH_API_VERSION) return
    let initialized = false
    const initializeSdk = () => {
      if (initialized) return
      initialized = true
      if (!window.FB) {
        setMetaSdkFailed(true)
        return
      }
      window.FB.init({
        appId: META_APP_ID,
        version: META_GRAPH_API_VERSION,
        xfbml: false,
      })
      setMetaSdkReady(true)
    }

    if (window.FB) {
      initializeSdk()
      return
    }

    window.fbAsyncInit = initializeSdk
    const script = document.createElement('script')
    script.src = 'https://connect.facebook.net/en_US/sdk.js'
    script.crossOrigin = 'anonymous'
    script.async = true
    script.defer = true
    script.onload = initializeSdk
    script.onerror = () => setMetaSdkFailed(true)
    document.body.appendChild(script)

    return () => {
      if (window.fbAsyncInit === initializeSdk) {
        delete window.fbAsyncInit
      }
      script.onload = null
      script.onerror = null
    }
  }, [])

  const connectedProviders = new Map(
    integrations.map((integration) => [integration.provider, integration])
  )
  const filteredApps = [...apps]
    .sort((a, b) =>
      sort === 'asc'
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name)
    )
    .filter((app) => {
      const isConnected = connectedProviders.has(app.provider)
      return appType === 'connected'
        ? isConnected
        : appType === 'notConnected'
          ? !isConnected
          : true
    })
    .filter((app) => app.name.toLowerCase().includes(searchTerm.toLowerCase()))

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(event.target.value)
    navigate({
      search: (previous) => ({
        ...previous,
        filter: event.target.value || undefined,
      }),
    })
  }

  const handleTypeChange = (value: AppType) => {
    setAppType(value)
    navigate({
      search: (previous) => ({
        ...previous,
        type: value === 'all' ? undefined : value,
      }),
    })
  }

  const handleSortChange = (value: 'asc' | 'desc') => {
    setSort(value)
    navigate({ search: (previous) => ({ ...previous, sort: value }) })
  }

  const getSessionToken = async () => {
    const token = await getToken()
    if (!token) throw new Error('Sign in with Clerk to connect accounts.')
    return token
  }

  const handleConnect = async (provider: IntegrationProvider) => {
    if (!isSignedIn) {
      toast.error('Sign in with Clerk before connecting an account.')
      return
    }
    if (!isIntegrationApiConfigured) {
      toast.error('Set VITE_INTEGRATIONS_API_URL and rebuild the frontend.')
      return
    }
    if (provider === 'telegram') {
      setTelegramDialogOpen(true)
      return
    }
    if (provider === 'whatsapp') {
      if (!META_CONFIG_ID || !META_APP_ID || !META_GRAPH_API_VERSION) {
        toast.error('WhatsApp Embedded Signup is not configured.')
        return
      }
      if (!metaSdkReady) {
        toast.error(
          metaSdkFailed
            ? 'The Meta login SDK could not be loaded.'
            : 'The Meta login SDK is still loading.'
        )
        return
      }

      setBusyProvider(provider)
      try {
        const [token, signup] = await Promise.all([
          getSessionToken(),
          beginMetaSignup(),
        ])
        await connectWhatsApp(token, signup)
        await refreshIntegrations()
        toast.success('WhatsApp Business connected successfully.')
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Could not connect WhatsApp Business.'
        )
      } finally {
        setBusyProvider(null)
      }
      return
    }

    setBusyProvider(provider)
    try {
      const token = await getSessionToken()
      const authorizationUrl = await getOAuthAuthorizationUrl(token, provider)
      window.location.assign(authorizationUrl)
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not connect ${provider}.`
      )
      setBusyProvider(null)
    }
  }

  const handleTelegramConnect = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!telegramToken.trim()) {
      toast.error('Enter the bot token from BotFather.')
      return
    }

    setBusyProvider('telegram')
    try {
      await connectTelegram(await getSessionToken(), telegramToken.trim())
      setTelegramToken('')
      setTelegramDialogOpen(false)
      await refreshIntegrations()
      toast.success('Telegram bot connected successfully.')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not connect Telegram.'
      )
    } finally {
      setBusyProvider(null)
    }
  }

  const handleDisconnect = async (provider: IntegrationProvider) => {
    setBusyProvider(provider)
    try {
      await disconnectIntegration(await getSessionToken(), provider)
      queryClient.setQueryData<Awaited<ReturnType<typeof getIntegrations>>>(
        integrationQueryKey,
        (current) =>
          current?.filter((integration) => integration.provider !== provider)
      )
      toast.success('Integration disconnected.')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not disconnect account.'
      )
    } finally {
      setBusyProvider(null)
    }
  }

  return (
    <>
      <Header>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main fixed>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            App Integrations
          </h1>
          <p className='text-muted-foreground'>
            Connect services securely to your account.
          </p>
        </div>

        {import.meta.env.PROD && !isIntegrationApiConfigured && (
          <Alert className='mt-4'>
            <AlertTitle>Integration API URL is missing</AlertTitle>
            <AlertDescription>
              Set <code>VITE_INTEGRATIONS_API_URL</code> in the Render static
              site environment and redeploy.
            </AlertDescription>
          </Alert>
        )}

        {integrationsQuery.isError && (
          <Alert className='mt-4' variant='destructive'>
            <AlertTitle>Could not load integrations</AlertTitle>
            <AlertDescription>
              {integrationsQuery.error instanceof Error
                ? integrationsQuery.error.message
                : 'The integration API request failed.'}
            </AlertDescription>
          </Alert>
        )}

        {isLoaded && !isSignedIn && (
          <Alert className='mt-4'>
            <KeyRound className='size-4' />
            <AlertTitle>Sign in to connect your accounts</AlertTitle>
            <AlertDescription>
              <a
                className='font-medium underline'
                href='/clerk/sign-in?redirect_url=%2Fapps'
              >
                Continue with Clerk
              </a>
            </AlertDescription>
          </Alert>
        )}

        <div className='my-4 flex items-end justify-between sm:my-0 sm:items-center'>
          <div className='flex flex-col gap-4 sm:my-4 sm:flex-row'>
            <Input
              placeholder='Filter apps...'
              className='h-9 w-40 lg:w-62.5'
              value={searchTerm}
              onChange={handleSearch}
            />
            <Select value={appType} onValueChange={handleTypeChange}>
              <SelectTrigger className='w-36'>
                <SelectValue>{appText.get(appType)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>All Apps</SelectItem>
                <SelectItem value='connected'>Connected</SelectItem>
                <SelectItem value='notConnected'>Not Connected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Select value={sort} onValueChange={handleSortChange}>
            <SelectTrigger className='w-16'>
              <SelectValue>
                <SlidersHorizontal size={18} />
              </SelectValue>
            </SelectTrigger>
            <SelectContent align='end'>
              <SelectItem value='asc'>
                <div className='flex items-center gap-4'>
                  <ArrowUpAZ size={16} />
                  <span>Ascending</span>
                </div>
              </SelectItem>
              <SelectItem value='desc'>
                <div className='flex items-center gap-4'>
                  <ArrowDownAZ size={16} />
                  <span>Descending</span>
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Separator className='shadow-sm' />

        {isLoadingIntegrations && (
          <div className='flex items-center gap-2 py-4 text-sm text-muted-foreground'>
            <LoaderCircle className='size-4 animate-spin' />
            Loading your connections...
          </div>
        )}

        <ul className='faded-bottom no-scrollbar grid gap-4 overflow-auto pt-4 pb-16 md:grid-cols-2 lg:grid-cols-3'>
          {filteredApps.map((app) => {
            const connection = connectedProviders.get(app.provider)
            const isBusy = busyProvider === app.provider

            return (
              <li
                key={app.provider}
                className='rounded-lg border p-4 hover:shadow-md'
              >
                <div className='mb-8 flex items-center justify-between'>
                  <div className='flex size-10 items-center justify-center rounded-lg bg-muted p-2'>
                    {app.logo}
                  </div>
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={
                      !isLoaded ||
                      isBusy ||
                      isLoadingIntegrations ||
                      (import.meta.env.PROD && !isIntegrationApiConfigured)
                    }
                    onClick={() =>
                      connection
                        ? void handleDisconnect(app.provider)
                        : void handleConnect(app.provider)
                    }
                  >
                    {isBusy ? (
                      <LoaderCircle className='size-4 animate-spin' />
                    ) : connection ? (
                      'Disconnect'
                    ) : (
                      'Connect'
                    )}
                  </Button>
                </div>
                <h2 className='mb-1 font-semibold'>{app.name}</h2>
                <p className='line-clamp-2 text-sm text-muted-foreground'>
                  {connection
                    ? `Connected as ${connection.displayName}`
                    : app.desc}
                </p>
              </li>
            )
          })}
        </ul>
      </Main>

      <Dialog
        open={telegramDialogOpen}
        onOpenChange={(open) => {
          setTelegramDialogOpen(open)
          if (!open) setTelegramToken('')
        }}
      >
        <DialogContent>
          <form onSubmit={handleTelegramConnect}>
            <DialogHeader>
              <DialogTitle>Connect a Telegram bot</DialogTitle>
              <DialogDescription>
                Enter the bot token created with BotFather. It is sent directly
                to the API and encrypted before storage.
              </DialogDescription>
            </DialogHeader>
            <Input
              className='my-4'
              type='password'
              autoComplete='off'
              placeholder='Bot token'
              value={telegramToken}
              onChange={(event) => setTelegramToken(event.target.value)}
              required
            />
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setTelegramDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type='submit' disabled={busyProvider === 'telegram'}>
                {busyProvider === 'telegram' && (
                  <LoaderCircle className='size-4 animate-spin' />
                )}
                Verify and connect
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
