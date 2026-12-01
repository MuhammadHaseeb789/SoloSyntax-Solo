import * as React from 'react'
import * as M from '@radix-ui/react-dropdown-menu'
import { cn } from '@/lib/utils'

export const Dropdown = M.Root
export const DropdownTrigger = M.Trigger
export function DropdownContent({ className, ...props }: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content sideOffset={6} align="end" className={cn('z-50 min-w-52 card p-1.5', className)} {...props} />
    </M.Portal>
  )
}
export function DropdownItem({ className, ...props }: React.ComponentProps<typeof M.Item>) {
  return <M.Item className={cn('flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-ink outline-none data-[highlighted]:bg-navy-50 [&_svg]:size-4 [&_svg]:text-muted', className)} {...props} />
}
export function DropdownLabel({ className, ...props }: React.ComponentProps<typeof M.Label>) {
  return <M.Label className={cn('px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted', className)} {...props} />
}
export const DropdownSeparator = () => <M.Separator className="my-1 h-px bg-line" />
