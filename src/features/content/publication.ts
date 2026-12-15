import "server-only";
import { cache } from "react";
import { readPublication } from "../../server/content-api/publication-file.ts";
import { publicationView } from "../../server/content-api/publication-view.ts";
// Public pages are built from the validated publication snapshot only.
export const getPublication = cache(async () =>
  publicationView(await readPublication()),
);
