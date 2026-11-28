import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { Logo } from '@/assets/logo'
import dashboardDark from '@/features/auth/sign-in/assets/dashboard-dark.png'
import dashboardLight from '@/features/auth/sign-in/assets/dashboard-light.png'

/* eslint-disable react-refresh/only-export-components */
export const Route = createFileRoute('/clerk/(auth)')({
  component: ClerkAuthLayout,
})

function ClerkAuthLayout() {
  return (
    <main className='min-h-svh bg-background lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]'>
      <section className='flex min-h-svh flex-col px-6 py-7 sm:px-10 lg:px-12 xl:px-16'>
        <Link to='/' className='flex w-fit items-center gap-3'>
          <span className='flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm'>
            <Logo className='size-5' />
          </span>
          <span className='leading-tight'>
            <span className='block font-semibold tracking-tight'>
              Shadcn Admin
            </span>
            <span className='text-xs text-muted-foreground'>
              Management workspace
            </span>
          </span>
        </Link>

        <div className='mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-12'>
          <div className='mb-8 space-y-3'>
            <span className='inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground'>
              <span className='size-1.5 rounded-full bg-emerald-500' />
              Secure workspace access
            </span>
            <h1 className='text-3xl font-semibold tracking-tight sm:text-4xl'>
              Welcome back
            </h1>
            <p className='text-sm leading-6 text-muted-foreground'>
              Sign in to continue to your dashboard.
            </p>
          </div>
          <Outlet />
        </div>

        <p className='text-center text-xs text-muted-foreground'>
          Secure access for your workspace
        </p>
      </section>

      <aside className='relative hidden min-h-svh flex-col overflow-hidden border-s bg-muted/50 px-8 py-10 dark:bg-slate-950 lg:flex xl:px-12'>
        <div
          aria-hidden='true'
          className='pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--color-primary)_0%,transparent_48%)] opacity-[0.12]'
        />
        <div className='relative z-10 flex items-center justify-between'>
          <span className='text-xs font-semibold tracking-[0.2em] text-muted-foreground'>
            YOUR WORKSPACE
          </span>
          <span className='rounded-full border bg-background/70 px-3 py-1 text-xs text-muted-foreground backdrop-blur'>
            Dashboard · Tasks · Analytics
          </span>
        </div>

        <div className='relative z-10 mt-14 max-w-xl'>
          <p className='text-sm font-medium text-primary'>Designed for focus</p>
          <h2 className='mt-3 text-4xl font-semibold leading-tight tracking-tight xl:text-5xl'>
            A clearer view of your work.
          </h2>
          <p className='mt-4 max-w-md text-base leading-7 text-muted-foreground'>
            Keep your dashboards, tasks, and team activity together in one
            organized workspace.
          </p>
        </div>

        <div className='relative mt-auto pt-12'>
          <div
            aria-hidden='true'
            className='pointer-events-none absolute inset-x-8 bottom-4 h-32 rounded-full bg-primary/10 blur-3xl'
          />
          <div className='relative overflow-hidden rounded-2xl border bg-background p-2 shadow-2xl shadow-black/10'>
            <img
              src={dashboardLight}
              className='block aspect-[16/10] w-full rounded-xl object-cover object-top dark:hidden'
              width={1024}
              height={1151}
              alt='Shadcn Admin dashboard preview'
            />
            <img
              src={dashboardDark}
              className='hidden aspect-[16/10] w-full rounded-xl object-cover object-top dark:block'
              width={1024}
              height={1138}
              alt='Shadcn Admin dashboard preview in dark mode'
            />
          </div>
          <p className='mt-4 text-xs text-muted-foreground'>
            Everything you need, right where you need it.
          </p>
        </div>
      </aside>
    </main>
  )
}
