// Transient, per-menu acknowledgement only; not part of persisted selections.
export type WorkspaceNotice = {kind:"save"|"compare";id:string};
export function updateMobileNotices(current:WorkspaceNotice[], kind:WorkspaceNotice["kind"], id:string, added:boolean):WorkspaceNotice[] {
  const next=current.filter(entry=>entry.kind!==kind||entry.id!==id);
  return added?[...next,{kind,id}]:next.length===current.length?current:next;
}
export function retainMobileNotices(current:WorkspaceNotice[], savedIds:readonly string[], compareIds:readonly string[]):WorkspaceNotice[] {
  const next=current.filter(entry=>(entry.kind==="save"?savedIds:compareIds).includes(entry.id));
  return next.length===current.length?current:next;
}
