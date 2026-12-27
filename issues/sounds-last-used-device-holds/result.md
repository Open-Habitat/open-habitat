# Result: the device used last keeps the sound

The daemon no longer drops a tab's input from the comparison after five
minutes. While a tab of the device used last is heard from, its latest input
wins regardless of age; all open tabs play only when no heard tab has ever had
input, and closing or losing the used tab releases the sound to the device
used before it (or to all open tabs when none had input).

Everything else from `sounds-active-device` stays: the 150-second forget
period, the 32-tab bound, memory-only reports, the one-second tie with
visibility as its resolver, the session-storage tab id, the closing tab's
`left` speed-up, and the 1.5-second fallback to playing. `agentShow` and the
other users of the foreground-input signal keep their meaning. The active
contract is unchanged and no file is stored.

The rule is stated in the Settings › Sounds intro, the Settings index row, the
Explain card for Sounds, and the agent's UI reference, in Finnish, English,
Japanese, Simplified Chinese and Traditional Chinese.

## Checks

- Go table tests `TestActiveDeviceLastUsedHolds` (one fresh clock per case,
  covering every acceptance criterion), `TestActiveDeviceBoundsTabs` and
  `TestActiveDeviceHTTPBoundary`: passed, including with `-race` together with
  the `TestShow` cases.
- Browser: `attention-sound-active-device.spec.ts` passed with two contexts
  and two workers, and `--repeat-each 3` passed all 9 runs.
- Web: `test-focused.sh --area web` passed (352 files, 3120 tests), plus
  biome check and typecheck after the final spec edit.
- Contracts: `test-focused.sh --area contracts` passed and generated
  references are current.

Not checked: a real two-device installation.

## Changelog

- The attention sound now stays on the device you used last for as long as its tab stays open, instead of playing on every open device after five minutes without input.
