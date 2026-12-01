import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'

/** The one big control on an exercise screen: hear the trial again (Space). */
export function ReplayButton({
  onClick,
  label = 'Nghe lại',
}: {
  onClick: () => void
  label?: string
}) {
  return (
    <div className="grid justify-items-center gap-2">
      <Button
        variant="outline"
        aria-label={label}
        onClick={onClick}
        className="size-24 rounded-full text-primary sm:size-28 dark:text-sidebar-primary"
      >
        <Play aria-hidden="true" className="ml-1 size-8 fill-current" strokeWidth={1.5} />
      </Button>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {label} <Kbd>Space</Kbd>
      </span>
    </div>
  )
}
