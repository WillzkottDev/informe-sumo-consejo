export const organizationLabels = {
  high_council: "Sumo Consejo",
  primary: "Primaria",
  relief_society: "Sociedad de Socorro",
  young_women: "Mujeres Jóvenes",
  young_men: "Hombres Jóvenes",
  jas: "Jóvenes Adultos Solteros (JAS)",
  single_adults: "Adultos Solteros (AS)",
  temple_family_history: "Templo e Historia Familiar",
  missionary_work: "Obra Misional",
  self_reliance: "Autosuficiencia",
  seminary: "Seminario",
  sunday_school: "Escuela Dominical",
} as const;

export type ReportScope = keyof typeof organizationLabels;
export type OrganizationScope = Exclude<ReportScope, "high_council">;

export const messageTopics = {
  comment: "Comentario",
  focus: "Enfoque",
  request: "Solicitud de apoyo",
} as const;
export type MessageTopic = keyof typeof messageTopics;

export const councilFields = {
  sacramentalObservation: "Reunión Sacramental",
  wardCouncilObservation: "Consejo de Barrio",
  missionaryObservation: "Obra Misional y Templo",
  otherObservation: "Otros enfoques",
  punctualityNote: "Puntualidad",
  followupNote: "Seguimiento de asignaciones",
  scheduleNote: "Horario dominical",
} as const;
export type CouncilField = keyof typeof councilFields;
export const councilFieldKeys = Object.keys(councilFields) as CouncilField[];

export type NoteSource =
  | { type: "message"; id: number; field: "body" }
  | { type: "organization" | "general"; id: number; field: "observation" }
  | { type: "high_council"; id: number; field: CouncilField };

// The unique monthly slot belongs to the organization or its assigned councillor.
export type ContributionKey = OrganizationScope | `sumo:${OrganizationScope}`;

export function contributionKey(org: OrganizationScope, council: boolean): ContributionKey {
  return council ? `sumo:${org}` : org;
}

export function scopeLabel(scope: string): string {
  if (scope.startsWith("sumo:")) return `${scopeLabel(scope.slice(5))} - Informe Sumo`;
  return Object.hasOwn(organizationLabels, scope)
    ? organizationLabels[scope as ReportScope]
    : scope;
}

export const TEXT_LIMIT = 5000;

export type PresidencyMessage = {
  id: number;
  authorName: string;
  scope: string;
  topic: MessageTopic;
  body: string;
  createdAt: string;
};

export type CouncilNote = {
  id: number;
  sourceType: NoteSource["type"];
  sourceId: number;
  sourceField: string;
  scope: string;
  authorName: string;
  wardName: string;
  sourceLabel: string;
  excerpt: string;
  monthStart: string;
};

// Preserve legacy single values and high_council:organization assignments.
export function splitProfile(value: string) {
  const scopes = value.split(":") as ReportScope[];
  const organizations = scopes.filter((s): s is OrganizationScope => s !== "high_council");
  if (organizations.length > 2 || new Set(scopes).size !== scopes.length ||
      scopes.some((key, i) => !Object.hasOwn(organizationLabels, key) || (i > 0 && key === "high_council"))) {
    throw new Error("Perfil de informe inválido.");
  }
  // With organizations, high_council identifies the author, not a ward assignment.
  const organizationCouncillor = scopes[0] === "high_council" && organizations.length > 0;
  const permitted = organizationCouncillor ? organizations : scopes;
  return { reportScope: permitted[0], scopes: permitted, organizations, organizationCouncillor };
}

export function activeScope(value: string, requested: unknown) {
  const profile = splitProfile(value);
  return profile.scopes.find((s) => s === requested) ?? profile.reportScope;
}
