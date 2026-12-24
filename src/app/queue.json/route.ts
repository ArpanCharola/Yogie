import { catalog } from "@/content";

export const dynamic = "force-static";

/** The shelf in playing order. The player asks for it once, at the first click on a song. */
export const GET = () => Response.json(catalog.releases.map(({ slug, title, tracks }) => ({ slug, title, tracks })));
