export type IssueStatus = "backlog" | "todo" | "in_progress" | "in_review" | "done";
export type IssuePriority = "urgent" | "high" | "medium" | "low";

export interface Issue {
  id: number;
  identifier: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee: string;
  labels: string[];
  cycle: string;
  created_at: string;
  updated_at: string;
  comment_count?: number;
}

export interface IssueComment {
  id: number;
  issue_id: number;
  author: string;
  body: string;
  created_at: string;
}

export type DeploymentStatus = "ready" | "building" | "failed" | "rolled_back";
export type DeploymentEnvironment = "production" | "preview";

export interface Deployment {
  id: string;
  environment: DeploymentEnvironment;
  branch: string;
  commit_sha: string;
  commit_message: string;
  author: string;
  status: DeploymentStatus;
  is_current_prod: boolean;
  duration_ms: number;
  region: string;
  build_logs: string;
  created_at: string;
}

export interface RequestLog {
  id: number;
  trace_id: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  status_code: number;
  latency_ms: number;
  region: string;
  client_ip: string;
  request_headers: string;
  request_body: string;
  response_body: string;
  created_at: string;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  environment: "live" | "test";
  last_used_at: string | null;
  created_at: string;
}

export interface WebhookEndpoint {
  id: string;
  url: string;
  description: string;
  events: string[];
  active: boolean;
  last_status: number | null;
  last_delivery_at: string | null;
  created_at: string;
}

export interface EnvVar {
  id: string;
  key: string;
  value: string;
  environment: "production" | "preview" | "development";
  updated_at: string;
}

export interface WorkspaceSettings {
  id: number;
  name: string;
  slug: string;
  primary_region: string;
  retention_days: number;
  strict_audit: boolean;
  updated_at: string;
}
