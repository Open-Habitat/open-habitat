import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  renderSound,
  SAMPLE_RATE,
  type SoundLength,
  soundDuration,
  soundIds,
  soundStrikes,
} from "./soundSynth";

// SHA-256 over interleaved 16-bit PCM rendered independently by direction A
// of 2026-11-29-aanet-laatu-2/candidates.mjs. These protect the accepted
// voicing (register, modes, envelopes and room) across all ten sounds and
// both lengths. Update only for a deliberate change to the selected sound.
const accepted: Record<string, string> = {
  "kalimba/short":
    "442e39f5a7485e175906b6c198e3aca77449dd2d66a2a92c615a20c1927580f5",
  "kalimba/long":
    "1f2c241c70d649f69d0258db53375499ab3839a31de210da0b6a9fcaa10c0470",
  "marimba/short":
    "836754f562c77a72459d743637629763fb3d7d33f699279499347050a7d45444",
  "marimba/long":
    "8539e504a111a7d7c0f27df1f758c89cc326f759540210ce4b8fed90cf7b49cb",
  "vibrafoni/short":
    "f960f28301de3fc951aa4f7edfd89e135a7cc7b6b4443d5497ca3c75aa82fb70",
  "vibrafoni/long":
    "bd3baa9736bd4a892b0e92aef68f2ed1e1eb4e8df8fbfb1bc14e831fe159eac1",
  "tunnus-puu/short":
    "3ab0b09603b953fe6945aadf33db993d7624adc5303490a7b7584e54850f182d",
  "tunnus-puu/long":
    "e19c280958ba7d5318729eccf87715be19fa0ff5a2016ac47ef621aa74845d5f",
  "pisara/short":
    "b331e52158853be3fd18ead3faf059d317a9375b03b6dca0fa62a239425165bc",
  "pisara/long":
    "1d48af619fdcf79a29269b059716db29dda22d7c4d6d8711b5c02ee2f4aa03d0",
  "lasit/short":
    "3840ac5b69811eb5df1f7c9a2bec147b58eb4565ed947d3779b8399479a1b38e",
  "lasit/long":
    "efcdf817ea61ec945c32e009abefeb9893a348be8875ffd3069188b591ce024a",
  "tuulikello/short":
    "56b358d29a7cf67374da1c8b46acad79834f173e0ecde68345338386735a85f4",
  "tuulikello/long":
    "d9c4c56f9642898fa941e267b7579da51846c297958e02853e28b6b9aaaa830c",
  "kuplat/short":
    "c83d63b44cac39c1dc5d12e31c6c13591430f7964d65db104cf5209950d5961a",
  "kuplat/long":
    "e6f60f282dabfd36d61c122154f6ef216899784c3df1573f7e4b25b061ea7e3c",
  "kulho/short":
    "43de2ed4c0c5aa45868ce11ef25970d08a2adfb9fcb8d643e21fb43aa2e93924",
  "kulho/long":
    "772e46a315a84ff1d19a4d06ae9b50a2e8540942422afd9f925baf3f9a8efab7",
  "jaapuikot/short":
    "c0fc4067a5d81c3d229fb638c0a1cfa785b4977d58bc0c8744b54054670f7433",
  "jaapuikot/long":
    "35b3977c398c2eb1b8538d3ad9705fb8fadd657daf64bca4e2af3e1e57eb988e",
};

function fingerprint({
  left,
  right,
}: {
  left: Float32Array;
  right: Float32Array;
}) {
  const pcm = new Int16Array(left.length * 2);
  const q = (x: number) =>
    Math.max(-32768, Math.min(32767, Math.round(x * 32767)));
  for (let i = 0; i < left.length; i++) {
    pcm[2 * i] = q(left[i]);
    pcm[2 * i + 1] = q(right[i]);
  }
  return createHash("sha256").update(Buffer.from(pcm.buffer)).digest("hex");
}

describe("attention sounds", () => {
  for (const id of soundIds)
    for (const length of ["short", "long"] as SoundLength[])
      it(`${id} ${length} is the accepted render`, () => {
        const sound = renderSound(id, length);
        expect(sound.left.length).toBe(
          Math.round(soundDuration(id, length) * SAMPLE_RATE),
        );
        expect(fingerprint(sound)).toBe(accepted[`${id}/${length}`]);
      });

  it("a short sound is shorter than its long one, and every strike is inside it", () => {
    for (const id of soundIds) {
      expect(soundDuration(id, "short")).toBeLessThan(
        soundDuration(id, "long"),
      );
      for (const length of ["short", "long"] as SoundLength[])
        for (const s of soundStrikes(id, length))
          expect(s.at).toBeLessThan(soundDuration(id, length));
    }
  });
});
