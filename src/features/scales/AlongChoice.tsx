import { Segmented } from '../../ui/Segmented'
import type { Accompaniment } from './RunPractice'

/** What Kéo cùng plays: the model with the click, or only the click (FR-SC-05). */
export function AlongChoice({
  value,
  disabled,
  onChange,
}: {
  value: Accompaniment
  disabled: boolean
  onChange: (value: Accompaniment) => void
}) {
  return (
    <div className="grid gap-2">
      <Segmented
        label="Kéo cùng phát"
        options={[
          { value: 'full', label: 'Cả bài mẫu', disabled },
          { value: 'click', label: 'Chỉ nhịp', disabled },
        ]}
        value={value}
        onChange={onChange}
      />
      <p className="text-xs text-muted-foreground">
        Kéo cùng: đếm vào 1 ô nhịp rồi kéo theo bài mẫu, app chấm từng nốt theo nhịp. Đeo tai nghe
        có dây để micro chỉ nghe tiếng đàn của bạn.
      </p>
    </div>
  )
}
