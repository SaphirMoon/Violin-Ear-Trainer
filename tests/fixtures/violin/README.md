# Labelled violin recordings

Put short WAV recordings of held violin notes here to check the pitch detector against real
sound (FR-PL-01 acceptance: median error ≤ 3 cents). `npm test` picks them up automatically.

- File name: `<note>_<cents>.wav`, e.g. `A4_+12.wav`, `G3_0.wav`, `Bb4_-7.wav`.
  The cents are the true deviation from the equal-tempered note at A4 = 440 Hz
  (measure it with a trusted tuner while recording).
- Mono or stereo, 16/24/32-bit PCM or 32-bit float, any sample rate.
- Hold the note steadily for at least 1.5 s; the first 0.3 s is skipped.
