import { requireOrg, isNextResponse, type OrgContext } from "@/lib/auth/require-org";
import { NextResponse } from "next/server";

export type { OrgContext };
export { isNextResponse };

export async function getOrgOrUnauthorized(): Promise<OrgContext | NextResponse> {
  return requireOrg();
}
