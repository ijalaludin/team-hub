// Repositories of a project, and owned paths written as "repo:path" (BLUEPRINT §4). A plain module: both server
// services and client forms use it.

/** A repository's short name inside its project, e.g. "web" or "api". Owned paths start with it. */
export const REPO_NAME = /^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/;
export const MAX_REPOS = 10;

/** "api:src/server/**" → { repo: "api", path: "src/server/**" }; a path without a known prefix has repo null. */
export function splitScope(entry: string): { repo: string | null; path: string } {
  const m = /^([a-z0-9-]+):(.+)$/.exec(entry);
  return m ? { repo: m[1], path: m[2] } : { repo: null, path: entry };
}

/** A name from the repository's address: https://github.com/acme/team-hub.git → "team-hub". */
export function repoNameFromUrl(url: string): string {
  const last = url.replace(/\/+$/, "").replace(/\.git$/, "").split("/").pop() ?? "";
  const name = last.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
  return REPO_NAME.test(name) ? name : "app";
}

/** The address without its scheme, for display: github.com/acme/teamhub. */
export const repoLabel = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");

/**
 * Turn the lines a person typed into stored owned paths. With one repository a bare path gets its name; with
 * several, each line must start with one of them. Returns the first problem, if any.
 */
export function normaliseScope(lines: string[], repoNames: string[]): { paths: string[]; error: string | null } {
  const paths: string[] = [];
  for (const line of lines) {
    const { repo, path } = splitScope(line);
    if (repo && repoNames.includes(repo)) paths.push(`${repo}:${path}`);
    else if (!repo && repoNames.length === 1) paths.push(`${repoNames[0]}:${path}`);
    else if (repo) return { paths, error: `"${line}" names ${repo}, which isn't one of this task's repositories (${repoNames.join(", ")}).` };
    else if (!repoNames.length) return { paths, error: "Choose the task's repositories first." };
    else return { paths, error: `Start "${line}" with its repository, like ${repoNames[0]}:${line}.` };
  }
  return { paths: [...new Set(paths)], error: null };
}
