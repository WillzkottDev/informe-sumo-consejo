import { sql } from "drizzle-orm";
import type { CouncilField } from "@/lib/stake-council";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const members = sqliteTable(
  "members",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    authUserId: text("auth_user_id"),
    email: text("email").notNull(),
    username: text("username").notNull().default(""),
    passwordHash: text("password_hash").notNull().default(""),
    passwordSalt: text("password_salt").notNull().default(""),
    displayName: text("display_name").notNull(),
    role: text("role").notNull().default("leader"),
    reportScope: text("report_scope").notNull().default("high_council"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("idx_members_email").on(table.email),
    uniqueIndex("idx_members_username").on(table.username),
    uniqueIndex("idx_members_auth_user_id").on(table.authUserId),
  ],
);

export const wards = sqliteTable(
  "wards",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [uniqueIndex("idx_wards_name").on(table.name)],
);

export const memberWards = sqliteTable(
  "member_wards",
  {
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    wardId: integer("ward_id")
      .notNull()
      .references(() => wards.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.memberId, table.wardId] }),
    index("idx_member_wards_ward_id").on(table.wardId),
  ],
);

export const reports = sqliteTable(
  "reports",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    wardId: integer("ward_id")
      .notNull()
      .references(() => wards.id, { onDelete: "cascade" }),
    weekStart: text("week_start").notNull(),
    status: text("status").notNull().default("draft"),
    sacramentalObservation: text("sacramental_observation").notNull().default(""),
    punctualityState: text("punctuality_state").notNull().default(""),
    punctualityNote: text("punctuality_note").notNull().default(""),
    wardCouncilObservation: text("ward_council_observation").notNull().default(""),
    followupState: text("followup_state").notNull().default(""),
    followupNote: text("followup_note").notNull().default(""),
    missionaryObservation: text("missionary_observation").notNull().default(""),
    otherObservation: text("other_observation").notNull().default(""),
    scheduleState: text("schedule_state").notNull().default(""),
    scheduleNote: text("schedule_note").notNull().default(""),
    reporterMemberId: integer("reporter_member_id").references(() => members.id),
    reporterName: text("reporter_name").notNull().default(""),
    submittedAt: text("submitted_at"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("idx_reports_ward_week").on(table.wardId, table.weekStart),
    index("idx_reports_week_status").on(table.weekStart, table.status),
    index("idx_reports_reporter").on(table.reporterMemberId),
  ],
);

export const organizationReports = sqliteTable(
  "organization_reports",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    wardId: integer("ward_id").notNull().references(() => wards.id, { onDelete: "cascade" }),
    monthStart: text("month_start").notNull(),
    organization: text("organization").notNull(),
    observation: text("observation").notNull().default(""),
    approvalStatus: text("approval_status").notNull().default("pending"),
    approvedAt: text("approved_at"),
    approvedByMemberId: integer("approved_by_member_id").references(() => members.id),
    reporterMemberId: integer("reporter_member_id").references(() => members.id),
    reporterName: text("reporter_name").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("idx_org_reports_ward_month_org").on(table.wardId, table.monthStart, table.organization),
    index("idx_org_reports_month").on(table.monthStart),
    index("idx_org_reports_approval").on(table.approvalStatus, table.wardId),
  ],
);

// One independent contribution per organization and month. It never reserves a ward.
export const generalComments = sqliteTable(
  "organization_general_comments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    monthStart: text("month_start").notNull(),
    organization: text("organization").notNull(),
    observation: text("observation").notNull(),
    approvalStatus: text("approval_status", { enum: ["pending", "approved"] }).notNull().default("pending"),
    approvedAt: text("approved_at"),
    approvedByMemberId: integer("approved_by_member_id").references(() => members.id),
    reporterMemberId: integer("reporter_member_id").notNull().references(() => members.id),
    reporterName: text("reporter_name").notNull(),
    updatedAt: text("updated_at").notNull(),
    revision: text("revision").notNull(),
  },
  (table) => [
    uniqueIndex("idx_general_org_month").on(table.organization, table.monthStart),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("idx_sessions_token_hash").on(table.tokenHash),
    index("idx_sessions_member_id").on(table.memberId),
  ],
);

export const presidencyMessages = sqliteTable(
  "presidency_messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    authorId: integer("author_id").notNull().references(() => members.id),
    requestKey: text("request_key").notNull(),
    authorName: text("author_name").notNull(),
    scope: text("scope").notNull(),
    monthStart: text("month_start").notNull(),
    topic: text("topic", { enum: ["comment", "focus", "request"] }).notNull(),
    body: text("body").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_presidency_sender_request").on(table.authorId, table.requestKey),
    index("idx_presidency_month").on(table.monthStart, table.id),
    index("idx_presidency_sender_month").on(table.authorId, table.monthStart),
  ],
);

// A note keeps the selected wording and its origin as they were when highlighted.
export const councilNotes = sqliteTable(
  "council_notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sourceType: text("source_type", { enum: ["message", "organization", "general", "high_council"] }).notNull(),
    sourceId: integer("source_id").notNull(),
    sourceField: text("source_field").notNull(),
    scope: text("scope").notNull(),
    authorName: text("author_name").notNull(),
    wardName: text("ward_name").notNull(),
    sourceLabel: text("source_label").notNull(),
    monthStart: text("month_start").notNull(),
    excerpt: text("excerpt").notNull(),
    createdBy: integer("created_by").notNull().references(() => members.id),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_council_note_excerpt").on(table.sourceType, table.sourceId, table.sourceField, table.excerpt),
    index("idx_council_note_month").on(table.monthStart, table.id),
  ],
);

export const councilCommentPublications = sqliteTable(
  "council_comment_publications",
  {
    reportId: integer("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
    field: text("field").$type<CouncilField>().notNull(),
    approvedText: text("approved_text").notNull(),
    approvedAt: text("approved_at").notNull(),
    approvedBy: integer("approved_by").notNull().references(() => members.id),
  },
  (table) => [primaryKey({ columns: [table.reportId, table.field] })],
);
