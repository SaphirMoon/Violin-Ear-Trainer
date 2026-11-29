import { Headphones } from 'lucide-react'
import { Glass } from './Glass'

/** NFR-05: wired headphones for tiers 1–3. */
export function HeadphoneNotice() {
  return (
    <Glass variant="card" className="flex items-start gap-3 p-4">
      <Headphones
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-amber"
        strokeWidth={1.75}
      />
      <p className="text-sm leading-relaxed text-ivory-dim">
        <span className="font-semibold text-ivory">Đeo tai nghe có dây.</span> Tai nghe Bluetooth
        phát trễ và có thể làm méo âm, khiến kết quả kém chính xác. Để âm lượng vừa phải.
      </p>
    </Glass>
  )
}
