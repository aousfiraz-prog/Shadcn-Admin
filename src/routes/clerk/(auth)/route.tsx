import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { Logo } from '@/assets/logo'

/* eslint-disable react-refresh/only-export-components */
export const Route = createFileRoute('/clerk/(auth)')({
  component: ClerkAuthLayout,
})

function ClerkAuthLayout() {
  return (
    <main className='min-h-svh bg-[#e9f8f6] p-3 sm:p-6 lg:p-10 dark:bg-slate-950'>
      <div className='relative mx-auto grid min-h-[calc(100svh-1.5rem)] max-w-[1440px] overflow-hidden rounded-[28px] border border-teal-900/10 bg-white/80 shadow-[0_24px_80px_-28px_rgba(15,23,42,0.18)] backdrop-blur sm:min-h-[calc(100svh-3rem)] lg:min-h-[calc(100svh-5rem)] lg:grid-cols-2 dark:border-white/10 dark:bg-slate-950/80'>
        <header className='absolute inset-x-0 top-0 z-20 flex h-20 items-center px-6 sm:px-10 lg:px-12'>
          <Link to='/' className='flex w-fit items-center gap-3'>
            <span className='flex size-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm shadow-teal-900/15'>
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
        </header>

        <section className='flex min-h-[calc(100svh-1.5rem)] items-center justify-center px-5 pt-28 pb-10 sm:min-h-[calc(100svh-3rem)] sm:px-10 lg:min-h-[calc(100svh-5rem)] lg:px-12'>
          <div className='w-full max-w-[420px]'>
            <Outlet />
          </div>
        </section>

        <aside className='relative hidden min-h-[calc(100svh-5rem)] flex-col items-center justify-center overflow-hidden bg-[#f4fbfa] px-8 pt-24 pb-12 lg:flex dark:bg-slate-900'>
          <div
            aria-hidden='true'
            className='pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(45,180,177,0.18),transparent_58%)]'
          />
          <div
            aria-hidden='true'
            className='pointer-events-none absolute top-1/2 left-1/2 size-[min(70vw,38rem)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-200/40 blur-3xl dark:bg-teal-900/20'
          />
          <div className='relative z-10 mb-8 max-w-md text-center'>
            <p className='text-sm font-medium text-teal-700 dark:text-teal-300'>
              Your workspace, at a glance
            </p>
            <h1 className='mt-3 text-3xl font-semibold tracking-tight'>
              Everything in its place.
            </h1>
            <p className='mt-3 text-sm leading-6 text-muted-foreground'>
              A clearer way to manage your dashboard, tasks, and team.
            </p>
          </div>

          <div className='relative z-10 w-full max-w-[560px]'>
            <div className='overflow-hidden rounded-[24px] border border-white/80 bg-white/80 p-2 shadow-[0_28px_70px_-30px_rgba(15,23,42,0.3)] dark:border-white/10 dark:bg-slate-950/70'>
              <img
                src='/images/shadcn-admin.png'
                className='aspect-[16/11] w-full rounded-[18px] object-cover object-[88%_center] dark:brightness-90'
                width={2000}
                height={1000}
                alt='Shadcn Admin dashboard preview'
              />
            </div>
            <div className='absolute -bottom-5 left-6 flex items-center gap-3 rounded-xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur'>
              <span className='flex size-9 items-center justify-center rounded-lg bg-teal-600/10 text-teal-700 dark:text-teal-300'>
                <Logo className='size-5' />
              </span>
              <span>
                <span className='block text-sm font-medium'>Shadcn Admin</span>
                <span className='block text-xs text-muted-foreground'>
                  Dashboard · Tasks · Analytics
                </span>
              </span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  )
}
