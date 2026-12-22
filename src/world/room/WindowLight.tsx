import { memo } from 'react';
import type { Win } from './decor';
import type { Art } from '../../lib/daylight';

/** Old town behind the two small starter homes. Drawn once at the room's pixel resolution. */
export function Roofs({ win: {x, y, w, h}, time }: { win: Win; time: Art }) {
  const night = time === 'night';
  const sunset = time === 'dusk';
  const far = night ? '#374569' : sunset ? '#93617b' : '#89b6c4';
  const roof = night ? '#293458' : sunset ? '#824964' : '#be604c';
  const trim = night ? '#4b5571' : sunset ? '#eb8460' : '#f79568';
  const wall = night ? '#414969' : sunset ? '#d4916e' : '#ffe3b4';
  const ink = night ? '#1b2240' : sunset ? '#633f59' : '#41617a';
  const lit = night ? '#ffcb70' : sunset ? '#ffdc88' : '#658799';
  return (
    <g transform={`translate(${x} ${y}) scale(${w / 192} ${h / 162})`}>
      <path d="M0 94H14V86H20V81H34V94H52V90H55V76H68V90H81V82H95V88H134V78H154V84H178V74H189V94H192V162H0Z" fill={far} />
      <path d="M25 121V84H28V74H31V58H34V73H37V84H42V121Z" fill={ink} />
      <path d="M26 88H41V118H26Z" fill={wall} />
      <path d="M37 88H42V117H37Z" fill={far} />
      <path d="M30 92H34V101H30Z" fill={lit} />
      {[[-18,109],[24,131],[66,115],[107,107],[150,124],[183,101]].map(([xx, yy], i) => (
        <g key={xx} transform={`translate(${xx} ${yy})`}>
          <path d="M0 0H43V60H0Z" fill={i % 2 ? wall : far} />
          <path d="M0 0H43V5H0Z M36 0H43V60H36Z" fill={ink} opacity=".35" />
          <path d="M4 -16H11V-29H18V-16H38L46 0H-5Z" fill={roof} />
          <path d="M3 -16H38V-12H0Z" fill={trim} />
          <path d="M-5 -3H45V1H-5Z" fill={ink} />
          {[6,18,29].map((x, j) => <rect key={x} x={x} y={10} width={6} height={11} fill={(i+j)%3 ? lit : ink} />)}
        </g>
      ))}
    </g>
  );
}

/** Baked into the static scene, behind the actual furniture. Keep the floor
 * patch continuous with the light crossing the lower half of the wall. */
export function WindowLight({ win, time, mullion }: { win: Win; time: Art; mullion: boolean }) {
  const color = time === 'day' ? '#fff4bd' : time === 'dusk' ? '#ffbc71' : '#adcbff';
  const dx = time === 'dusk' ? -106 : 76;
  const bottom = win.y + win.h;
  const width = win.w / 2;
  const start = win.x + dx;
  return (
    <g fill={color} opacity={time === 'night' ? .34 : time === 'dusk' ? .78 : .68}>
      {[0, 1].map(side => {
        const a = win.x + side*width + 4;
        const b = a + width - 9;
        const l = start + side*width + 4;
        const r = l + width - 9;
        return (
          <g key={side}>
            <path d={`M${a} ${bottom}H${b}L${r} 402H${l}Z`} opacity=".23" />
            <path d={`M${l} 402H${r}l${dx * .72} 77H${l + dx * .72}Z`} opacity=".43" />
            {mullion && <path d={`M${l+dx*.79} 486H${r+dx*.79}l${dx*.49} 52H${l+dx*1.28}Z`} opacity=".31" />}
          </g>
        );
      })}
      <path d={`M${win.x+8} ${bottom}H${win.x+22}L${start-40} 402H${start-48}Z`} opacity=".19" />
    </g>
  );
}

/** The room art is rasterised, so CSS inside its SVG stops moving. These small
 * live details stay mounted above the bitmap, never triggering another raster. */
export const RoomAir = memo(function RoomAir({win, time, laptop, atDesk}: { win: Win; time: Art; laptop: boolean; atDesk: boolean }) {
  const night = time === 'night';
  return (
    <svg aria-hidden="true" viewBox="0 0 1200 560" className="room-air pointer-events-none absolute inset-0 w-full h-full" shapeRendering="crispEdges">
      {!night && <g fill={time === 'dusk' ? '#ffcf80' : '#fffdd9'}>
        {[.12,.73,.4,.94,.33,.06,.6].map((f,i) => (
          <rect key={f} className="room-mote" x={win.x + win.w*f + (time === 'dusk' ? -52 : 37)} y={win.y + win.h + 27 + i*11} width={i%3 ? 3 : 5} height={i%3 ? 3 : 5}
            style={{animationDuration: `${5 + i * .43}s`, animationDelay: `-${i * 3.2}s`}} />
        ))}
      </g>}
      {laptop && <>
        {[0,1].map(i => <path key={i} d={`M${1053+i*8} 321v-8h3v-6h-3v-5`} fill="none" stroke="#fff4e6" strokeWidth="3"
          className="room-mug-steam" style={{animationDelay: `-${i*1.6}s`}} />)}
        {atDesk && <g className="room-laptop-on">
          <path fill="#356ba5" d="M965 298H1017L1021 336H961Z" />
          <path fill="#9adfff" d="M969 303h38v3h-38zM969 311h20v3h-20zM969 318h29v3h-29z" />
          <path fill="#ffd27b" className="room-cursor" d="M969 325h6v4h-6z" />
        </g>}
      </>}
    </svg>
  );
});
