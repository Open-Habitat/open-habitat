# Result

A planned stop no longer retries a possibly received opening prompt merely because there is no matching native user row. If Pi may have received it, the conversation keeps the text with uncertain delivery. The person can send it or discard it. An opening prompt still held by Habitat before its first write can go on automatically. A matching row saved during shutdown settles the receipt, so it does not come back as an undelivered message.

## Proof and limits

`TestOpeningMessageAcrossDaemonRestart` failed on both v0.1.26 and `8428b4009`: a first-turn prompt without history was held for automatic replay on a planned restart, history from an unreaped writer was treated as final, and a hard kill reported certainly undelivered despite Pi receiving the prompt. The before-write and final-flush cases are controls. The fake Pi separates request receipt, native file creation, and process exit. The test also checks that the person can recover the kept text by explicitly sending it. The five cases pass with the fix. In total, 68 focused daemon tests passed with the race detector. The complete daemon-package run did not finish within its time budget.

A focused synthetic browser run also showed the kept prompt and its Send, Edit and Remove choices in Finnish and English at 390 and 1440 pixels. It used the real gateway and daemon, with a fake Pi that received the prompt but did not write the history.

The trial’s duplicate came from its own request interception harness: it forwarded a request and later released the original, so the daemon saw two requests. That is not evidence of a browser retry, nor of this daemon replay. The daemon regression test admits the prompt once. The fix cannot recover evidence a previous daemon version already erased when marking its queue safe to hand on. No installation was changed by this work. Independent review found no delivery defect and identified one coverage gap: recovery needed a test for history appearing while it waits on the old Pi’s writer fence. `TestOpeningHistoryAppearsWhileRecoveryWaitsForPi` forces that ordering, checks the accepted receipt and native-backed handle, and failed when the lookup was moved before the fence wait. A live daemon trial remains open.

## Decisions for later review

- **Keep the text when a prompt was handed off without a pre-write history offset.** An alternative was to retry when Pi and its file were both gone. A missing row does not prove that the opening prompt did not begin. Neither a missing RPC acknowledgement nor a missing turn event proves that Pi did not read the prompt. A native match positively settles it; a prompt that never left Habitat remains safe to hand on.
- **Preserve write stamps if shutdown cannot prove reaping.** An alternative was to mark the write unknown during shutdown and clear its stamp. Retaining the stamp lets startup recognize a late flush under the existing writer fence. The crash path discovers the history under that fence instead of relying on a path observed while Pi could still be writing.
- **Review first:** the distinction between an unstamped held message, a stamped opening prompt without a positive match, and a native match after reaping; the bounded close and writer-fence ordering; that existing queues for established sessions can still proceed.
