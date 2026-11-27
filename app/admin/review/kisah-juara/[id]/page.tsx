import "../../../../kisah-juara/[slug]/detail-kisah.css";
import { safeFieldCatalog } from "@/lib/editorial/field-store";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/editorial/owner";
import { readRow } from "@/lib/editorial/store";
import { StoryEditor } from "@/components/editorial/story-editor";
export default async function EditStory({params}:{params:Promise<{id:string}>}) {
  await requireOwner();
  let row: Awaited<ReturnType<typeof readRow>>;
  try { row=await readRow((await params).id); }
  catch { return <p role="alert">Draf kisah belum dapat dibuka. Periksa koneksi penyimpanan lalu muat ulang halaman.</p>; }
  if (!row) notFound();
  const catalog=await safeFieldCatalog();
  return <StoryEditor key={row.id} row={row} fields={catalog.fields} filterLabels={catalog.registry.labels}/>;
}
