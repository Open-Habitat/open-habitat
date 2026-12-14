import type { FileEntry } from "../../../../web/src/app/editorFiles";

export const workspace = "ws_kesaretki";
const seed = {
  "ohjelma/lauantai.txt":
    "Lauantai\n\n10.00 Lähtö satamasta\n12.00 Evästauko majakalla\n15.00 Paluu satamaan\n",
  "ohjelma/sunnuntai.txt": "Sunnuntai\n\n9.00 Aamiainen\n10.30 Luontopolku\n",
  "viestit/kutsu.txt":
    "Tervetuloa saaristoretkelle!\nIlmoittaudu viimeistään toukokuun lopussa.\n",
  "muistilista.txt": "Ota mukaan\n\nVesipullo\nSadetakki\nKiikarit\n",
  "retki.txt":
    "Saaristoretki\n\nLähtöpaikka: vierasvenesatama\nYöpymispaikka: luontoasema\n",
  "talous.txt": "Venekuljetus 180 €\nMajoitus 320 €\n",
};
export const files = new Map(Object.entries(seed));
export const child = (dir: string, name: string) =>
  dir ? `${dir}/${name}` : name;
export function entries(dir: string): FileEntry[] {
  const prefix = dir ? `${dir}/` : "";
  const names = new Set<string>();
  for (const path of files.keys())
    if (path.startsWith(prefix))
      names.add(path.slice(prefix.length).split("/")[0]);
  return Array.from(
    names,
    (name): FileEntry => ({
      name,
      kind: files.has(child(dir, name)) ? "file" : "directory",
    }),
  ).sort(
    (a, b) =>
      a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, "fi"),
  );
}

// Keep EditorPath's own listing, retry and create flows, with no network fallback.
let fail = false;
export function failOnce(value: boolean) {
  fail = value;
}
export function failed() {
  const result = fail;
  fail = false;
  return result;
}
window.fetch = async (input, init) => {
  const url = new URL(String(input), "https://prototype.invalid");
  const common = { workspace_id: workspace, schema_version: 1 };
  if (url.pathname === "/api/v1/workspaces/editor/list") {
    const path = url.searchParams.get("path") ?? "";
    if (failed()) return Response.json({}, { status: 503 });
    return Response.json({
      ...common,
      path,
      entries: entries(path),
      truncated: false,
    });
  }
  if (
    url.pathname === "/api/v1/workspaces/editor/file" &&
    init?.method === "POST"
  ) {
    const { path } = JSON.parse(String(init.body));
    if ([...files.keys()].some((p) => p === path || p.startsWith(`${path}/`)))
      return Response.json({ code: "file_exists" }, { status: 409 });
    files.set(path, "");
    return Response.json({
      ...common,
      path,
      version: `sha256:v1:${"0".repeat(64)}`,
      size_bytes: 0,
      mode: 420,
    });
  }
  throw Error("Vain esimerkkitiedostot ovat käytössä");
};
