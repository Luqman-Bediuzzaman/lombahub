// Types for the additive V5.1 migration in achievement/supabase.sql.
// Keep table columns and RPC argument names synchronized with that migration.
import type { Form, Kind, Settings } from './model';

type Timestamp = string | null;
type Answers = Record<string, string | string[]>;
type Table<Row, Required extends keyof Row, Generated extends keyof Row = never> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required | Generated>> & { [K in Generated]?: never };
  Update: Partial<Omit<Row, Generated>> & { [K in Generated]?: never };
  Relationships: [];
};
type PartnerRow = { id:string; name:string; active:boolean; session_days:number|null; device_limit:number|null; quota:number; created_at:Timestamp };
type InviteRow = { id:string; partner_id:string; token_hash:string; expires_at:Timestamp; max_uses:number|null; uses:number; revoked:boolean; created_at:Timestamp };
type SessionRow = { id:string; partner_id:string; token_hash:string; expires_at:Timestamp; revoked:boolean; agent:string; created_at:Timestamp; last_seen:Timestamp };
type VersionRow = { id:string; kind:Kind; form:Form; created_at:Timestamp };
type SubmissionRow = { id:string; reference_code:string; kind:Kind; partner_id:string|null; session_id:string|null; owner_hash:string; partner_name:string|null; version_id:string; form:Form; answers:Answers; consent:string; ip:string|null; agent:string|null; created_at:Timestamp; read_at:Timestamp; status:string; notes:string; search_text:string|null };
type FileRow = { id:string; draft_id:string; owner_hash:string; kind:string; version_id:string; field_id:string; path:string; name:string; ext:string; mime:string; bytes:number; submission_id:string|null; created_at:Timestamp };
type RPC<Args, Returns> = { Args: Args; Returns: Returns };

export type AchievementDatabase = {
  public: {
    Tables: {
      jk_achievement_settings: Table<{id:number; data:Partial<Settings>}, 'id'|'data'>;
      jk_achievement_partners: Table<PartnerRow, 'id'|'name'>;
      jk_achievement_invites: Table<InviteRow, 'id'|'partner_id'|'token_hash'>;
      jk_achievement_sessions: Table<SessionRow, 'id'|'partner_id'|'token_hash'>;
      jk_achievement_versions: Table<VersionRow, 'id'|'kind'|'form'>;
      jk_achievement_forms: Table<{kind:Kind;version_id:string}, 'kind'|'version_id'>;
      jk_achievement_form_drafts: Table<{kind:Kind;form:Form;updated_at:string}, 'kind'|'form'>;
      jk_achievement_submissions: Table<SubmissionRow, 'id'|'kind'|'owner_hash'|'version_id'|'form'|'answers'|'consent', 'search_text'|'reference_code'>;
      jk_achievement_files: Table<FileRow, 'id'|'draft_id'|'owner_hash'|'kind'|'version_id'|'field_id'|'path'|'name'|'ext'|'mime'|'bytes'>;
      jk_achievement_limits: Table<{key:string;n:number;expires_at:string}, 'key'|'n'|'expires_at'>;
      jk_achievement_logs: Table<{id:number;submission_id:string|null;action:string;created_at:Timestamp}, 'action', 'id'>;
    };
    Views: {};
    Functions: {
      jk_achievement_rate: RPC<{p_key:string;p_max:number;p_seconds:number},boolean>;
      jk_achievement_activate: RPC<{p_hash:string;p_session:string;p_secret:string;p_agent:string},boolean>;
      jk_achievement_partner_disable: RPC<{p_id:string},undefined>;
      jk_achievement_publish: RPC<{p_id:string;p_kind:Kind;p_form:Form},undefined>;
      jk_achievement_reserve: RPC<{p_id:string;p_draft:string;p_owner:string;p_kind:Kind;p_version:string;p_field:string;p_path:string;p_name:string;p_ext:string;p_mime:string;p_bytes:number;p_max_files:number;p_budget:number;p_session:string|null},boolean>;
      jk_achievement_submit: RPC<{p_id:string;p_kind:Kind;p_owner:string;p_session:string|null;p_version:string;p_answers:Answers;p_consent:string;p_ip:string|null;p_agent:string;p_files:string[]},boolean>;
    };
    Enums: {};
    CompositeTypes: {};
  };
};
export type AchievementTableName = keyof AchievementDatabase['public']['Tables'] extends `jk_achievement_${infer Name}` ? Name : never;
