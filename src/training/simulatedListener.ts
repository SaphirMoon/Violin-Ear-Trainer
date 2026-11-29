import type { Rng } from './rng'

/**
 * A synthetic listener used to validate adaptive procedures in unit tests.
 *
 * Psychometric function for an m-alternative forced choice task (Weibull on the stimulus
 * difference):  p(Δ) = γ + (1 − γ − λ) · (1 − exp(−(Δ/α)^β)),
 * where γ = 1/m is the guess rate and λ the lapse rate. α is solved so that p(trueThreshold)
 * equals `targetP`, i.e. the listener's "true threshold" is defined at the accuracy the
 * staircase converges to.
 */
export interface ListenerOptions {
  trueThreshold: number
  /** Accuracy that defines the true threshold. Default 0.7071 (2-down/1-up). */
  targetP?: number
  /** Weibull slope. Default 2. */
  slope?: number
  /** Guess rate γ. Default 0.5 (2AFC). */
  guessRate?: number
  /** Lapse rate λ. Default 0. */
  lapseRate?: number
}

export interface SimulatedListener {
  /** Probability of a correct answer at stimulus difference `delta`. */
  pCorrect(delta: number): number
  /** Draws one answer: true = correct. */
  respond(delta: number, rng: Rng): boolean
}

export function createSimulatedListener({
  trueThreshold,
  targetP = 0.7071,
  slope = 2,
  guessRate = 0.5,
  lapseRate = 0,
}: ListenerOptions): SimulatedListener {
  const span = 1 - guessRate - lapseRate
  const fraction = (targetP - guessRate) / span
  if (!(trueThreshold > 0) || !(fraction > 0 && fraction < 1)) {
    throw new RangeError('Invalid listener parameters')
  }
  // Solve 1 − exp(−(T/α)^β) = fraction for α.
  const alpha = trueThreshold / (-Math.log(1 - fraction)) ** (1 / slope)

  const pCorrect = (delta: number) =>
    guessRate + span * (1 - Math.exp(-((Math.max(delta, 0) / alpha) ** slope)))

  return {
    pCorrect,
    respond: (delta, rng) => rng() < pCorrect(delta),
  }
}
