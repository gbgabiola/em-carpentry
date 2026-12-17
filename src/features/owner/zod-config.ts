import { z } from "zod";

// The page policy forbids eval. Without jitless, zod probes for it with
// new Function when a schema is created, which browsers report as a policy
// violation. Import this module before any module that defines schemas.
z.config({ jitless: true });
