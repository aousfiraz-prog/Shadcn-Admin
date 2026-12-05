import { Button } from '@/components/ui/button'

export function MaintenanceError() {
  return (
    <div className='h-svh' dir='rtl'>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center'>
        <h1 className='text-[7rem] leading-tight font-bold'>503</h1>
        <span className='font-medium'>الموقع قيد التحديث حاليًا</span>
        <p className='text-muted-foreground'>
          نعتذر عن عدم توفر الموقع مؤقتًا. <br />
          سنعود قريبًا بعد اكتمال التحديث.
        </p>
        <div className='mt-6 flex gap-4'>
          <Button onClick={() => window.location.reload()}>
            تحديث الصفحة
          </Button>
        </div>
      </div>
    </div>
  )
}
