/** Result of the "Kéo cùng" leak check, kept for the rest of the app session (FR-SC-05). */
export type LeakCheck = 'clear' | 'leak' | null

let result: LeakCheck = null

export function getLeakCheck(): LeakCheck {
  return result
}

export function setLeakCheck(value: LeakCheck): void {
  result = value
}
