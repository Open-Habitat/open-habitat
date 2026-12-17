// The dictation PCM worklet, served as a file of its own: the app's script
// policy allows only same-origin scripts, so it cannot be built from a blob.
class OhPcm extends AudioWorkletProcessor {
  constructor() {
    super();
    this.parts = [];
    this.length = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel) {
      this.parts.push(new Float32Array(channel));
      this.length += channel.length;
      if (this.length >= sampleRate / 10) {
        const out = new Float32Array(this.length);
        let at = 0;
        for (const p of this.parts) {
          out.set(p, at);
          at += p.length;
        }
        this.port.postMessage(out, [out.buffer]);
        this.parts = [];
        this.length = 0;
      }
    }
    return true;
  }
}
registerProcessor("oh-pcm", OhPcm);
