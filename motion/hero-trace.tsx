// Four actual route waypoints. Every point lies exactly on a segment endpoint.
export const TRACE_POINTS = [[30,193],[138,119],[198,155],[305,45]] as const;
export const TRACE_SEGMENTS = ["M30 193C72 193 93 119 138 119", "M138 119C162 119 174 155 198 155", "M198 155C246 155 247 45 305 45"] as const;
export function HeroTrace() {
  return <svg className="jk-motion-trace" viewBox="0 0 340 230" fill="none" aria-hidden="true" focusable="false">
    <g className="jk-motion-contours" stroke="currentColor" strokeWidth=".8">
      <path d="M340 18C265 5 185 28 180 79S270 127 256 179 168 225 105 230"/>
      <path d="M340 38C282 23 212 39 206 78S291 130 281 179 203 225 150 230"/>
      <path d="M340 61C300 47 240 53 236 83S316 135 305 185 237 225 204 230"/>
    </g>
    <path className="jk-motion-trail-base" d={TRACE_SEGMENTS.join(" ")} stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 6"/>
    {TRACE_SEGMENTS.map((d,i)=><path key={i} className="jk-motion-trail" data-leg={i+1} pathLength="1" d={d} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/>)}
    <g className="jk-motion-trace-points" stroke="currentColor" strokeWidth="1.4">
      {TRACE_POINTS.map(([x,y],i)=><g key={i} className="jk-trace-waypoint" data-point={i+1}><circle cx={x} cy={y} r={i===3?9:4} fill="#29382f"/>{i===3&&<circle cx={x} cy={y} r="3" fill="currentColor" stroke="none"/>}</g>)}
    </g>
  </svg>;
}
