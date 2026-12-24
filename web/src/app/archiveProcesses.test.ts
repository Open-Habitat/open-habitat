import { describe, expect, it } from "vitest";
import refusalFixture from "../../../contracts/v1/examples/conversation-archive-refusal.json";
import replyFixture from "../../../contracts/v1/examples/conversation-archive-reply.json";
import {
  type ArchiveProcessInstance,
  archiveProcessNames,
  archiveProcessRefusal,
  readArchiveRefusalDetails,
  readStoppedProcesses,
  stoppedProcessesNotice,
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
    expect(readArchiveRefusalDetails(refusalFixture)).toEqual({
      processes: refusalFixture.processes,
      stopped_processes: refusalFixture.stopped_processes,
      remaining_processes: refusalFixture.remaining_processes,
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
