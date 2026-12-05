import { mark } from './geometry';
export function BrandMark({tile=false}:{tile?:boolean}) {
  return <svg className="jk-brand-symbol" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    {tile&&<rect width="100" height="100" rx={mark.radius} fill={mark.tile}/>}
    <path d={mark.path} stroke={tile?mark.ink:'currentColor'} strokeWidth={mark.stroke} strokeLinecap="round" fill="none"/>
    <circle cx={mark.dotX} cy={mark.dotY} r={mark.dotR} fill={tile?mark.accent:'currentColor'}/>
  </svg>;
}
