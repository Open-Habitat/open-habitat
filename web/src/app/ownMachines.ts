import schema from "../../../contracts/v1/own-machines.schema.json";
import { formatDate, liveText } from "../i18n";
import { ownMachinesText } from "../text/ownMachines";
import { sshConfigMachinesText } from "../text/sshConfigMachines";
import { LazyAjv } from "./lazyAjv";

const txt = liveText(ownMachinesText);
const configTxt = liveText(sshConfigMachinesText);

/** Omat koneet as the person's daemon reads it: their own Tailscale node,
 * the devices Tailscale lists, and the machines in their SSH configuration.
 * Nothing here is a private key or a credential. */
export type TailscaleState =
  | "unavailable"
  | "site_paused"
  | "rules_unavailable"
  | "off"
  | "stopped"
  | "login"
  | "approval"
  | "starting"
  | "on";
export const managedMachinesBlocked = (
  state: TailscaleState,
): state is "site_paused" | "rules_unavailable" =>
  state === "site_paused" || state === "rules_unavailable";

export type TailnetNode = {
  name: string;
  dns_name?: string;
  address: string;
  tailnet?: string;
  login?: string;
  shields_up: boolean;
};
export type Peer = {
  name: string;
  dns_name?: string;
  os: string;
  address: string;
  online: boolean;
  last_seen?: string;
  ssh: "possible" | "no";
};
export type Machine = {
  name: string;
  user: string;
  address: string;
  /** Empty for a line without an end. */
  expires: string;
  expired: boolean;
  in_tailnet: boolean;
  online: boolean;
  last_seen?: string;
  os?: string;
  host_key: string;
  connection_open: boolean;
};
export type Grant = {
  machine: string;
  user: string;
  address: string;
  expires: string;
  line: string;
  /** sh on macOS and Linux; powershell on Windows, where admin_command is
   * the one for a member of Administrators. */
  shell: "sh" | "powershell";
  command: string;
  admin_command?: string;
  key_fingerprint: string;
};
export type CheckResult =
  | "ok"
  | "key_rejected"
  | "host_key_changed"
  | "offline"
  | "no_ssh"
  | "failed";
export type Check = { machine: string; result: CheckResult; host_key?: string };
/** A host of the person's own ~/.ssh/config with the values `ssh <alias>`
 * uses; read only. */
export type SSHConfigHost = {
  alias: string;
  host_name: string;
  user: string;
  port: number;
  /** IdentityFiles; empty is ssh's default keys. */
  /** present is absent when the path keeps a token known only on
   * connecting. */
  keys: { path: string; present?: boolean }[];
  proxy_jump?: string;
  proxy_command: boolean;
  tailscale: boolean;
  file: string;
  line: number;
};
export type SSHConfigSkipReason =
  | "wildcard"
  | "match"
  | "git_service"
  | "name"
  | "unreadable"
  | "limit";
export type SSHConfig = {
  state: "ok" | "empty" | "unreadable";
  files: string[];
  hosts: SSHConfigHost[];
  skipped: { what: string; why: SSHConfigSkipReason }[];
  match: boolean;
  shown: string[];
  hidden: string[];
};
export type ConfigCheckResult =
  | "ok"
  | "offline"
  | "unresolved"
  | "hostkey_unknown"
  | "host_key_changed"
  | "key_rejected"
  | "route_unsupported"
  | "failed";
export type ConfigCheck = { alias: string; result: ConfigCheckResult };
export type OwnMachines = {
  schema_version: 1;
  web_identity_id: string;
  tailscale: { state: TailscaleState; auth_url?: string; node?: TailnetNode };
  peers: Peer[];
  machines: Machine[];
  ssh_include: boolean;
  remove_command: string;
  windows_remove_command: string;
  windows_admin_remove_command: string;
  account_key?: { file: string; fingerprint: string };
  ssh_config?: SSHConfig;
  config_check?: ConfigCheck;
  grant?: Grant;
  check?: Check;
  saved?: string;
  removed?: string;
};

export type OwnMachinesRequest =
  | { action: "connect" | "disconnect" }
  | { action: "grant"; peer: string; user: string; days: GrantDays }
  | { action: "renew"; machine: string; days: GrantDays }
  | { action: "check"; peer: string; user: string }
  | { action: "recheck" | "remove"; machine: string }
  | {
      action: "save";
      peer: string;
      user: string;
      expires: string;
      host_key: string;
    }
  | { action: "extend"; machine: string; expires: string }
  | {
      action:
        | "config_show"
        | "config_unshow"
        | "config_hide"
        | "config_unhide"
        | "config_check";
      alias: string;
    };

/** 0 is a line without an end, the default (Jari 30.10.2026). */
export type GrantDays = 0 | 7 | 30 | 90;

const valid = new LazyAjv({
  strict: false,
  addFormats: true,
}).compile<OwnMachines>(schema);
export const ownMachinesPath = "/api/v1/own-machines";

export async function readOwnMachines(response: Response) {
  if (!response.ok) throw new Error("own machines unavailable");
  const data: unknown = await response.json();
  if (!valid(data)) throw new Error("contract");
  return data;
}

/** The line Habitat adds to ~/.ssh/config when it may. */
export const sshInclude = "Include ~/.ssh/config.d/habitat-*.conf";
/** What the person runs on the machine to read its host key. */
export const hostKeyCommand =
  "ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub";
/** The same in PowerShell on Windows. */
export const windowsHostKeyCommand =
  "ssh-keygen -lf $env:ProgramData\\ssh\\ssh_host_ed25519_key.pub";
/** Installs and starts Windows' own OpenSSH Server, in an elevated
 * PowerShell. */
export const windowsSSHServerCommand =
  "Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0; Set-Service sshd -StartupType Automatic; Start-Service sshd";

export type MachineState =
  | "active"
  | "asleep"
  | "gone"
  | "expired"
  | "revoked"
  | "changed";

/** A saved machine's state: the date and Tailscale's view, and the last
 * check this page made, if any. A refused key before the date means the
 * line was taken away on the machine. */
export function machineState(m: Machine, check?: CheckResult): MachineState {
  if (m.expired) return "expired";
  if (check === "host_key_changed") return "changed";
  if (check === "key_rejected") return "revoked";
  if (!m.in_tailnet) return "gone";
  if (!m.online || check === "offline" || check === "no_ssh") return "asleep";
  return "active";
}

/** The OS family whose guidance applies. */
export function osFamily(os?: string): "mac" | "linux" | "windows" | "other" {
  const v = (os ?? "").toLowerCase();
  return v === "macos"
    ? "mac"
    : v === "linux"
      ? "linux"
      : v === "windows"
        ? "windows"
        : "other";
}

/** Tailscale's OS name as people write it. */
export function osLabel(os?: string) {
  return (
    (
      { linux: "Linux", windows: "Windows", macos: "macOS" } as Record<
        string,
        string
      >
    )[(os ?? "").toLowerCase()] ??
    os ??
    ""
  );
}

/** "28.11.2026" from "2026-11-28". */
export function fiDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return y && m && d
    ? formatDate(new Date(y, m - 1, d), {
        day: "numeric",
        month: "numeric",
        year: "numeric",
      })
    : date;
}

/** A last-seen time as "3 pv sitten", "2 h sitten" or "juuri". */
export function seenAgo(iso: string | undefined, now = new Date()) {
  if (!iso) return txt.unknown;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return txt.unknown;
  const minutes = Math.max(0, Math.round((now.getTime() - t) / 60000));
  if (minutes < 2) return txt.justNow;
  if (minutes < 120) return txt.minutesAgo(minutes);
  const hours = Math.round(minutes / 60);
  if (hours < 48) return txt.hoursAgo(hours);
  return txt.daysAgo(Math.round(hours / 24));
}

/** The person's own computers: what an action refused means for them. */
export function ownMachinesRefusal(code: string) {
  switch (code) {
    case "capability_off":
      return txt.tsPaused;
    case "site_rules_unavailable":
      return txt.tsRulesUnavailable;
    case "tailscale_unavailable":
      return txt.errors.tailscale_unavailable;
    case "user_manager_unavailable":
      return txt.errors.services_unavailable;
    case "tailscale_not_connected":
      return txt.errors.tailscale_off;
    case "unknown_peer":
      return txt.errors.peer_missing;
    case "unknown_machine":
      return txt.errors.machine_missing;
    case "machine_exists":
      return txt.errors.machine_exists;
    case "too_many_machines":
      return txt.errors.too_many;
    case "account_key_unusable":
      return txt.errors.key_unusable;
    case "host_key_mismatch":
      return txt.errors.host_key_mismatch;
    case "own_machines_busy":
      return txt.errors.busy;
    case "unknown_host":
      return configTxt.errors.unknown_host;
    default:
      return txt.errors.failed;
  }
}

// ssh options that take an argument (ssh(1) synopsis).
const sshArgOptions = new Set("BbcDEeFIiJLlmOoPpQRSWw");
// Options with which ssh connects to nothing: print config, version, query.
const sshNoConnect = new Set("GVQ");
// Words that run the rest of the command line as a command.
const wrappers = new Set(["command", "exec", "nohup", "env", "time"]);

/** Shell words with quotes removed, cut at the operators that start the
 * next command (`;`, `&&`, `||`, `|`, `&`, newline, parentheses) and at a
 * comment. Variables and substitutions stay as they are written. */
function shellCommands(text: string): string[][] {
  const commands: string[][] = [[]];
  let word: string | undefined;
  let quote = "";
  const end = () => {
    if (word !== undefined) commands[commands.length - 1].push(word);
    word = undefined;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = "";
      else if (c === "\\" && quote === '"' && i + 1 < text.length)
        word += text[++i];
      else word += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      word ??= "";
    } else if (c === "\\" && i + 1 < text.length) {
      word = (word ?? "") + text[++i];
    } else if (c === "#" && word === undefined) {
      while (i < text.length && text[i] !== "\n") i++;
      end();
      commands.push([]);
    } else if (/[;&|()\n`]/.test(c)) {
      end();
      commands.push([]);
    } else if (/\s/.test(c)) {
      end();
    } else {
      word = (word ?? "") + c;
    }
  }
  end();
  return commands.filter((words) => words.length);
}

/** The host an `ssh` command in this shell text goes to, if it names one the
 * way a machine is named: `ssh alice-macbook -- ls`, `ssh -o X=1 alice@pc ls`,
 * `cd x && ssh pc true`, `timeout 10 ssh pc true`. Only ssh run as a command
 * counts (not `echo ssh pc`), and only the first. Whether the name is one of
 * the person's own machines is for the caller to check against their list. */
export function sshTarget(command: string): string | undefined {
  for (const words of shellCommands(command)) {
    let i = 0;
    // VAR=value, and the wrappers that run what follows (with timeout's
    // duration and env's assignments).
    for (;;) {
      const w = words[i] ?? "";
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || wrappers.has(w)) i++;
      else if (w === "timeout") i += 2;
      else break;
      while ((words[i] ?? "").startsWith("-")) i++;
    }
    if (words[i] !== "ssh") continue;
    for (i++; i < words.length; i++) {
      const word = words[i];
      if (word === "--") {
        i++;
      } else if (word.startsWith("-") && word.length > 1) {
        for (let j = 1; j < word.length; j++) {
          if (sshNoConnect.has(word[j])) return undefined;
          if (sshArgOptions.has(word[j])) {
            if (j === word.length - 1) i++;
            break;
          }
        }
        continue;
      }
      const host = (words[i] ?? "").replace(/^[^@]*@/, "");
      return /^[a-z0-9][a-z0-9-]{0,62}$/.test(host) ? host : undefined;
    }
    return undefined;
  }
  return undefined;
}

/** The config hosts as the page groups them: shown ones are machine cards,
 * found ones rows of the group, hidden ones its Piilotetut list. The daemon
 * already left out choices for aliases no longer in the file. */
export function configGroups(config: SSHConfig) {
  const by = new Map(config.hosts.map((h) => [h.alias, h]));
  const pick = (aliases: string[]) =>
    aliases.flatMap((a) => (by.has(a) ? [by.get(a) as SSHConfigHost] : []));
  const chosen = new Set([...config.shown, ...config.hidden]);
  return {
    shown: pick(config.shown),
    found: config.hosts.filter((h) => !chosen.has(h.alias)),
    hidden: pick(config.hidden),
  };
}

/** The first IdentityFile named for the host that is not on the server. */
export function missingKey(host: SSHConfigHost) {
  return host.keys.find((k) => k.present === false)?.path;
}
