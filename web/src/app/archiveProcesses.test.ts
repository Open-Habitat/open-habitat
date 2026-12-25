import { describe, expect, it } from "vitest";
import refusalFixture from "../../../contracts/v1/examples/conversation-archive-refusal.json";
import replyFixture from "../../../contracts/v1/examples/conversation-archive-reply.json";
import {
  type ArchiveParticipantInstance,
  type ArchiveProcessInstance,
  type ArchiveWorkerInstance,
  archiveParticipantNames,
  archiveProcessNames,
  archiveProcessRefusal,
  archiveStoppedNotice,
  readArchiveRefusalDetails,
  readSharingEnded,
  readStoppedProcesses,
  readStoppedWorkers,
  stoppedProcessesNotice,
  workersSkippedNotice,
} from "./archiveProcesses";

describe("archive process contract details", () => {
  it("reads a valid reply's stopped list and refuses malformed ones", () => {
    expect(readStoppedProcesses(replyFixture.stopped_processes)).toEqual(
      replyFixture.stopped_processes,
    );
    expect(readStoppedProcesses([{ id: "proc_zzzz" }])).toBeUndefined();
    expect(readStoppedProcesses(undefined)).toBeUndefined();
  });

  it("accepts the refusal fixture and rejects unknown shapes", () => {
    expect(readStoppedWorkers(replyFixture.stopped_workers)).toEqual(
      replyFixture.stopped_workers,
    );
    expect(readStoppedWorkers([{ run_id: "not-a-run" }])).toBeUndefined();
    expect(readSharingEnded(replyFixture.sharing_ended)).toEqual(
      replyFixture.sharing_ended,
    );
    expect(readSharingEnded([{ subject: "github:1001" }])).toBeUndefined();
    expect(readArchiveRefusalDetails(refusalFixture)).toEqual({
      processes: refusalFixture.processes,
      workers: refusalFixture.workers,
      participants: refusalFixture.participants,
      stopped_processes: refusalFixture.stopped_processes,
      stopped_workers: refusalFixture.stopped_workers,
      remaining_processes: refusalFixture.remaining_processes,
      remaining_workers: refusalFixture.remaining_workers,
    });
    expect(
      readArchiveRefusalDetails({ processes: [], extra: true }),
    ).toBeUndefined();
    expect(
      readArchiveRefusalDetails({ processes: [{ id: "proc_zzzz" }] }),
    ).toBeUndefined();
  });

  it("names processes with their command preview and says Restore does not start them", () => {
    const processes =
      replyFixture.stopped_processes as ArchiveProcessInstance[];
    expect(archiveProcessNames(processes)).toContain("preview (npm run dev)");
    const notice = stoppedProcessesNotice(processes);
    expect(notice).toContain("preview (npm run dev)");
    expect(notice).toContain("Palautus ei käynnistä pysäytettyjä prosesseja");
  });

  it("names stopped workers by title and says their work stays in the branch", () => {
    const workers = (
      replyFixture.stopped_workers as ArchiveWorkerInstance[]
    ).map((worker) => ({ ...worker, round: 0 }));
    const notice = archiveStoppedNotice(
      replyFixture.stopped_processes as ArchiveProcessInstance[],
      workers,
    );
    expect(notice).toContain("Kuvien pakkaus");
    expect(notice).toContain("preview (npm run dev)");
    expect(notice).toContain("työ jää haaraansa");
    expect(notice).toContain(
      "Palautus ei käynnistä pysäytettyjä prosesseja tai workereita uudelleen.",
    );
    expect(workersSkippedNotice()).toContain("ei pysäyttänyt workereita");
  });

  it("words a stopped helper round as kept, with its session and uncommitted work", () => {
    const workers = (
      replyFixture.stopped_workers as ArchiveWorkerInstance[]
    ).map((worker) => ({ ...worker, round: 3 }));
    const notice = archiveStoppedNotice(
      replyFixture.stopped_processes as ArchiveProcessInstance[],
      workers,
    );
    expect(notice).toContain("Pysäytettiin avustajan kierros");
    expect(notice).toContain("Kuvien pakkaus");
    expect(notice).toContain("sessio ja commitoimattomat muutokset jäivät");
    expect(notice).toContain("Palautus ei käynnistä uutta kierrosta");
    expect(notice).not.toContain("Pysäytettiin workerit");
  });

  it("names ended sharing and says Restore does not bring people back", () => {
    const sharing = replyFixture.sharing_ended as ArchiveParticipantInstance[];
    expect(archiveParticipantNames(sharing)).toContain("Example Participant");
    const notice = archiveStoppedNotice([], [], sharing);
    expect(notice).toContain("Example Participant");
    expect(notice).toContain("Jakaminen päättyi");
    expect(notice).toContain(
      "Palautus ei tuo osallistujia tai kutsuja takaisin.",
    );
  });

  it("words unread worker state and failed worker stops", () => {
    expect(archiveProcessRefusal("worker_state_unknown", undefined)).toBe(
      "Avustajien tilaa ei saatu luettua. Keskustelua ei arkistoitu.",
    );
    const worker = replyFixture.stopped_workers[0];
    const failed = archiveProcessRefusal("archive_worker_stop_failed", {
      stopped_processes: [],
      stopped_workers: [],
      remaining_workers: [worker],
    });
    expect(failed).toContain("Kuvien pakkaus");
    expect(failed).toContain("Keskustelua ei arkistoitu.");
  });

  it("words a failed stop with what stopped and what did not", () => {
    const text = archiveProcessRefusal("archive_process_stop_failed", {
      stopped_processes: [replyFixture.stopped_processes[0]],
      remaining_processes: [
        {
          ...replyFixture.stopped_processes[0],
          id: "proc_b22b",
          name: "tests",
          command_preview: "npm test",
        },
      ],
    });
    expect(text).toContain("preview (npm run dev)");
    expect(text).toContain("tests (npm test)");
    expect(text).toContain("Keskustelua ei arkistoitu.");
    expect(
      archiveProcessRefusal("archive_process_stop_failed", {}),
    ).toBeUndefined();
  });
});
