import {evidenceUsable,hasUnrepresentedD4,hasUnrepresentedCampusCondition,isPlaceholderSource} from "./opportunity-evidence";
import type { Competition, EligibilityCheck, EligibilityResult, UserProfile } from "./types";
import { hasBudgetAnswer, hasTeamAnswer } from "./profile-context";
import { calendarDaysUntilWib, parseCalendarDay } from "./editorial/opportunity-deadline";

function programMatches(program: string, rule: string, allowedPrograms: string[] = []) {
  if (rule === "all") return true;
  if (rule !== "programs" || allowedPrograms.length===0) return false;
  const normalize = (s:string) => s.toLowerCase().trim().replace(/\s+/g," ");
  return allowedPrograms.some(allowed => normalize(allowed) === normalize(program));
}

export function assessEligibility(competition: Competition, profile: UserProfile): EligibilityResult {
  const checks: EligibilityCheck[] = competition.requirements.map((requirement) => {
    const { field, rule } = requirement;
    if (isPlaceholderSource(requirement.evidence.sourceUrl)) return {requirement,state:"unknown",explanation:""};
    if (!evidenceUsable(requirement.evidence)) return {requirement,state:"unknown",explanation:""};
    if (rule === "unknown") return {requirement,state:"unknown",explanation:"Ketentuan belum dapat disimpulkan."};
    if (rule === "manual") return {requirement,state:"unknown",explanation:""};


    if (field === "educationLevel" && rule==="levels") {
      if (hasUnrepresentedD4(competition.level,requirement.evidence.excerpt||"")) return {requirement,state:"unknown",explanation:"Daftar jenjang belum mencakup D4 yang disebut dalam kutipan. Perlu koreksi redaksi."};
      if (!profile.educationLevel || profile.educationLevel==="Umum") return { requirement, state: "unknown", explanation: "" };
      const allowed = competition.level;
      if (!allowed.length) return { requirement, state:"unknown", explanation:"Jenjang yang diterima belum dinyatakan dalam sumber." };
      if (allowed.includes("Umum")) return {requirement,state:"unknown",explanation:"Cakupan jenjang umum perlu diperiksa pada panduan."};
      const matched = allowed.includes(profile.educationLevel) && profile.educationLevel!=="Mahasiswa";
      if (!matched && ((allowed.includes("Mahasiswa") && ["D3","D4","S1","S2","Mahasiswa"].includes(profile.educationLevel)) || profile.educationLevel==="Mahasiswa")) return {requirement,state:"unknown",explanation:"Sumber tidak merinci seluruh jenjang mahasiswa. Cocokkan dengan panduan."};
      return {
        requirement,
        state: matched ? "match" : "mismatch",
        explanation: matched ? "" : `Profilmu: ${profile.educationLevel}.`,
      };
    }

    if (field === "studyProgram" && (rule==="all"||rule==="programs")) {
      if (rule === "all") return { requirement, state: "match", explanation: "" };
      if (!profile.studyProgram.trim()) return { requirement, state: "unknown", explanation: "" };
      if(competition.verificationStatus==="sample" && rule==="programs" && !requirement.allowedPrograms?.length) {
        const match=["teknik","informatika","komputer","sistem informasi","teknologi","rekayasa"].some(w=>profile.studyProgram.toLowerCase().includes(w));
        return {requirement,state:match?"match":"unknown",explanation:match?"Program studi berkaitan dengan bidang dalam contoh.":"Periksa kesetaraan nama program studi."};
      }
      if (rule === "programs" && !requirement.allowedPrograms?.length) return { requirement, state:"unknown", explanation:"Daftar program studi yang diterima belum diinput redaksi." };
      const matched = programMatches(profile.studyProgram, rule, requirement.allowedPrograms);
      return {
        requirement,
        state: matched ? "match" : "unknown",
        explanation: matched ? "" : `Periksa kesetaraan prodi ${profile.studyProgram} dengan daftar panitia.`,
      };
    }

    if (field === "teamSize" && (rule==="individual"||rule==="team")) {
      if (competition.participation==="Individu atau Tim" && rule==="team" && (!hasTeamAnswer(profile) || !profile.canJoinTeam)) return {requirement,state:"match",explanation:"Peserta dapat mendaftar sendiri. Batas anggota berlaku jika mengikuti jalur tim."};
      if (rule === "individual" && competition.participation==="Tim" || rule==="team"&&competition.participation==="Individu") return {requirement,state:"unknown",explanation:"Bentuk peserta perlu dikoreksi redaksi."};
      if (rule === "individual") return { requirement, state: "match", explanation: "Kompetisi menerima pendaftaran individu." };
      if (competition.verificationStatus==="sample" && competition.participation === "Individu atau Tim" && competition.minTeamSize === 1) {
        return { requirement, state: "match", explanation: "Kompetisi menerima peserta individu; periksa jumlah anggota jika mendaftar sebagai tim." };
      }
      if (!hasTeamAnswer(profile)) return { requirement, state: "unknown", explanation: "" };
      if (!profile.canJoinTeam && competition.participation === "Tim") {
        return { requirement, state: "preference-conflict", explanation: "Kamu belum dapat membentuk atau bergabung dengan tim." };
      }
      if (rule === "team" && competition.minTeamSize && profile.availableTeamMembers < competition.minTeamSize) {
        return { requirement, state: "preference-conflict", explanation: `Butuh ${competition.minTeamSize-profile.availableTeamMembers} anggota tambahan.` };
      }
      if (rule === "team" && competition.maxTeamSize!==null && profile.availableTeamMembers > competition.maxTeamSize) {
        return { requirement, state: "preference-conflict", explanation: `Tim saat ini ${profile.availableTeamMembers} orang; kurangi ${profile.availableTeamMembers-competition.maxTeamSize} anggota.` };
      }
      if(rule==="team"&&(competition.minTeamSize===null||competition.maxTeamSize===null)) {
        const min=competition.minTeamSize,max=competition.maxTeamSize;
        const explanation=min===null&&max===null?"Batas anggota tim belum diketahui.":min===null?`Jumlah tim tidak melebihi maksimum ${max} orang; batas minimum belum tercatat.`:`Jumlah tim memenuhi minimum ${min} orang; batas maksimum belum tercatat.`;
        return {requirement,state:"unknown",explanation};
      }
      if(hasUnrepresentedCampusCondition(competition,requirement)) return {requirement,state:"unknown",explanation:"Jumlah tim sesuai; asal kampus perlu diperiksa terpisah."};
      return { requirement, state: "match", explanation: "" };
    }

    if (field === "fee" && (rule==="free"||rule==="paid")) {
      if (rule==="free"&&competition.feeStatus!=="Gratis"||rule==="paid"&&competition.feeStatus!=="Berbayar") return {requirement,state:"unknown",explanation:"Data biaya perlu dikoreksi redaksi."};
      if (competition.feeStatus === "Belum diketahui") return { requirement, state: "unknown", explanation: "Biaya pendaftaran belum tercantum secara jelas." };
      if (competition.feeStatus === "Berbayar" && competition.feeAmount===null) return { requirement, state: "unknown", explanation: "Biaya berbayar tetapi nominal belum diumumkan. Tidak bisa dibandingkan dengan anggaran." };
      if (competition.feeStatus === "Berbayar" && (competition.feeCurrency || (competition.verificationStatus==="sample"?"IDR":""))!=="IDR") return { requirement, state: "unknown", explanation: "Biaya memakai mata uang selain IDR. Kecocokan anggaran belum bisa dihitung tanpa kurs dan satuan yang pasti." };
      if (competition.feeStatus === "Berbayar" && (competition.feeUnit || (competition.verificationStatus==="sample"?"Per orang":""))!=="Per orang") return { requirement, state:"unknown", explanation:"Satuan atau pembagian biaya belum dapat dibandingkan dengan anggaran pribadi." };
      if (competition.feeStatus === "Berbayar" && !hasBudgetAnswer(profile)) return { requirement, state: "unknown", explanation: "" };
      if (competition.feeAmount !== null && competition.feeAmount > profile.budget) {
        return { requirement, state: "preference-conflict", explanation: `Anggaranmu: ${formatCurrency(profile.budget)}.` };
      }
      return { requirement, state: "match", explanation: "" };
    }

    return { requirement, state: "unknown", explanation: "Ketentuan ini harus dicek manual bersama informasi dari penyelenggara; profil belum menyediakan data untuk memastikannya." };
  });

  const matched = checks.filter((check) => check.state === "match").length;
  const mismatched = checks.filter((check) => check.state === "mismatch").length;
  const unknown = checks.filter((check) => check.state === "unknown").length;
  const incompleteProfile = !profile.educationLevel || profile.educationLevel==="Umum";
  const hasUnknown = unknown > 0 || incompleteProfile || checks.length===0;
  const hasPreferenceConflict = checks.some((check) => check.state === "preference-conflict");

  let state: EligibilityResult["state"] = "eligible";
  let summary = "Ketentuan yang dapat diperiksa sesuai dengan profilmu.";
  if (mismatched > 0) {
    state = "not-eligible";
    summary = "Ada ketentuan yang tidak sesuai dengan profilmu.";
  } else if (hasUnknown) {
    state = incompleteProfile && matched === 0 ? "incomplete" : "needs-review";
    summary = "Sebagian ketentuan belum dapat dinilai otomatis.";
  } else if (hasPreferenceConflict) {
    state = "needs-review";
    summary = "Ada hal terkait biaya atau kesiapan yang perlu diperhatikan.";
  }

  return { state, checks, matched, unknown, mismatched, summary };
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

export function daysUntil(date: string, now: Date = new Date()) {
  return calendarDaysUntilWib(date, now) ?? -1;
}

export function formatDate(date: string) {
  const target = parseCalendarDay(date);
  return target ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(target) : "Belum diketahui";
}

/** Only summary cards abbreviate a deadline within the next 365 calendar days. */
export function formatCardDeadline(date: string, now: Date = new Date()) {
  const target = parseCalendarDay(date);
  const days = calendarDaysUntilWib(date, now);
  if (!target || days === null) return "Belum diketahui";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", ...(days >= 0 && days <= 365 ? {} : { year: "numeric" as const }), timeZone: "UTC" }).format(target);
}

export function formatCompetitionFee(c: Pick<Competition,"feeStatus"|"feeAmount"|"feeCurrency"|"feeUnit"|"feeNote">):string {
  if (c.feeStatus==="Gratis") return c.feeNote?.trim()?"Gratis (pendaftaran)":"Gratis";
  if (c.feeStatus==="Belum diketahui") return "Biaya belum diketahui";
  if (c.feeAmount===null) return "Berbayar · nominal belum diumumkan";
  let result:string;
  if (!c.feeCurrency || c.feeCurrency==="IDR") result=formatCurrency(c.feeAmount);
  else if (c.feeCurrency==="USD") result=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(c.feeAmount);
  else result=`${c.feeAmount.toLocaleString("id-ID")} (mata uang lain)`;
  return c.feeUnit && c.feeUnit!=="Belum disebutkan" ? `${result} / ${c.feeUnit.toLowerCase().replace(/^per /,"")}`:result;
}
