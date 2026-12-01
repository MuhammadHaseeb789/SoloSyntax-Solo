import * as React from 'react'
import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

export const Tabs = T.Root
export function TabsList({ className, ...props }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn('inline-flex rounded-lg bg-navy-50 p-1 gap-1 overflow-x-auto max-w-full', className)} {...props} />
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn('rounded-md px-3 py-1.5 text-xs font-semibold text-muted whitespace-nowrap cursor-pointer data-[state=active]:bg-surface data-[state=active]:text-navy-900 data-[state=active]:shadow-sm', className)}
      {...props}
    />
  )
}
export const TabsContent = T.Content
