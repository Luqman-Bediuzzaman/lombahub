/** Local-only privacy preferences. No new identifier, no analytics request. */
export const PRIVACY_EVENT='jejakarsa:privacy-change';
export const PRIVACY_KEY='jejakarsa.privacy.preferences.v1';
export const ANALYTICS_KEY='jejakarsa.monitoring.consent.v1';
export const NOTICE_VERSION=1;
export type PrivacyChoice={version:number;survey:boolean;at:string};
let analyticsBlocked=false,surveyBlocked=false;
export function notifyPrivacy(){if(typeof window!=='undefined')window.dispatchEvent(new Event(PRIVACY_EVENT));}
export function readChoice():PrivacyChoice|null {try{const v=JSON.parse(localStorage.getItem(PRIVACY_KEY)||'null');return v&&v.version===NOTICE_VERSION&&typeof v.survey==='boolean'&&typeof v.at==='string'?v:null;}catch{return null;}}
export function analyticsAllowed(){try{return !analyticsBlocked&&localStorage.getItem(ANALYTICS_KEY)==='yes'&&(localStorage.getItem(PRIVACY_KEY)===null||readChoice()!==null);}catch{return false;}}
export function surveyAllowed(){return !surveyBlocked&&readChoice()?.survey===true;}
export function writeAnalytics(value:boolean){analyticsBlocked=!value;try{localStorage.setItem(ANALYTICS_KEY,value?'yes':'no');if(!value){localStorage.removeItem('jejakarsa.monitoring.visitor.v1');localStorage.removeItem('jejakarsa.monitoring.session.v1');}return true;}catch{analyticsBlocked=true;return false;}}
export function savePrivacy(analytics:boolean,survey:boolean){
 // The existing analytics key remains compatible; both choices are saved together in this UI.
 surveyBlocked=!survey;const analyticsOK=writeAnalytics(analytics);let surveyOK=false;
 try{localStorage.setItem(PRIVACY_KEY,JSON.stringify({version:NOTICE_VERSION,survey,at:new Date().toISOString()}));surveyOK=true;}catch{surveyBlocked=true;}
 if(!analyticsOK||!surveyOK){writeAnalytics(false);surveyBlocked=true;try{localStorage.removeItem(PRIVACY_KEY);}catch{/* disabled storage */}}
 if(!surveyAllowed()){try{sessionStorage.removeItem('jejakarsa.feedback.session.v1');}catch{/* optional clock */}}
 notifyPrivacy();return analyticsOK&&surveyOK;
}
/** Synchronize tabs; failed writes stay fail-closed until a successful explicit choice. */
export function subscribePrivacy(fn:()=>void){
 const local=()=>fn();const storage=(e:StorageEvent)=>{if(e.key===null||e.key===ANALYTICS_KEY||e.key===PRIVACY_KEY){if(e.key===ANALYTICS_KEY||e.key===null)analyticsBlocked=false;if(e.key===PRIVACY_KEY||e.key===null)surveyBlocked=false;if(!surveyAllowed()){try{sessionStorage.removeItem('jejakarsa.feedback.session.v1');}catch{}}fn();}};
 window.addEventListener(PRIVACY_EVENT,local);window.addEventListener('storage',storage);return()=>{window.removeEventListener(PRIVACY_EVENT,local);window.removeEventListener('storage',storage);};
}
