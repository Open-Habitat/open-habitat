import { publishRowPeople, type RowPerson } from "../components/rowPeople";
import type { Agent } from "./snapshot";

// The people of the owner's shared conversations, as every rail row shows
// them (Kasvot). The daemon says who is in each conversation and who is here
// in the snapshot (agent.people) and keeps that current with two events,
// members.changed and presence.changed, both whole lists. Nothing is read
// per row. An event newer than the snapshot being applied is newer than what
// the snapshot says, so it is kept.

type At = { instance: string; sequence: number };
type Member = { subject: string; name: string; invited: boolean };
type Entry = {
  members: Member[];
  membersAt?: At;
  /** Subject to typing, for who is here. */
  present: Map<string, boolean>;
  presentAt?: At;
};

const newerThan = (held: At | undefined, at: At) =>
  !!held && held.instance === at.instance && held.sequence > at.sequence;

export class RailPeople {
  private entries = new Map<string, Entry>();

  /** The snapshot read at `at`: it replaces everything it is newer than. */
  seed(agents: readonly Agent[], at: At) {
    const before = new Set(this.entries.keys());
    const next = new Map<string, Entry>();
    for (const agent of agents) {
      if (!agent.people?.length) continue;
      next.set(agent.agent_id, {
        members: agent.people.map((p) => ({
          subject: p.subject,
          name: p.display_name,
          invited: p.state === "invited",
        })),
        membersAt: at,
        present: new Map(
          agent.people.filter((p) => p.here).map((p) => [p.subject, p.typing]),
        ),
        presentAt: at,
      });
    }
    for (const [id, held] of this.entries) {
      const entry: Entry = next.get(id) ?? {
        members: [],
        present: new Map(),
      };
      if (newerThan(held.membersAt, at)) {
        entry.members = held.members;
        entry.membersAt = held.membersAt;
      }
      if (newerThan(held.presentAt, at)) {
        entry.present = held.present;
        entry.presentAt = held.presentAt;
      }
      next.set(id, entry);
    }
    this.entries = next;
    for (const id of new Set([...before, ...next.keys()])) this.publish(id);
  }

  /** members.changed: the conversation's whole list of members. */
  members(
    id: string,
    list: readonly { subject: string; display_name: string; state: string }[],
    at: At,
  ) {
    const entry = this.entry(id);
    entry.members = list.map((m) => ({
      subject: m.subject,
      name: m.display_name,
      invited: m.state === "invited",
    }));
    entry.membersAt = at;
    this.publish(id);
  }

  /** presence.changed: everyone who is here now. */
  presence(
    id: string,
    list: readonly { subject: string; typing: boolean }[],
    at: At,
  ) {
    const entry = this.entry(id);
    entry.present = new Map(list.map((p) => [p.subject, p.typing]));
    entry.presentAt = at;
    this.publish(id);
  }

  /** Forget everything (a store that ends). */
  clear() {
    const ids = [...this.entries.keys()];
    this.entries = new Map();
    for (const id of ids) publishRowPeople(id, undefined);
  }

  private entry(id: string): Entry {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = { members: [], present: new Map() };
      this.entries.set(id, entry);
    }
    return entry;
  }

  private publish(id: string) {
    const entry = this.entries.get(id);
    if (!entry?.members.length) {
      // Presence alone names nobody: a person the record does not list is
      // never shown. A members list may still arrive later.
      if (entry && !entry.present.size && !entry.membersAt)
        this.entries.delete(id);
      publishRowPeople(id, undefined);
      return;
    }
    const people: RowPerson[] = entry.members.map((m) => ({
      subject: m.subject,
      name: m.name,
      invited: m.invited,
      here: entry.present.has(m.subject),
      typing: entry.present.get(m.subject) ?? false,
    }));
    publishRowPeople(id, people);
  }
}
