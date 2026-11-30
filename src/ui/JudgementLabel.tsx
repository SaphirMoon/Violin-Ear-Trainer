import { JUDGEMENT_HINTS, JUDGEMENT_LABELS, type Judgement } from '../training/judgement'

/** Answer label with its plain-language hint: "Non" over "thấp hơn ♭". */
export function JudgementLabel({ judgement }: { judgement: Judgement }) {
  return (
    <span className="flex flex-col items-center leading-tight">
      <span>{JUDGEMENT_LABELS[judgement]}</span>
      <span className="text-xs font-medium text-ivory-dim">{JUDGEMENT_HINTS[judgement]}</span>
    </span>
  )
}
