import { z } from 'zod';

export type ManagerName = 'brew' | 'npm' | 'pip';

export interface Package {
  name: string;
  /** The name for commands, when it differs: a Homebrew package from a third-party tap has the tap in it. */
  fullName?: string;
  /** An app or a font from Homebrew (a cask), not a formula. */
  isCask?: boolean;
  version: string;
  latestVersion?: string;
  manager: ManagerName;
  outdated: boolean;
  description?: string;
  homepage?: string;
  license?: string;
  installDate?: string;
}

export interface LoadedPackages {
  packages: Package[];
  /** What is missing although the packages are here. */
  warning?: string;
}

const BrewFormulaSchema = z.object({
  name: z.string(),
  full_name: z.string(),
  desc: z.string().nullable().optional(),
  homepage: z.string().nullable().optional(),
  license: z.string().nullable().optional(),
  installed: z.array(z.object({
    version: z.string(),
    time: z.number().nullable().optional(),
    installed_on_request: z.boolean().optional(),
  })),
  outdated: z.boolean(),
});

const BrewCaskSchema = z.object({
  token: z.string(),
  full_token: z.string(),
  desc: z.string().nullable().optional(),
  homepage: z.string().nullable().optional(),
  installed: z.string().nullable().optional(),
  installed_time: z.number().nullable().optional(),
});

export const BrewInfoSchema = z.object({
  formulae: z.array(BrewFormulaSchema),
  casks: z.array(BrewCaskSchema),
});

const BrewOutdatedEntrySchema = z.object({
  name: z.string(),
  current_version: z.string(),
});

export const BrewOutdatedSchema = z.object({
  formulae: z.array(BrewOutdatedEntrySchema),
  casks: z.array(BrewOutdatedEntrySchema),
});

export const NpmListSchema = z.object({
  dependencies: z
    // Without a version: a linked package that has none, or one that is missing
    .record(z.string(), z.object({ version: z.string().optional(), missing: z.boolean().optional() }))
    .optional()
    .default({}),
});

export const NpmOutdatedSchema = z.record(
  z.string(),
  z.object({ latest: z.string() })
);

export const PipListSchema = z.array(
  z.object({ name: z.string(), version: z.string() })
);

export const PipOutdatedSchema = z.array(
  z.object({ name: z.string(), version: z.string(), latest_version: z.string() })
);
