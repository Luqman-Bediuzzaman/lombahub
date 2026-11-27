"use server";
import {isOwner} from "@/lib/editorial/owner";
import {saveField,saveFilterAlias,safeFieldCatalog,changeFieldState,saveFilterLabel} from "@/lib/editorial/field-store";
import type {FilterKind} from "@/lib/editorial/fields";
import {revalidatePath} from "next/cache";
export async function editField(version:number,key:string,label:string,aliases:string[]){if(!await isOwner())return {error:"Sesi redaksi berakhir."};try{await saveField(version,key,label,aliases);revalidatePath("/","layout");return {catalog:await safeFieldCatalog()};}catch(e){return {error:e instanceof Error?e.message:"Bidang belum tersimpan."};}}
export async function editFilterAlias(version:number,kind:FilterKind,value:string,alias:string,remove=false){if(!await isOwner())return {error:"Sesi redaksi berakhir."};try{await saveFilterAlias(version,kind,value,alias,remove);revalidatePath("/admin/review","layout");return {catalog:await safeFieldCatalog()};}catch(e){return {error:e instanceof Error?e.message:"Padanan belum tersimpan."};}}

export async function manageFieldState(version:number,key:string,action:"archive"|"restore"|"merge",target=""){if(!await isOwner())return {error:"Sesi redaksi berakhir."};try{await changeFieldState(version,key,action,target);revalidatePath("/","layout");return {catalog:await safeFieldCatalog()};}catch(e){return {error:e instanceof Error?e.message:"Perubahan bidang belum tersimpan."};}}
export async function editFilterLabel(version:number,kind:FilterKind,value:string,label:string){if(!await isOwner())return {error:"Sesi redaksi berakhir."};try{await saveFilterLabel(version,kind,value,label);revalidatePath("/","layout");return {catalog:await safeFieldCatalog()};}catch(e){return {error:e instanceof Error?e.message:"Nama filter belum tersimpan."};}}

export async function importFilters(version:number,raw:string,apply:boolean){
  if(!await isOwner())return {error:"Sesi redaksi berakhir."};
  try{if(typeof apply!=="boolean")throw new Error("Tindakan tidak dikenali.");const {importFilterSettings}=await import("@/lib/editorial/field-store");const changes=await importFilterSettings(version,raw,apply);if(apply&&changes.length)revalidatePath("/","layout");return {changes,catalog:apply?await safeFieldCatalog():undefined};}
  catch(e){return {error:e instanceof Error?e.message:"Impor filter gagal."};}
}
