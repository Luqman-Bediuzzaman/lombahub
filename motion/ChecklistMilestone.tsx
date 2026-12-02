import { Icon } from "@/components/icons";

// Static recognition survives reloads; the burst is only triggered by a successful user check.
export function ChecklistMilestone({done,total}:{done:number;total:number}) {
  return <div className="jk-checklist-announcement" aria-live="polite" aria-atomic="true">
    {total>0&&done===total&&<div className="jk-checklist-milestone"><Icon name="checkCircle" size={18}/><div><strong>Persiapan lengkap!</strong><span>Seluruh checklist selesai. Semoga lancar langkah berikutnya.</span></div></div>}
  </div>;
}
