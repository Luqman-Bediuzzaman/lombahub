// Optional relocation: create a consistent SQLite snapshot; never move/delete the original.
// Stop the dev server first. Run from the project root.
import { DatabaseSync, backup } from "node:sqlite";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, copyFileSync, constants, rmSync } from "node:fs";
import path from "node:path";

const root=realpathSync(process.cwd());
if(!existsSync(path.join(root,"package.json"))||!existsSync(path.join(root,"app/admin/review")))throw new Error("Jalankan dari root proyek Jejakarsa.");
const source=path.join(root,".jejakarsa-local","editor.sqlite");
if(!existsSync(source))throw new Error("Database lokal asal tidak ditemukan.");
const arg=process.argv[2];
if(!arg||!path.isAbsolute(arg))throw new Error('Berikan folder absolut di luar proyek. Contoh: node scripts/salin-db-lokal.mjs "D:/Personal/Data/Jejakarsa"');
const outside=dir=>{const rel=path.relative(root,dir);return rel===".."||rel.startsWith(".."+path.sep)||path.isAbsolute(rel);};
if(!outside(path.resolve(arg)))throw new Error("Folder tujuan harus di luar proyek.");
mkdirSync(arg,{recursive:true});
const dest=realpathSync(arg);
if(!outside(dest))throw new Error("Folder tujuan sebenarnya masih berada di dalam proyek.");
const target=path.join(dest,"editor.sqlite");
if([target,target+"-wal",target+"-shm",target+"-journal"].some(existsSync))throw new Error("Database atau file pendamping sudah ada di tujuan. Tidak akan ditimpa.");
const temp=mkdtempSync(path.join(dest,".jk-snapshot-"));
const snapshot=path.join(temp,"editor.sqlite");
try{
  const db=new DatabaseSync(source,{readOnly:true});
  try{await backup(db,snapshot);}finally{db.close();}
  const check=new DatabaseSync(snapshot,{readOnly:true});
  try{
    const results=check.prepare("PRAGMA integrity_check").all();
    if(results.length!==1||Object.values(results[0])[0]!=="ok")throw new Error("Pemeriksaan integritas salinan gagal.");
  }finally{check.close();}
  copyFileSync(snapshot,target,constants.COPYFILE_EXCL);
  console.log("Salinan SQLite berhasil dan lolos pemeriksaan integritas. Database asal tidak dihapus.");
  console.log("Setelah server dihentikan, tambahkan ke .env.local:");
  console.log("JEJAKARSA_LOCAL_DB_DIR="+dest.replaceAll("\\","/"));
  console.log("Jangan gunakan kedua database untuk menyunting secara bergantian; data tidak tersinkron.");
}finally{rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:200});}
