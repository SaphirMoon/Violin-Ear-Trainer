export interface WavData {
  sampleRate: number
  /** One Float32Array per channel, samples in [-1, 1]. */
  channels: Float32Array[]
}

/** Minimal RIFF/WAVE reader for labelled test recordings: PCM 16/24/32-bit and float32. */
export function parseWav(buffer: ArrayBuffer): WavData {
  const view = new DataView(buffer)
  const tag = (offset: number) => String.fromCharCode(...new Uint8Array(buffer, offset, 4))
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new SyntaxError('Not a WAVE file')

  let format = 0
  let channelCount = 0
  let sampleRate = 0
  let bits = 0
  let offset = 12
  while (offset + 8 <= view.byteLength) {
    const id = tag(offset)
    const size = view.getUint32(offset + 4, true)
    const body = offset + 8
    if (id === 'fmt ') {
      format = view.getUint16(body, true)
      channelCount = view.getUint16(body + 2, true)
      sampleRate = view.getUint32(body + 4, true)
      bits = view.getUint16(body + 14, true)
      if (format === 0xfffe) format = view.getUint16(body + 24, true) // WAVE_FORMAT_EXTENSIBLE
    } else if (id === 'data') {
      if (!channelCount) throw new SyntaxError('data chunk before fmt chunk')
      const bytes = bits / 8
      const frames = Math.floor(size / (bytes * channelCount))
      const channels = Array.from({ length: channelCount }, () => new Float32Array(frames))
      for (let i = 0; i < frames; i++) {
        for (let c = 0; c < channelCount; c++) {
          const p = body + (i * channelCount + c) * bytes
          let v: number
          if (format === 3 && bits === 32) v = view.getFloat32(p, true)
          else if (format === 1 && bits === 16) v = view.getInt16(p, true) / 32768
          else if (format === 1 && bits === 24) {
            const raw = view.getUint8(p) | (view.getUint8(p + 1) << 8) | (view.getInt8(p + 2) << 16)
            v = raw / 8388608
          } else if (format === 1 && bits === 32) v = view.getInt32(p, true) / 2147483648
          else throw new SyntaxError(`Unsupported WAV format ${format}/${bits}-bit`)
          channels[c]![i] = v
        }
      }
      return { sampleRate, channels }
    }
    offset = body + size + (size % 2)
  }
  throw new SyntaxError('No data chunk')
}

/** Writes mono 16-bit PCM; used to generate test tones. */
export function encodeWav16(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const write = (offset: number, text: string) =>
    [...text].forEach((ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)))
  write(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true))
  return buffer
}
