# Result

A returned first-message draft exists in the browser before a host conversation exists. Both opening paths now take the same exclusive claim on the exact shared draft versions their field displayed, before making a create request. They save the replacement before consuming the old draft. The daemon still checks delivery by command ID. Independent drafts can still start independent conversations.

The stale-tab Chromium regression withheld only the second tab's storage notifications. Before the fix, the second press produced another create request with a fresh key after the first copy was already in native history. After the fix, the host receives one create and one send. The test also exercises the IndexedDB fallback with Web Locks hidden. The case passed three times with Web Locks and three times using the IndexedDB fallback, at 4× CPU throttling and up to 250 ms host reply delay. The focused storage and composer tests cover concurrent claims, a failed replacement write, and a competing edit: if the other tab got there first, the typed words stay in the editor's tab and do not recreate the spent source.

This protects tabs in one browser storage partition. The browser test uses a synthetic host and does not claim delivery across devices or after deletion of browser storage.
