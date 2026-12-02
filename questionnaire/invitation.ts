import {timeEligible,type FormConfig} from './form-config';
import {safePath,terminal,type Result} from './policy';
import type {Clock} from './browser';

export const CONFIG_REFRESH_MS=120_000;
export const QUIET_REFRESH_MS=300_000;
export const RETRY_MS=60_000;
export const EDIT_GRACE_MS=20_000;
export type LocalInvitation={state:string;until:number}|null;
export type InviteContext={path:string;blocked:boolean;editing:boolean;visible:boolean;idle:boolean;busy:boolean};
export function safeMoment(context:InviteContext){return context.visible&&context.idle&&!context.busy&&!context.blocked&&!context.editing&&safePath(context.path);}
export function mayInvite(config:FormConfig,clock:Clock,local:LocalInvitation,now:number,nextAttempt:number,context:InviteContext){
 return now>=nextAttempt&&!terminal(local?.state)&&(local?.until??0)<=now&&safeMoment(context)&&timeEligible(config,clock.active,clock.visible,clock.engaged);
}
export function queuedPresentation(now:number,expires:number,local:LocalInvitation,context:InviteContext,stillActive:boolean):'drop'|'wait'|'show'{
 if(now>=expires||local?.state!=='offered'||!stillActive)return 'drop';
 return safeMoment(context)?'show':'wait';
}
export function nextRetry(now:number,outcome:Result['outcome']|'error'|'storage',cooldownMinutes:number){
 if(outcome==='storage')return now+QUIET_REFRESH_MS;
 if(outcome==='wait')return now+Math.max(5,cooldownMinutes)*60_000;
 if(outcome==='limit')return now+QUIET_REFRESH_MS;
 return now+RETRY_MS;
}
