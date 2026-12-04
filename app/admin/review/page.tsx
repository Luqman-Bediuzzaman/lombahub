import Link from "next/link";
import { Icon } from "@/components/icons";
export default function Desk() {
 return <><h1>Ruang Pengelola</h1><p>Kelola informasi, evaluasi pengalaman, dan pantau penggunaan Jejakarsa.</p><div className="red-rooms">
 <Link href="/admin/review/cari-lomba"><Icon name="compass"/><h2>Cari Lomba</h2><p>Kelola sumber, draf, persyaratan, persiapan, dan publikasi lomba.</p><b>Buka editor <Icon name="arrow" size={16}/></b></Link>
 <Link href="/admin/review/kisah-juara"><Icon name="book"/><h2>Kisah Juara</h2><p>Tulis wawancara, periksa draf, dan terbitkan kisah.</p><b>Buka editor <Icon name="arrow" size={16}/></b></Link>
 <Link href="/admin/review/bagikan-prestasi"><Icon name="trophy"/><h2>Bagikan Prestasi</h2><p>Kelola pengajuan, formulir, dan akses mitra.</p><b>Buka kontribusi <Icon name="arrow" size={16}/></b></Link>
 <Link href="/admin/review/feedback"><Icon name="edit"/><h2>Survei Pengguna</h2><p>Atur survei dan pelajari pengalaman pengguna.</p><b>Buka survei <Icon name="arrow" size={16}/></b></Link>
 <Link href="/admin/review/monitoring"><Icon name="target"/><h2>Monitoring Pengguna</h2><p>Statistik kunjungan, penggunaan fitur, dan minat terhadap lomba.</p><b>Buka monitoring <Icon name="arrow" size={16}/></b></Link>
 </div></>;
}
