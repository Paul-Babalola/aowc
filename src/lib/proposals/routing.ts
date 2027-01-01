import { prisma } from "@/lib/db/client";

export interface RouteLevel {
  level: number;
  memberId: string;
  userId: string;
  name: string | null;
  email: string;
}

interface ApprovalLevel {
  level: number;
  role?: string;
  memberId?: string;
  type: "APPROVE" | "ACKNOWLEDGE" | "REVIEW";
  required: boolean;
}

interface RouteOptions {
  proposalType?: string;
  category?: string;
  impactLevel?: string;
}

type ManagerNode = {
  id: string;
  userId: string;
  user: { id: string; name: string | null; email: string };
  manager: ManagerNode | null;
};

async function findMatchingMatrix(organizationId: string, opts: RouteOptions) {
  const matrices = await prisma.approvalMatrix.findMany({
    where: { organizationId, isActive: true },
  });

  // Score by specificity: matching on proposalType + category + impactLevel beats partial matches
  let best: typeof matrices[number] | null = null;
  let bestScore = -1;

  for (const m of matrices) {
    const typeMatch = m.proposalType == null || m.proposalType === opts.proposalType;
    const catMatch = m.category == null || m.category === opts.category;
    const levelMatch = m.impactLevel == null || m.impactLevel === opts.impactLevel;
    if (!typeMatch || !catMatch || !levelMatch) continue;

    const score =
      (m.proposalType != null ? 4 : 0) +
      (m.category != null ? 2 : 0) +
      (m.impactLevel != null ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

async function buildMatrixRoute(
  organizationId: string,
  levels: ApprovalLevel[],
): Promise<RouteLevel[]> {
  const sorted = [...levels].sort((a, b) => a.level - b.level);
  const route: RouteLevel[] = [];

  for (const lvl of sorted) {
    if (lvl.memberId) {
      const member = await prisma.organizationMember.findFirst({
        where: { id: lvl.memberId, organizationId, status: "ACTIVE" },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
      if (member) {
        route.push({ level: lvl.level, memberId: member.id, userId: member.userId, name: member.user.name, email: member.user.email });
      }
    } else if (lvl.role) {
      // Find the first active member with the given role name in this org
      const member = await prisma.organizationMember.findFirst({
        where: {
          organizationId,
          status: "ACTIVE",
          role: { name: lvl.role },
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
      if (member) {
        route.push({ level: lvl.level, memberId: member.id, userId: member.userId, name: member.user.name, email: member.user.email });
      }
    }
  }

  return route;
}

/**
 * Build the hierarchical review route for a bottom-up proposal.
 * Checks the org's ApprovalMatrix first (by proposalType, category, impactLevel).
 * Falls back to the manager chain (up to 5 levels) if no matrix matches.
 */
export async function buildBottomUpRoute(
  organizationId: string,
  submitterId: string,
  options: RouteOptions = {},
): Promise<RouteLevel[]> {
  // Check ApprovalMatrix first
  const matrix = await findMatchingMatrix(organizationId, options);
  if (matrix) {
    return buildMatrixRoute(organizationId, matrix.levelsJson as unknown as ApprovalLevel[]);
  }

  // Fall back to manager chain
  const userSelect = { select: { id: true, name: true, email: true } };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const member = await (prisma.organizationMember.findFirst as any)({
    where: { id: submitterId, organizationId, status: "ACTIVE" },
    include: {
      user: userSelect,
      manager: {
        include: {
          user: userSelect,
          manager: {
            include: {
              user: userSelect,
              manager: {
                include: {
                  user: userSelect,
                  manager: {
                    include: {
                      user: userSelect,
                      manager: { include: { user: userSelect } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  }) as { manager: ManagerNode | null } | null;

  if (!member) return [];

  const route: RouteLevel[] = [];
  const visited = new Set<string>();
  let current: ManagerNode | null = member.manager;
  let level = 0;

  while (current && level < 5 && !visited.has(current.id)) {
    visited.add(current.id);
    route.push({
      level,
      memberId: current.id,
      userId: current.userId,
      name: current.user.name,
      email: current.user.email,
    });
    current = current.manager ?? null;
    level++;
  }

  return route;
}

/**
 * Check whether a given member is the expected reviewer at the proposal's current level.
 */
export function isCurrentReviewer(routeJson: unknown, currentLevel: number, memberId: string): boolean {
  const route = routeJson as RouteLevel[] | null;
  if (!route || route.length === 0) {
    return true;
  }
  const entry = route.find((r) => r.level === currentLevel);
  if (!entry) return true;
  return entry.memberId === memberId;
}
