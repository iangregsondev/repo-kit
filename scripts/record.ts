/**
 * Reads the text of a `.repo-kit.yml`: each profile's name, and the repo-kit version it's at.
 * Throws on anything it doesn't recognise, rather than guess what it means.
 */
export function parseRecord(text: string): Map<string, string> {
  const profiles = new Map<string, string>();
  let inProfiles = false;

  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const where = `.repo-kit.yml, line ${index + 1}`;

    if (line === "" || line.startsWith("#")) {
      continue;
    }

    if (!inProfiles) {
      if (line !== "profiles:") {
        throw new Error(`${where}: expected "profiles:", but found "${line}"`);
      }
      inProfiles = true;
      continue;
    }

    const [, name, version] = /^ {2}(\S+): (\S+)$/.exec(line) ?? [];
    if (!name || !version) {
      throw new Error(`${where}: expected "  <profile>: <version>", but found "${line}"`);
    }
    if (profiles.has(name)) {
      throw new Error(`${where}: "${name}" is listed twice`);
    }
    profiles.set(name, version);
  }

  if (!inProfiles) {
    throw new Error('.repo-kit.yml: there is no "profiles:" line');
  }

  return profiles;
}

const header = `# Profiles from https://github.com/iangregsondev/repo-kit, and the version each came from.
# The copy script updates this file. Don't edit it by hand.
`;

/** Writes the text of a `.repo-kit.yml`, in the form `parseRecord` reads. */
export function formatRecord(profiles: Map<string, string>): string {
  const sorted = [...profiles].sort(([a], [b]) => (a < b ? -1 : 1));
  const lines = sorted.map(([name, version]) => `  ${name}: ${version}\n`);

  return `${header}profiles:\n${lines.join("")}`;
}
