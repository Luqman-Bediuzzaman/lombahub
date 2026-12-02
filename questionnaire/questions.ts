// Versioned contract. Never change v1 keys or meanings after collecting responses.
export const QUESTION_VERSION = 1;
export const LIMIT_TEXT = 800;
export type Question = { key:string; label:string; kind:'single'|'scale'|'multi'|'text'|'short'|'dropdown'; options?:readonly string[]; required:boolean; exclusive?:string; optionalGroup?:boolean; scaleStart?:number; allowNA?:boolean; scaleStyle?:'slider'|'buttons' };
const scale = (low:string, high:string, na=false) => [low,'2','3','4',high,...(na?['Belum menggunakan / tidak tahu']:[])];
export const QUESTIONS: readonly Question[] = [
 {key:'purpose',label:'Apa tujuan utama kamu membuka Jejakarsa?',kind:'single',required:true,options:['Mencari informasi lomba','Menemukan lomba yang sesuai minat atau kemampuan','Memeriksa persyaratan lomba','Mencari inspirasi dari Kisah Juara','Sekadar melihat-lihat','Lainnya']},
 {key:'success',label:'Apakah kamu berhasil melakukan hal yang kamu inginkan?',kind:'single',required:true,options:['Ya, sepenuhnya','Sebagian','Belum berhasil','Belum memiliki tujuan tertentu']},
 {key:'ease',label:'Seberapa mudah kamu menggunakan Jejakarsa?',kind:'scale',required:true,options:scale('Sangat sulit','Sangat mudah')},
 {key:'comfort',label:'Seberapa nyaman tampilan Jejakarsa saat kamu gunakan?',kind:'scale',required:true,options:scale('Sangat tidak nyaman','Sangat nyaman')},
 {key:'value',label:'Seberapa membantu informasi Jejakarsa dalam memilih lomba?',kind:'scale',required:true,options:scale('Tidak membantu','Sangat membantu',true)},
 {key:'trust',label:'Seberapa yakin kamu terhadap informasi lomba di Jejakarsa?',kind:'scale',required:true,options:scale('Sangat tidak yakin','Sangat yakin',true)},
 {key:'issues',label:'Bagian mana yang kurang jelas atau sulit digunakan?',kind:'multi',required:true,exclusive:'Tidak ada kendala',options:['Navigasi dan menu','Pencarian dan filter','Detail lomba','Pemeriksaan persyaratan','Profil dan rekomendasi','Tersimpan dan Bandingkan','Kisah Juara','Kecepatan website','Tampilan pada perangkat saya','Tidak ada kendala','Lainnya']},
 {key:'suggestion',label:'Apa satu hal yang paling kamu harapkan untuk diperbaiki atau ditambahkan?',kind:'text',required:false},
 {key:'sources',label:'Biasanya, dari mana kamu mendapatkan informasi lomba?',kind:'multi',required:false,optionalGroup:true,options:['Instagram atau media sosial','Grup chat','Teman atau dosen','Organisasi mahasiswa','Website informasi lomba','Website penyelenggara','Belum pernah mencari','Lainnya'],exclusive:'Belum pernah mencari'},
 {key:'frequency',label:'Seberapa sering kamu mencari informasi lomba?',kind:'single',required:false,optionalGroup:true,options:['Beberapa kali dalam seminggu','Beberapa kali dalam sebulan','Sesekali','Belum pernah sebelum ini']},
 {key:'barriers',label:'Apa kesulitan utama ketika mencari atau memilih lomba?',kind:'multi',required:false,optionalGroup:true,options:['Informasi tersebar','Sulit menemukan bidang yang sesuai','Terlambat mengetahui informasi','Persyaratan sulit dipahami','Tidak yakin memenuhi persyaratan','Biaya','Mencari anggota tim','Waktu persiapan','Tidak ada kesulitan','Lainnya'],exclusive:'Tidak ada kesulitan'},
];
export type Answers = Record<string,string|string[]|number>;
export function choices(q:Question):readonly (string|number)[] {return q.kind==='scale'?(q.scaleStart===undefined?[1,2,3,4,5,...(q.options!.length===6?['na']:[])]:[...Array.from({length:q.options!.length},(_,i)=>q.scaleStart!+i),...(q.allowNA?['na']:[])]):q.options??[];}
export function choiceLabel(q:Question,v:string|number):string {if(q.kind!=='scale')return String(v);if(q.scaleStart!==undefined)return v==='na'?'Belum menggunakan / tidak tahu':`${v} — ${q.options![Number(v)-q.scaleStart]}`;return v==='na'?'Belum menggunakan / tidak tahu':v===1?'1 — '+q.options![0]:v===5?'5 — '+q.options![4]:String(v);}
export function validAnswer(q:Question,v:unknown):boolean {
 if(q.kind==='text'||q.kind==='short')return typeof v==='string'&&v.length<=(q.kind==='short'?200:LIMIT_TEXT)&&(!q.required||v.trim().length>0);
 if(q.kind==='multi')return Array.isArray(v)&&v.length>0&&v.length<=choices(q).length&&new Set(v).size===v.length&&v.every(x=>typeof x==='string'&&choices(q).includes(x))&&(!q.exclusive||!v.includes(q.exclusive)||v.length===1);
 return choices(q).includes(v as string|number);
}
export function validateAnswers(input:unknown,questions:readonly Question[]=QUESTIONS):Answers {
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Jawaban tidak valid.');
 const obj=input as Record<string,unknown>;if(Object.keys(obj).some(k=>!questions.some(q=>q.key===k)))throw Error('Pertanyaan tidak dikenal.');
 const result:Answers={};for(const q of questions){const v=obj[q.key];if(v===undefined||v===''||(Array.isArray(v)&&!v.length)){if(q.required)throw Error('Lengkapi pertanyaan wajib.');continue;}if(!validAnswer(q,v))throw Error('Jawaban tidak valid: '+q.key);result[q.key]=typeof v==='string'?v.trim():v as number|string[];}return result;
}
