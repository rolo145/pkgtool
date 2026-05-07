import { z } from 'zod';

export type ManagerName = 'brew' | 'npm' | 'pip';

export interface Package {
  name: string;
  version: string;
  latestVersion?: string;
  manager: ManagerName;
  outdated: boolean;
  description?: string;
  homepage?: string;
  license?: string;
  installDate?: string;
}

export const BrewInfoSchema = z.array(z.object({
  name: z.string(),
  desc: z.string().nullable().optional(),
  homepage: z.string().optional(),
  license: z.string().nullable().optional(),
  installed: z.array(z.object({
    version: z.string(),
    time: z.number().nullable().optional(),
    installed_on_request: z.boolean().optional(),
  })),
  outdated: z.boolean(),
}));

export const BrewOutdatedSchema = z.object({
  formulae: z.array(z.object({
    name: z.string(),
    installed_versions: z.array(z.string()),
    current_version: z.string(),
  })),
  casks: z.array(z.unknown()),
});

export const NpmListSchema = z.object({
  dependencies: z
    .record(z.string(), z.object({ version: z.string() }))
    .optional()
    .default({}),
});

export const NpmOutdatedSchema = z.record(
  z.string(),
  z.object({ current: z.string(), latest: z.string() })
);

export const PipListSchema = z.array(
  z.object({ name: z.string(), version: z.string() })
);

export const PipOutdatedSchema = z.array(
  z.object({ name: z.string(), version: z.string(), latest_version: z.string() })
);
