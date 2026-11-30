// PostgREST can return fewer records than requested (server max-rows).
// A UUID cursor avoids offset shifts when preceding records are removed.
export async function* iterateEditorialPages<T extends {id:string}>(
  get: (query:string)=>Promise<unknown>,
  select:string,
  filter="",
  limit=100,
):AsyncGenerator<T> {
  let last="";
  for (;;) {
    const page=await get(`select=${select}&order=id.asc&limit=${limit}${filter?`&${filter}`:""}${last?`&id=gt.${last}`:""}`);
    if(!Array.isArray(page))throw new Error("Respons daftar editorial tidak valid.");
    if(!page.length)return;
    for(const row of page){
      if(typeof row?.id!=="string"||!/^([\da-f]{8}-)([\da-f]{4}-){3}[\da-f]{12}$/i.test(row.id)||row.id.toLowerCase()<=last)throw new Error("Urutan daftar editorial tidak valid.");
      last=row.id.toLowerCase();
      yield row as T;
    }
  }
}

export async function readEditorialPages<T extends {id:string}>(get:(query:string)=>Promise<unknown>,select:string,filter="",limit=100):Promise<T[]> {
  const rows:T[]=[];
  for await(const row of iterateEditorialPages<T>(get,select,filter,limit))rows.push(row);
  return rows;
}
