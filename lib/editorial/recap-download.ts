import "server-only";
import { isOwner } from "./owner";
import { safeFieldCatalog } from "./field-store";
import { opportunityRecapRows } from "./opportunity-store";
import { storyRecapRows } from "./store";
import { buildRecap, type RecapKind } from "./recap";

import { recapFormat, renderRecapPrint } from "./recap-formats";

const headers={"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"};
export async function downloadRecap(kind:RecapKind, request?:Request):Promise<Response>{
  try {
    // Route handlers do not inherit the auth check of a page/layout.
    if(!await isOwner())return Response.json({error:"Masuk sebagai redaksi untuk mengunduh rekap."},{status:401,headers});
    const format=recapFormat(request ? new URL(request.url).searchParams.get("format") : null);
    if(!format)return Response.json({error:"Format rekap tidak tersedia."},{status:400,headers});
    const rows=await (kind==="opportunities"?opportunityRecapRows():storyRecapRows());
    const taxonomy=await safeFieldCatalog();
    const now=new Date();
    const recap=buildRecap(kind,rows,taxonomy,now,kind==="stories"||process.env.JEJAKARSA_KATALOG_LIVE==="1");
    if(format==="print")return new Response(renderRecapPrint(recap),{headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-2dnxJUotjbYNLY66lESvBvp3pUAl9SrDPStaz/O9qw8='; base-uri 'none'; frame-ancestors 'none'; form-action 'none'","Referrer-Policy":"no-referrer"}});
    const name=`Jejakarsa-Rekap-${kind==="opportunities"?"Cari-Lomba":"Kisah-Juara"}-${recap.calendarDayWib}.json`;
    return new Response(JSON.stringify(recap,null,2)+"\n",{headers:{...headers,"Content-Type":"application/json; charset=utf-8","Content-Disposition":`attachment; filename="${name}"`}});
  } catch(error) {
    console.error("Unduh rekap redaksi:",error instanceof Error?error.message:"error");
    return Response.json({error:"Rekap belum dapat dibuat. Periksa koneksi penyimpanan dan coba lagi."},{status:503,headers});
  }
}
