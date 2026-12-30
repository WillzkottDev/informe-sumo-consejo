/// <reference types="vite/client" />
import { and, desc, eq, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { generalComments as comments, type members } from "@/db/schema";
import { PortalError, requireAdmin } from "@/lib/portal-access";
import { splitProfile, TEXT_LIMIT, type OrganizationScope } from "@/lib/stake-council";
import migration from "@/drizzle/0007_comentario_transversal.sql?raw";

type Member = typeof members.$inferSelect;
type Database = ReturnType<typeof getDb>;
type Input = Record<string, unknown>;

// Existing installations can keep reading their v5 data until the first
// authorized save. Both statements are additive and safe for concurrent saves.
let ready = false;
async function hasStorage(db: Database, create = false) {
  if (ready) return true;
  if (create) {
    const statements = migration.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
    await db.$client.batch(statements.map((s) => db.$client.prepare(s)));
  } else {
    const index = await db.get(sql`SELECT 1 FROM sqlite_master
      WHERE type = 'index' AND name = 'idx_general_org_month' AND tbl_name = 'organization_general_comments'`);
    if (!index) return false;
  }
  ready = true;
  return true;
}

export async function readGeneralComments(
  db: Database, member: Member, activeOrg: OrganizationScope | null, hasWards: boolean,
) {
  const admin = member.role === "admin";
  if ((!admin && !hasWards) || !(await hasStorage(db))) return { rows: [], occupied: [] };
  const rows = await db.select({
    id: comments.id, organization: comments.organization, monthStart: comments.monthStart,
    observation: comments.observation, reporterName: comments.reporterName,
    reporterMemberId: comments.reporterMemberId, approvalStatus: comments.approvalStatus,
    approvedAt: comments.approvedAt, updatedAt: comments.updatedAt, revision: comments.revision,
  }).from(comments).where(admin ? undefined : or(
    eq(comments.approvalStatus, "approved"),
    activeOrg ? and(eq(comments.organization, activeOrg), eq(comments.reporterMemberId, member.id)) : undefined,
  )).orderBy(desc(comments.monthStart), desc(comments.updatedAt));
  // Never send another reporter's pending text or identity to a non-admin.
  const occupied = !admin && activeOrg ? await db.select({ month: comments.monthStart }).from(comments)
    .where(and(eq(comments.organization, activeOrg), eq(comments.approvalStatus, "pending"),
      ne(comments.reporterMemberId, member.id))) : [];
  return {
    rows: rows.map((row) => ({ ...row, wardId: null, wardName: "Todos los barrios" })),
    occupied: occupied.map(({ month }) => month),
  };
}

function commentText(value: unknown) {
  if (typeof value !== "string" || !value.trim() || value.length > TEXT_LIMIT) {
    throw new PortalError("Escribe un comentario de hasta 5.000 caracteres.");
  }
  return value.trim();
}

function conflict(): never {
  throw new PortalError("El comentario transversal cambió. Revisa la versión guardada antes de continuar.", 409);
}

function expectedRevision(payload: Input) {
  if (typeof payload.revision !== "string" || !payload.revision) conflict();
  return payload.revision;
}

export async function writeGeneralComment(db: Database, member: Member, payload: Input) {
  const admin = member.role === "admin";
  const removing = payload.action === "delete_general_comment";
  const reviewing = payload.action === "review_general_comment";
  const now = new Date().toISOString();
  if (reviewing || (admin && removing)) {
    requireAdmin(member);
    if (typeof payload.reportId !== "number" || !Number.isSafeInteger(payload.reportId) || payload.reportId <= 0) {
      throw new PortalError("El comentario no es válido.");
    }
    const match = and(eq(comments.id, payload.reportId), eq(comments.revision, expectedRevision(payload)));
    if (!(await hasStorage(db))) conflict();
    if (removing) {
      const [removed] = await db.delete(comments).where(match).returning({ id: comments.id });
      if (!removed) conflict();
    } else {
      const approve = payload.approvalStatus === "approved";
      if (!approve && payload.approvalStatus !== "pending") throw new PortalError("Estado de revisión no válido.");
      const [updated] = await db.update(comments).set({
        observation: commentText(payload.observation), approvalStatus: approve ? "approved" : "pending",
        approvedAt: approve ? now : null, approvedByMemberId: approve ? member.id : null,
        revision: crypto.randomUUID(), updatedAt: now,
      }).where(match).returning({ id: comments.id });
      if (!updated) conflict();
    }
    return Response.json({ ok: true });
  }

  const profile = splitProfile(member.reportScope);
  const org = profile.organizations.find((key) => key === payload.organization);
  if (member.role !== "leader" || profile.organizationCouncillor || !org) {
    throw new PortalError("Solo el informante de la organización puede escribir este comentario.", 403);
  }
  const month = payload.monthStart;
  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])-01$/.test(month)) {
    throw new PortalError("Selecciona un mes válido.");
  }
  const own = and(eq(comments.organization, org), eq(comments.monthStart, month), eq(comments.reporterMemberId, member.id));
  if (removing) {
    const version = expectedRevision(payload);
    if (!(await hasStorage(db))) conflict();
    const [deleted] = await db.delete(comments).where(and(own, eq(comments.revision, version))).returning({ id: comments.id });
    if (!deleted) conflict();
    return Response.json({ ok: true });
  }

  const observation = commentText(payload.observation);
  const changes = {
    observation, reporterName: member.displayName, updatedAt: now, revision: crypto.randomUUID(),
    approvalStatus: "pending" as const, approvedAt: null, approvedByMemberId: null,
  };
  const creating = payload.revision === null;
  const token = creating ? null : expectedRevision(payload);
  if (!(await hasStorage(db, creating))) conflict();
  const [saved] = token === null
    ? await db.insert(comments).values({ ...changes, monthStart: month, organization: org, reporterMemberId: member.id })
        .onConflictDoNothing({ target: [comments.organization, comments.monthStart] }).returning()
    : await db.update(comments).set(changes)
        .where(and(own, eq(comments.revision, token), ne(comments.observation, observation))).returning();
  // A repeat save of the same text (including a retry after a lost response)
  // must preserve the published version. Never recreate a deleted revision.
  const row = saved ?? (await db.select().from(comments).where(and(own, eq(comments.observation, observation))).limit(1))[0];
  if (!row) conflict();
  return Response.json({ generalComment: { ...row, wardId: null, wardName: "Todos los barrios" } });
}
