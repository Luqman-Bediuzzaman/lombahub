import { Icon } from "@/components/icons";

const steps = [
  { icon: "search", title: "Temukan", description: "Cari lomba sesuai bidang dan minatmu." },
  { icon: "file", title: "Periksa", description: "Baca syarat peserta dan sumber resminya." },
  { icon: "scale", title: "Pilih", description: "Bandingkan biaya, tenggat, dan ketentuan peserta." },
  { icon: "clipboard", title: "Siapkan", description: "Simpan lomba dan catat persiapanmu." },
] as const;

export function ParticipationSteps() {
  return (
    <ol className="participation-steps" aria-label="Langkah mengikuti lomba">
      {steps.map((step) => (
        <li className="participation-step" key={step.title}>
          <span className="participation-step-icon" aria-hidden="true"><Icon name={step.icon} size={19}/></span>
          <div><h3>{step.title}</h3><p>{step.description}</p></div>
        </li>
      ))}
    </ol>
  );
}
