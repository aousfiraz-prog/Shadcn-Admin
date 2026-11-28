import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { Logo } from '@/assets/logo'
import dashboardPreview from '@/features/auth/sign-in/assets/dashboard-light.png'

/* eslint-disable react-refresh/only-export-components */
export const Route = createFileRoute('/clerk/(auth)')({
  component: ClerkAuthLayout,
})

function ClerkAuthLayout() {
  return (
    <main
      dir='ltr'
      className='grid min-h-svh w-full grid-cols-1 bg-[#e8f8f6] lg:grid-cols-2'
    >
      <section className='relative flex min-h-svh items-center justify-center bg-[#fbfefd] px-6 py-24 sm:px-10 lg:px-14'>
        <header className='absolute top-7 left-6 sm:top-9 sm:left-10 lg:left-12'>
          <Link to='/' className='flex w-fit items-center gap-3'>
            <span className='flex size-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm shadow-teal-900/15'>
              <Logo className='size-5' />
            </span>
            <span className='leading-tight'>
              <span className='block font-semibold tracking-tight text-slate-950'>
                Shadcn Admin
              </span>
              <span className='text-xs text-slate-500'>
                Management workspace
              </span>
            </span>
          </Link>
        </header>

        <div className='w-full max-w-[420px]'>
          <Outlet />
        </div>

        <p className='absolute right-6 bottom-5 left-6 text-center text-xs text-slate-500'>
          Secure access to your workspace
        </p>
      </section>

      <aside className='relative hidden min-h-svh items-center justify-center overflow-hidden bg-[#e8f8f6] px-8 py-16 lg:flex'>
        <div
          aria-hidden='true'
          className='pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_35%,rgba(45,180,177,0.2),transparent_58%)]'
        />
        <div className='relative z-10 flex w-full max-w-[680px] flex-col items-center text-center'>
          <div className='mb-5 max-w-md'>
            <p className='text-sm font-semibold tracking-wide text-teal-700'>
              YOUR WORKSPACE, AT A GLANCE
            </p>
            <h1 className='mt-3 text-3xl font-semibold tracking-tight text-slate-950 xl:text-4xl'>
              Everything in its place.
            </h1>
            <p className='mt-3 text-sm leading-6 text-slate-600'>
              A clearer way to manage your dashboard, tasks, and team.
            </p>
          </div>

          <div className='relative flex w-full justify-center'>
            <div
              aria-hidden='true'
              className='pointer-events-none absolute top-1/2 left-1/2 size-[min(70vw,38rem)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-200/50 blur-3xl'
            />
            <img
              src={dashboardPreview}
              className='relative z-10 max-h-[68svh] w-full object-contain drop-shadow-[0_30px_35px_rgba(15,23,42,0.12)]'
              width={1024}
              height={1151}
              alt='Shadcn Admin dashboard preview'
            />
          </div>
        </div>
      </aside>
    </main>
  )
}
