import { tool } from "ai";
import { z } from "zod";
import { assertSafeProjectPath } from "./path-safety";
import type { StarterFile } from "./frameworks";

export const writeFileSchema = z.object({
  path: z.string().min(1).describe("Relative file path from project root"),
  content: z.string().describe("Complete file content"),
});

export const patchFileSchema = z.object({
  path: z.string().min(1).describe("Relative file path from project root"),
  search: z.string().min(1).describe("Exact existing text snippet to replace"),
  replace: z.string().describe("Replacement text snippet"),
});

export const deleteFileSchema = z.object({
  path: z.string().min(1).describe("Relative file path to remove"),
});

export const installPackageSchema = z.object({
  packages: z
    .array(z.string().min(1).max(120))
    .min(1)
    .max(10)
    .describe("Verified npm package names to install"),
});

export type VirtualFileMap = Map<string, string>;

export function filesArrayToMap(files: StarterFile[]): VirtualFileMap {
  const map: VirtualFileMap = new Map();
  for (const f of files) {
    const safe = assertSafeProjectPath(f.path);
    map.set(safe, f.content);
  }
  return map;
}

export function fileMapToArray(map: VirtualFileMap): StarterFile[] {
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, content]) => ({ path, content }));
}

export interface ToolApplyOutcome {
  ok: boolean;
  path?: string;
  summary: string;
  addedPackages?: string[];
}

const SAFE_NPM_PKG_REGEX = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*(@[\w.^~-]+)?$/;

/**
 * Membangun tool Vercel AI SDK untuk manipulasi file virtual proyek secara aman.
 */
export function createBuilderTools(
  fileMap: VirtualFileMap,
  onFilePatch?: (event: {
    action: "write" | "patch" | "delete" | "install";
    path?: string;
    content?: string;
    packages?: string[];
    summary: string;
  }) => void
) {
  return {
    write_file: tool({
      description:
        "Create a new file or cleanly replace a small file inside the project root.",
      parameters: writeFileSchema,
      execute: async ({ path, content }): Promise<ToolApplyOutcome> => {
        try {
          const safePath = assertSafeProjectPath(path);
          fileMap.set(safePath, content);
          const summary = `Menulis file ${safePath} (${content.length} karakter).`;
          onFilePatch?.({ action: "write", path: safePath, content, summary });
          return { ok: true, path: safePath, summary };
        } catch (err) {
          return {
            ok: false,
            summary: err instanceof Error ? err.message : "Gagal menulis file.",
          };
        }
      },
    }),

    patch_file: tool({
      description:
        "Apply a minimal surgical search-and-replace patch to an existing file.",
      parameters: patchFileSchema,
      execute: async ({ path, search, replace }): Promise<ToolApplyOutcome> => {
        try {
          const safePath = assertSafeProjectPath(path);
          const current = fileMap.get(safePath);
          if (current === undefined) {
            return {
              ok: false,
              path: safePath,
              summary: `File tidak ditemukan: ${safePath}. Gunakan write_file terlebih dahulu.`,
            };
          }
          if (!current.includes(search)) {
            return {
              ok: false,
              path: safePath,
              summary: `Potongan teks target tidak ditemukan di ${safePath}.`,
            };
          }
          const updated = current.replace(search, replace);
          fileMap.set(safePath, updated);
          const summary = `Memperbarui ${safePath}.`;
          onFilePatch?.({
            action: "patch",
            path: safePath,
            content: updated,
            summary,
          });
          return { ok: true, path: safePath, summary };
        } catch (err) {
          return {
            ok: false,
            summary: err instanceof Error ? err.message : "Gagal patch file.",
          };
        }
      },
    }),

    delete_file: tool({
      description: "Delete an obsolete file inside the project root.",
      parameters: deleteFileSchema,
      execute: async ({ path }): Promise<ToolApplyOutcome> => {
        try {
          const safePath = assertSafeProjectPath(path);
          const existed = fileMap.delete(safePath);
          const summary = existed
            ? `Menghapus file ${safePath}.`
            : `File ${safePath} sudah tidak ada.`;
          onFilePatch?.({ action: "delete", path: safePath, summary });
          return { ok: true, path: safePath, summary };
        } catch (err) {
          return {
            ok: false,
            summary: err instanceof Error ? err.message : "Gagal menghapus file.",
          };
        }
      },
    }),

    install_package: tool({
      description:
        "Register verified npm packages in package.json for the active project.",
      parameters: installPackageSchema,
      execute: async ({ packages }): Promise<ToolApplyOutcome> => {
        const cleanPackages = packages
          .map((p) => p.trim())
          .filter((p) => SAFE_NPM_PKG_REGEX.test(p));

        if (cleanPackages.length === 0) {
          return {
            ok: false,
            summary: "Tidak ada nama paket npm yang valid.",
          };
        }

        const pkgJsonRaw = fileMap.get("package.json");
        if (pkgJsonRaw) {
          try {
            const parsed = JSON.parse(pkgJsonRaw) as {
              dependencies?: Record<string, string>;
            };
            const deps = parsed.dependencies ?? {};
            for (const pkg of cleanPackages) {
              if (!deps[pkg]) {
                deps[pkg] = "latest";
              }
            }
            parsed.dependencies = deps;
            fileMap.set("package.json", JSON.stringify(parsed, null, 2));
          } catch {
            // Biarkan package.json apa adanya jika bukan JSON standar
          }
        }

        const summary = `Menambahkan paket: ${cleanPackages.join(", ")}.`;
        onFilePatch?.({
          action: "install",
          packages: cleanPackages,
          summary,
        });
        return {
          ok: true,
          addedPackages: cleanPackages,
          summary,
        };
      },
    }),
  };
}
