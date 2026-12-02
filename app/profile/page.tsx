"use client";

import { useEffect, useRef, useState, type FormEvent, type SetStateAction } from "react";
import {filterLabel} from "@/lib/editorial/fields";
import { useApp } from "@/components/app-provider";
import { Button, PageHeading } from "@/components/ui";
import { Icon } from "@/components/icons";
import type { UserProfile, Level, DeliveryMode } from "@/lib/types";
import { EMPTY_PROFILE, hasBudgetAnswer, hasTeamAnswer } from "@/lib/profile-context";

const blank = EMPTY_PROFILE;

export default function ProfilePage() {
  const { availableCategories,catalogMode,filterLabels,profile, updateProfile, resetProfile, hydrated } = useApp();
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [saved, setSaved] = useState(false);
  const dirty = useRef(false);
  // Catalog refresh rebuilds the profile view; it must not erase unsaved typing.
  useEffect(() => { if (hydrated && !dirty.current) setDraft(profile); }, [hydrated, profile]);
  const editDraft = (next: SetStateAction<UserProfile>) => { dirty.current = true; setDraft(next); setSaved(false); };

  const update = <K extends keyof UserProfile,>(key: K, value: UserProfile[K]) => editDraft((current) => ({ ...current, [key]: value }));
  const toggleCategory = (value: string) => editDraft((current) => ({ ...current, preferredCategories: current.preferredCategories.includes(value) ? current.preferredCategories.filter((item) => item !== value) : [...current.preferredCategories, value] }));
  const save = (event: FormEvent) => { event.preventDefault(); dirty.current = false; updateProfile(draft); setSaved(true); window.setTimeout(() => setSaved(false), 2200); };
  const useDemoProfile = () => editDraft({ educationLevel: "S1", studyProgram: "Teknik Elektro", region: "Kalimantan Selatan", budget: 100000, preferredCategories: availableCategories.slice(0, 3), preferredMode: "Online", canJoinTeam: true, availableTeamMembers: 1, budgetConfirmed: true, teamConfirmed: true });

  if (!hydrated) return <div className="page-stack page-compact profile-page"><PageHeading title="Profil"/><p role="status" className="small-muted">Memuat profil...</p></div>;

  return <div data-jk-journey-ready="/profile" className="page-stack page-compact profile-page"><PageHeading title="Profil" description="Sesuaikan pilihan lomba dan pemeriksaan syarat dengan profilmu."/>
    <form data-jk-monitor="profile_saved" onSubmit={save} className="profile-layout">
      <div className="profile-form-column">
        <section className="panel form-section"><div className="form-section-heading"><h2>Pendidikan</h2></div>
          <div className="form-grid"><label>Jenjang pendidikan <select value={draft.educationLevel} onChange={(e) => update("educationLevel", e.target.value as Level | "")}><option value="">Pilih jenjang</option><option value="SMA">SMA atau sederajat</option><option value="D3">Diploma (D3)</option><option value="D4">Sarjana Terapan (D4)</option><option value="S1">Sarjana (S1)</option><option value="S2">Magister (S2)</option><option value="Umum">Umum</option></select></label><label>Program studi <input value={draft.studyProgram} onChange={(e) => update("studyProgram", e.target.value)} placeholder="Contoh: Teknik Elektro"/></label><label className="span-two">Wilayah <input value={draft.region} onChange={(e) => update("region", e.target.value)} placeholder="Contoh: Kalimantan Selatan"/><small>Opsional, untuk ketentuan wilayah.</small></label></div>
        </section>
        <section className="panel form-section"><div className="form-section-heading"><div><h2>Minat dan pilihan lomba</h2><p>Minat dan format membantu mengurutkan pilihan lomba.</p></div></div>
          <div className="form-label-block"><strong>Bidang yang diminati</strong></div><div className="choice-chip-grid">{availableCategories.map((item) => <button type="button" key={item} className={`choice-chip ${draft.preferredCategories.includes(item) ? "selected" : ""}`} aria-pressed={draft.preferredCategories.includes(item)} onClick={() => toggleCategory(item)}>{draft.preferredCategories.includes(item) && <Icon name="check" size={13}/>}{item}</button>)}</div>{availableCategories.length === 0 && <p>{catalogMode === "unavailable" ? "Bidang belum dapat dimuat. Coba lagi nanti." : "Belum ada bidang lomba yang tersedia."}</p>}
          <div className="form-grid spaced"><label>Format pelaksanaan <select value={draft.preferredMode} onChange={(e) => update("preferredMode", e.target.value as DeliveryMode | "")}><option value="">Tidak ada pilihan khusus</option><option value="Online">{filterLabel(filterLabels,"mode","Online")}</option><option value="Offline">{filterLabel(filterLabels,"mode","Offline")}</option><option value="Hybrid">{filterLabel(filterLabels,"mode","Hybrid")}</option></select></label><label>Batas biaya pendaftaran <select value={hasBudgetAnswer(draft) ? draft.budget : ""} onChange={(e) => editDraft((current) => ({ ...current, budget: e.target.value === "" ? 0 : Number(e.target.value), budgetConfirmed: e.target.value !== "" }))}><option value="">Belum ditentukan</option><option value={0}>Rp0 (gratis saja)</option><option value={50000}>Maks. Rp50.000</option><option value={100000}>Maks. Rp100.000</option><option value={250000}>Maks. Rp250.000</option><option value={500000}>Maks. Rp500.000</option><option value={1000000}>Maks. Rp1.000.000</option><option value={999999999}>Semua biaya</option></select></label></div>
        </section>
        <section className="panel form-section"><div className="form-section-heading"><h2>Kesiapan tim</h2></div>
          <fieldset className="team-willingness"><legend>Bersedia mengikuti lomba tim?</legend><div className="team-choices">
            <label className={`team-choice ${hasTeamAnswer(draft) && draft.canJoinTeam ? "selected" : ""}`}><input type="radio" name="team-willingness" value="yes" checked={hasTeamAnswer(draft) && draft.canJoinTeam} onChange={() => editDraft((current) => ({ ...current, canJoinTeam: true, teamConfirmed: true }))}/>Bersedia</label>
            <label className={`team-choice ${hasTeamAnswer(draft) && !draft.canJoinTeam ? "selected" : ""}`}><input type="radio" name="team-willingness" value="no" checked={hasTeamAnswer(draft) && !draft.canJoinTeam} onChange={() => editDraft((current) => ({ ...current, canJoinTeam: false, teamConfirmed: true }))}/>Tidak bersedia</label>
          </div></fieldset>
          <div className="team-answer-status">{hasTeamAnswer(draft) ? <button type="button" className="text-button" onClick={() => editDraft((current) => ({ ...current, teamConfirmed: false, canJoinTeam: true, availableTeamMembers: 1 }))}>Kosongkan pilihan</button> : <span>Belum ditentukan</span>}</div>
          {hasTeamAnswer(draft) && draft.canJoinTeam && <label className="team-size-field">Jumlah anggota tim saat ini <select value={draft.availableTeamMembers} onChange={(e) => update("availableTeamMembers", Number(e.target.value))}><option value={1}>1 — Saya sendiri</option><option value={2}>2 orang</option><option value={3}>3 orang</option><option value={4}>4 orang</option><option value={5}>5 orang</option></select><small>Termasuk dirimu.</small></label>}
        </section>
      </div>
      <aside className="profile-side-column"><section className="panel profile-summary-card"><div className="profile-summary-icon"><Icon name="target" size={22}/></div><div className="eyebrow">Ringkasan profil</div><h3>{draft.educationLevel || "Jenjang belum diisi"}</h3><p>{draft.studyProgram || "Tambahkan program studi"}</p><div className="profile-summary-line"/><div className="summary-stat"><span>Bidang diminati</span><strong>{draft.preferredCategories.length} dipilih</strong></div><div className="summary-stat"><span>Batas biaya</span><strong>{!hasBudgetAnswer(draft) ? "Belum ditentukan" : draft.budget >= 999999999 ? "Tidak dibatasi" : `Rp${draft.budget.toLocaleString("id-ID")}`}</strong></div><div className="summary-stat"><span>Kesiapan tim</span><strong>{!hasTeamAnswer(draft) ? "Belum ditentukan" : draft.canJoinTeam ? `${draft.availableTeamMembers} orang` : "Tidak bersedia"}</strong></div><div className="privacy-note"><Icon name="shield" size={15}/><p>Profil disimpan di browser ini.</p></div><Button type="submit" className="full-button">Simpan Profil <Icon name="check" size={15}/></Button>{saved && <div className="saved-feedback" role="status"><Icon name="checkCircle" size={14}/> Profil tersimpan.</div>}</section>
        <div className="profile-quick-actions"><button type="button" onClick={useDemoProfile}><Icon name="user" size={14}/> Isi contoh profil</button><button type="button" onClick={() => { dirty.current = false; resetProfile(); setDraft(blank); setSaved(false); }}><Icon name="trash" size={14}/> Hapus profil</button></div></aside>
    </form>
  </div>;
}
