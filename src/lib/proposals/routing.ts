import { prisma } from "@/lib/db/client";

export interface RouteLevel {
  level: number;
  memberId: string;
  userId: string;
  name: string | null;
  email: string;
}

type ManagerNode = {
  id: string;
  userId: string;
  user: { id: string; name: string | null; email: string };
  manager: ManagerNode | null;
};

/**
 * Build the hierarchical review route for a bottom-up proposal.
 * Fetches the manager chain (up to 5 levels) in a single Prisma query via nested includes.
 * Returns an ordered array — level 0 is the first reviewer (immediate manager).
 */
export async function buildBottomUpRoute(
  organizationId: string,
  submitterId: string,
): Promise<RouteLevel[]> {
  const userSelect = { select: { id: true, name: true, email: true } };

  // Single query fetching up to 5 manager levels via nested includes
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
    // No route configured — open for any reviewer with the right permission
    return true;
  }
  const entry = route.find((r) => r.level === currentLevel);
  if (!entry) return true; // Level beyond route — allow
  return entry.memberId === memberId;
}
