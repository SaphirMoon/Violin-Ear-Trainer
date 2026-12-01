import { Headphones } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

/** NFR-05: wired headphones for tiers 1–3. */
export function HeadphoneNotice() {
  return (
    <Alert role="note">
      <Headphones aria-hidden="true" />
      <AlertTitle>Đeo tai nghe có dây.</AlertTitle>
      <AlertDescription>
        Tai nghe Bluetooth phát trễ và có thể làm méo âm. Để âm lượng vừa phải.
      </AlertDescription>
    </Alert>
  )
}
