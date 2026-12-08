/** TypeScript mirrors of the backend Pydantic schemas (app/schemas). */

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Program {
  id: string;
  owner_id: string;
  name: string;
  platform: string | null;
  description: string | null;
  policy_url: string | null;
  is_active: boolean;
  target_count: number;
  created_at: string;
  updated_at: string;
}

export type TargetType = "domain" | "wildcard" | "ip" | "url";

export interface Target {
  id: string;
  program_id: string;
  value: string;
  type: TargetType;
  in_scope: boolean;
  notes: string | null;
  created_at: string;
}

export type JobType = "subdomain_enum" | "http_probe" | "crawl" | "vuln_scan" | "port_scan" | "content_discovery" | "full_recon";
export type JobStatus = "queued" | "running" | "success" | "failed" | "cancelled";

export interface Job {
  id: string;
  target_id: string;
  job_type: JobType;
  status: JobStatus;
  celery_task_id: string | null;
  started_at: string | null;
  finished_at: string | null;
  error_message: string | null;
  created_at: string;
}

export type FindingType = "subdomain" | "live_host" | "endpoint" | "vulnerability";
export type Severity = "info" | "low" | "medium" | "high" | "critical";

export interface Finding {
  id: string;
  job_id: string;
  finding_type: FindingType;
  severity: Severity;
  title: string;
  matched_at: string;
  description: string | null;
  tool: string;
  status: FindingStatus;
  metadata_json: Record<string, unknown>;
  is_new: boolean;
  notes: string | null;
  created_at: string;
}

export interface SeverityBreakdown {
  info: number;
  low: number;
  medium: number;
  high: number;
  critical: number;
}

export interface DashboardStats {
  total_programs: number;
  total_targets: number;
  total_jobs: number;
  jobs_running: number;
  total_findings: number;
  severity_breakdown: SeverityBreakdown;
  recent_findings: Finding[];
}

export interface RepeaterRequestRecord {
  id: string;
  target_id: string;
  method: string;
  url: string;
  request_headers: Record<string, string>;
  request_body: string | null;
  response_status: number | null;
  response_headers: Record<string, string>;
  response_body: string | null;
  response_time_ms: number | null;
  error_message: string | null;
  created_at: string;
}

export interface IntruderResult {
  id: string;
  batch_id: string | null;
  payload_value: string | null;
  method: string;
  url: string;
  response_status: number | null;
  response_body: string | null;
  response_time_ms: number | null;
  error_message: string | null;
  created_at: string;
}

export interface IntruderResult {
  id: string;
  batch_id: string | null;
  payload_value: string | null;
  method: string;
  url: string;
  response_status: number | null;
  response_body: string | null;
  response_time_ms: number | null;
  error_message: string | null;
  created_at: string;
}

export type AttackType = "sniper" | "battering_ram" | "pitchfork" | "cluster_bomb";

export interface IntruderPosition {
  position: number;
  base_value: string;
  payloads: string[];
}

export interface BugcrowdStatus {
  connected: boolean;
  connected_at: string | null;
}

export interface BugcrowdImportResult {
  programs_found: number;
  programs_imported: number;
  targets_imported: number;
  skipped_existing: number;
}

export interface BugcrowdSubmission {
  id: string;
  title: string;
  status: string;
  severity: string | null;
  program_name: string | null;
  submitted_at: string | null;
}

export type FindingStatus = "new" | "triaged" | "reported" | "resolved" | "false_positive";

export type FindingStatus = "new" | "triaged" | "reported" | "resolved" | "false_positive";

export interface BulkProbeRequest {
  target_id: string;
  hosts: string[];
}

export interface ProfileUpdate {
  full_name: string | null;
}

export interface PasswordChangeRequest {
  current_password: string;
  new_password: string;
}
