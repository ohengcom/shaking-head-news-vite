import * as React from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { cn } from '@/src/lib/utils'

export function Slider({ className, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
  return (
    <SliderPrimitive.Root
      className={cn('relative flex w-full touch-none items-center select-none', className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-[hsl(var(--muted))]">
        <SliderPrimitive.Range className="absolute h-full bg-[hsl(var(--primary))]" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb className="block h-5 w-5 cursor-pointer rounded-full border-2 border-[hsl(var(--primary))] bg-[hsl(var(--background))] shadow-sm transition-transform focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none" />
    </SliderPrimitive.Root>
  )
}
