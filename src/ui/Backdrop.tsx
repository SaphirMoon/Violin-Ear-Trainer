/** Fixed, decorative light field behind every page; the glass surfaces blur and refract it. */
export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop__light backdrop__light--amber" />
      <div className="backdrop__light backdrop__light--spruce" />
      <div className="backdrop__light backdrop__light--oxblood" />
      {/* Lens used by .glass--liquid through backdrop-filter: url(#liquid-lens). */}
      <svg width="0" height="0" className="absolute">
        <filter id="liquid-lens" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.011 0.017"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="soft"
            scale="24"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
    </div>
  )
}
