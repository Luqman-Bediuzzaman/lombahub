import type {Competition} from "./types";
type Team = Pick<Competition,"participation"|"minTeamSize"|"maxTeamSize">;
/** Null is an unknown bound, never zero or an individual-only competition. */
export function teamBounds({minTeamSize:min,maxTeamSize:max}:Team):string{
  if(min!==null&&max!==null)return min===max?`${min} orang`:`${min}–${max} orang`;
  if(min!==null)return `Minimal ${min} orang`;
  if(max!==null)return `Maksimal ${max} orang`;
  return "Jumlah anggota belum disebutkan";
}
export function formatTeam(team:Team):string{
  if(team.participation==="Individu")return "Individu";
  return `${team.participation} · ${teamBounds(team).replace(/^M/,"m").replace(/^J/,"j")}`;
}
