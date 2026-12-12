import "server-only";
import { cache } from "react";
import {
  readPublication,
  usesPublication,
} from "../../server/content-api/publication-file.ts";
import { publicationView } from "../../server/content-api/publication-view.ts";
export const getPublication = cache(async () =>
  usesPublication() ? publicationView(await readPublication()) : null,
);
