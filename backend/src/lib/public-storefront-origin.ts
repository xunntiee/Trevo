import { eq } from "drizzle-orm";
import { db } from "../db";
import { organization } from "../db/schema";
import { normalizeOrigin, parseOrganizationMetadata } from "./organization-metadata";

const PUBLIC_ORG_PATH_PREFIX = "/api/public/";

export function getPublicOrgSlugFromPath(pathname: string) {
  if (!pathname.startsWith(PUBLIC_ORG_PATH_PREFIX)) {
    return null;
  }

  const remainder = pathname.slice(PUBLIC_ORG_PATH_PREFIX.length);
  const [orgSlug] = remainder.split("/");
  return orgSlug?.trim() || null;
}

export async function isOriginAllowedForPublicStorefront(
  pathname: string,
  originHeader: string | undefined,
) {
  const normalizedOrigin = originHeader ? normalizeOrigin(originHeader) : null;
  const orgSlug = getPublicOrgSlugFromPath(pathname);

  if (!normalizedOrigin || !orgSlug) {
    return false;
  }

  const orgRecord = await db.query.organization.findFirst({
    where: eq(organization.slug, orgSlug),
    columns: {
      metadata: true,
    },
  });

  if (!orgRecord) {
    return false;
  }

  const metadata = parseOrganizationMetadata(orgRecord.metadata);
  return metadata.publicStorefrontOrigins.includes(normalizedOrigin);
}
