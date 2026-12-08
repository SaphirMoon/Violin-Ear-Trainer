/* global AudioWorkletProcessor, registerProcessor, currentTime, sampleRate */
/**
 * Collects microphone samples in a ring buffer and posts overlapping analysis frames
 * (frameSize samples every `hop` samples) to the main thread, each stamped with the
 * AudioContext time just after its newest sample.
 */
class FrameTap extends AudioWorkletProcessor {
  constructor(options) {
    super()
    const opts = (options && options.processorOptions) || {}
    this.size = opts.frameSize || 2048
    this.hop = opts.hop || 1024
    this.ring = new Float32Array(this.size)
    this.write = 0
    this.count = 0
    this.sinceHop = 0
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0]
    if (!channel) return true
    for (let i = 0; i < channel.length; i++) {
      this.ring[this.write] = channel[i]
      this.write = (this.write + 1) % this.size
      if (this.count < this.size) this.count++
      this.sinceHop++
      if (this.sinceHop >= this.hop && this.count === this.size) {
        this.sinceHop = 0
        const frame = new Float32Array(this.size)
        frame.set(this.ring.subarray(this.write))
        frame.set(this.ring.subarray(0, this.write), this.size - this.write)
        this.port.postMessage({ frame, time: currentTime + (i + 1) / sampleRate }, [frame.buffer])
      }
    }
    return true
  }
}

registerProcessor('frame-tap', FrameTap)
