// What happens after a press: the person, the script and the agent's loop.
// One mutable story per moment; the page redraws on every change.
import { SAMPLE as SAMPLE_ASK, type Moment, type Outcome, outcome, type Rule, ruleOf, SCRIPTS, type Sid, START } from "./text";

const SCRIPT_MS = 1700;
const TURN_MS = 3600;
const BOOT_MS = 1100;
const LONG_WORK_MS = 16000;

export type Res = { id: string; sid?: Sid; cmd: string; state: "held" | "running" | "finished" | "cancelled"; exit?: number; out: string; at: number; time: string; note?: string };
export type Item =
  | { id: string; who: "me" | "agent" | "guest"; text: string; time: string }
  | { id: string; who: "live" }
  | { id: string; who: "cmd"; res: Res }
  | { id: string; who: "wait"; sid: Sid; dead?: boolean };
/** off: no Pi process. wait: inside a turn, held by the button (direction 3). */
export type Agent = "off" | "rest" | "work" | "wait";
export type Log = { id: number; who: "Sinä" | "Skripti" | "Agentti"; text: string; time: string; costs?: boolean };

export const asRead = (r: Res) => {
  const text = r.out ? `\`\`\`\n${r.out}\n\`\`\`` : "(no output)";
  return `Ran \`${r.cmd}\`\n${text}${r.state === "cancelled" ? "\n\n(command cancelled)" : r.exit ? `\n\nCommand exited with code ${r.exit}` : ""}`;
};

export class Sim {
  items: Item[] = [];
  offers: Sid[] = [];
  removed?: Sid;
  agent: Agent = "rest";
  draft = "";
  log: Log[] = [];
  presses = 0;
  calls = 0;
  running?: Res;
  /** Results the agent has not read (direction 1) and the one on its way (2). */
  unread: Res[] = [];
  queued?: Res;
  read: { how: string; text: string }[] = [];
  last: Partial<Record<Sid, Res>> = {};
  force?: Outcome;
  guest: boolean;
  private n = 0;
  private min: number;
  private yesterday = "";
  private broken: Outcome;
  private told: Res[] = [];
  private ending = false;
  private timers = new Map<string, number>();

  constructor(readonly dir: number, readonly moment: Moment, private changed: () => void) {
    this.guest = moment === "shared";
    this.min = START[moment];
    this.broken = moment === "morning" ? "crash" : moment === "publish" || moment === "stopped" ? "ok" : "bug";
    if (moment === "morning") this.yesterday = "eilen ";
    this.setUp();
    this.yesterday = "";
  }

  /* ---- the story so far ---- */
  private setUp() {
    const { dir, moment: m } = this;
    const say = (who: "me" | "agent", text: string, time: string) => this.items.push({ id: this.id(), who, text, time: this.yesterday + time });
    const ran = (time: string, note?: string): Res => ({ id: this.id(), sid: "check", cmd: SCRIPTS.check.cmd, state: "finished", ...outcome("check", "ok"), at: 0, time: this.yesterday + time, note });
    if (m === "publish") {
      say("me", "Ohjelma on nyt valmis. Voiko sivun julkaista?", "21.36");
      say("agent", [
        "Kyllä. Kaikki 14 linkkiä toimivat. Lisäsin kentän ylle painikkeen, jolla viet sivun julki, kun haluat.",
        "Kyllä. Kaikki 14 linkkiä toimivat. Lisäsin kentän ylle painikkeen, jolla viet sivun julki. Kun se on viety, avaan julkisen sivun ja tarkistan sen.",
        "Kyllä. Kaikki 14 linkkiä toimivat. Vie sivu julki tästä, kun olet valmis. Tarkistan sen jälkeen julkisen sivun ja kirjoitan tiedotteen.",
      ][dir], "21.37");
      if (dir < 2) { this.offers = ["publish", "check"]; this.last.check = ran("21.20"); this.agent = "rest"; }
      else { this.items.push({ id: this.id(), who: "wait", sid: "publish" }); this.agent = "wait"; }
      this.logAt("21.37", "Agentti", dir < 2 ? "Vastasi ja jäi lepäämään." : "Pysähtyi odottamaan painallusta.");
      return;
    }
    if (m === "work" ) {
      say("me", "Tee sivusta myös ruotsinkielinen versio ja tulostettava ohjelma. Minä korjaan tekstejä.", "21.00");
      if (dir < 2) {
        this.offers = ["check"];
        this.last.check = ran("20.52");
        this.agent = "work";
        this.items.push({ id: this.id(), who: "live" });
        this.logAt("21.00", "Agentti", "Aloitti työn viestistäsi.", true);
        this.later("turn", LONG_WORK_MS, () => this.endTurn("Ruotsinkielinen sivu ja tulostettava ohjelma ovat valmiit."));
      } else {
        say("agent", "Ruotsinkielinen sivu on valmis. Korjaa tekstit loppuun ja paina sitten. Teen tulostettavan ohjelman vasta sen jälkeen, jotta siihen tulevat oikeat tekstit.", "21.04");
        this.items.push({ id: this.id(), who: "wait", sid: "check" });
        this.agent = "wait";
        this.logAt("21.00", "Agentti", "Aloitti työn viestistäsi.", true);
        this.logAt("21.04", "Agentti", "Pysähtyi kesken työn. Ohjelma odottaa.");
      }
      return;
    }
    say("me", "Tarkista kesäjuhlan sivun linkit. Kirjoitan itse ohjelman loppuun.", "20.14");
    say("agent", [
      "Kaikki 14 linkkiä toimivat. Tein tarkistuksesta painikkeen kentän ylle. Voit ajaa sen aina, kun olet muuttanut sivua.",
      "Kaikki 14 linkkiä toimivat. Tein tarkistuksesta painikkeen kentän ylle. Jos jokin hajoaa, korjaan sen heti.",
      "Kaikki 14 linkkiä toimivat. Kirjoita ohjelmaa ja paina, kun haluat tarkistuksen. Odotan tässä.",
    ][dir], "20.15");
    this.logAt("20.15", "Agentti", dir < 2 ? "Vastasi ja jäi lepäämään." : "Pysähtyi odottamaan painallusta.", true);
    this.logAt("20.22", "Sinä", "Painoit: Tarkista linkit");
    const first = ran("20.22", dir === 0 ? "Agentti ei ole lukenut tätä." : dir === 2 ? "Agentti jatkoi tästä." : undefined);
    if (dir < 2) {
      this.offers = ["check"];
      this.last.check = first;
      if (dir === 0) { this.items.push({ id: this.id(), who: "cmd", res: first }); this.unread = [first]; }
      this.logAt("20.22", "Skripti", dir === 0 ? "Valmis. Tulos jäi keskusteluun." : "Valmis. Agentille ei kerrottu.");
      this.agent = m === "evening" || m === "shared" ? "rest" : "off";
    } else {
      this.items.push({ id: this.id(), who: "cmd", res: first });
      say("agent", "Kaikki toimivat edelleen. Paina uudelleen, kun olet muuttanut lisää.", "20.22");
      this.items.push({ id: this.id(), who: "wait", sid: "check", dead: m === "stopped" });
      this.agent = m === "stopped" ? "off" : "wait";
      this.logAt("20.22", "Agentti", "Luki tuloksen, vastasi ja jäi taas odottamaan.", true);
    }
    if (m === "stopped") this.logAt("22.05", "Sinä", dir === 2 ? "Pysäytit agentin. Odotus päättyi." : "Pysäytit agentin.");
    if (m === "morning") this.logAt("8.05", "Agentti", dir === 2 ? "On odottanut koko yön. Se ei kuluttanut kiintiötä." : "Ei ole käynnissä. Yöllä ei tapahtunut mitään.");
  }

  /* ---- small helpers ---- */
  private id() { return `i${++this.n}`; }
  get now() { return `${Math.floor(this.min / 60)}.${String(this.min % 60).padStart(2, "0")}`; }
  private logAt(time: string, who: Log["who"], text: string, costs = false) { this.log.push({ id: ++this.n, who, text, time: this.yesterday + time, costs }); }
  private add(who: Log["who"], text: string, costs = false) { this.logAt(this.now, who, text, costs); }
  private later(key: string, ms: number, f: () => void) { this.cancel(key); this.timers.set(key, window.setTimeout(() => { f(); this.changed(); }, ms)); }
  private cancel(key: string) { clearTimeout(this.timers.get(key)); this.timers.delete(key); }
  dispose() { for (const t of this.timers.values()) clearTimeout(t); }
  private put(item: Item) {
    const live = this.items.findIndex((i) => i.who === "live");
    if (live < 0) this.items.push(item); else this.items.splice(live, 0, item);
  }
  private dropLive() { this.items = this.items.filter((i) => i.who !== "live"); }
  private dropWait() { this.items = this.items.filter((i) => i.who !== "wait"); }
  set(p: Partial<Pick<Sim, "draft" | "force">>) { Object.assign(this, p); this.changed(); }
  private rule(r: Res): Rule { return r.sid && !(this.dir === 2 && this.agent !== "wait") ? ruleOf(this.dir, r.sid) : "next"; }

  /* ---- the button ---- */
  /** Publishing is put in the field, so that a stray press sends nothing out. */
  press(sid: Sid) {
    if (this.running) return;
    if (sid === "publish" && this.dir < 2) return this.set({ draft: `!${SCRIPTS.publish.cmd}` });
    this.run(SCRIPTS[sid].cmd);
  }
  run(cmd: string) {
    if (this.running) return;
    this.draft = "";
    this.presses++;
    this.min += 3;
    const sid = (Object.keys(SCRIPTS) as Sid[]).find((s) => SCRIPTS[s].cmd === cmd);
    const res: Res = { id: this.id(), sid, cmd, state: this.agent === "off" ? "held" : "running", out: "", at: Date.now(), time: this.now };
    this.running = res;
    this.add("Sinä", sid ? `Painoit: ${SCRIPTS[sid].label}` : "Kirjoitit komennon");
    if (this.rule(res) !== "failure") this.put({ id: res.id, who: "cmd", res });
    const go = () => { res.state = "running"; res.at = Date.now(); this.later("script", SCRIPT_MS, () => this.finish(res)); };
    if (this.agent === "off") this.later("script", BOOT_MS, () => { this.agent = "rest"; this.add("Agentti", "Käynnistyi ajamaan komennon. Vuoroa se ei aloittanut."); go(); });
    else go();
    this.changed();
  }
  stopScript() {
    const res = this.running;
    if (!res) return;
    this.cancel("script");
    this.running = undefined;
    this.min += 1;
    res.state = "cancelled";
    this.add("Sinä", "Pysäytit skriptin.");
    if (res.sid) this.last[res.sid] = res;
    if (this.rule(res) === "next") this.keep(res);
    else if (this.agent === "wait") res.note = "Agentti odottaa yhä. Voit painaa uudelleen.";
    this.changed();
  }
  private finish(res: Res) {
    this.running = undefined;
    Object.assign(res, outcome(res.sid, this.force ?? (res.sid === "check" ? this.broken : "ok")), { state: "finished" });
    if (res.sid) this.last[res.sid] = res;
    const rule = this.rule(res);
    this.add("Skripti", res.exit ? `Päättyi paluuarvoon ${res.exit}.` : "Valmis.");
    if (rule === "next") return this.keep(res);
    if (rule === "wait") { res.note = `Agentti jatkoi tästä ${this.now}.`; return this.resume([res]); }
    if (rule === "failure" && !res.exit) return this.add("Agentti", "Ei saa tästä tietoa.");
    if (rule === "failure") this.put({ id: res.id, who: "cmd", res });
    if (this.agent === "work") {
      if (this.queued) this.queued.note = "Agentti sai tämän sijasta uudemman tuloksen.";
      this.queued = res;
      res.note = "Agentti on työssä. Se lukee tämän seuraavassa välissä.";
      this.add("Agentti", "On työssä. Tulos odottaa seuraavaa väliä.");
      this.cancel("turn"); // the turn takes this in before it ends
      this.later("gap", 2600, () => this.gap());
      return;
    }
    res.note = `Agentti sai tämän heti ${this.now}.`;
    this.turn([res], "Sai tuloksen heti ja aloitti vuoron.");
  }
  private keep(res: Res) {
    this.unread.push(res);
    res.note = this.agent === "work" ? "Agentti ei näe tätä kesken työnsä. Se lukee tämän vuoron jälkeen, kun kirjoitat sille." : "Agentti ei ole lukenut tätä.";
    this.add("Agentti", this.agent === "work" ? "Jatkaa työtään eikä näe tulosta." : "Lepää. Se ei tiedä tästä vielä.");
    // The person mends what the check found, or not; the next check tells.
    if (this.moment !== "morning") this.broken = "ok";
  }
  private gap() {
    const res = this.queued;
    if (!res || this.agent !== "work") return;
    this.queued = undefined;
    this.told.push(res);
    res.note = `Agentti luki tämän työn välissä ${this.now}.`;
    this.read = [{ how: "Agentti luki työn välissä", text: asRead(res) }];
    this.calls++;
    this.add("Agentti", "Luki viimeisimmän tuloksen työn välissä.", true);
    if (this.ending) this.later("turn", TURN_MS, () => this.endTurn(this.answer(this.told)));
    else this.later("turn", TURN_MS * 2, () => this.endTurn(`${this.answer(this.told)}\n\nRuotsinkielinen sivu ja tulostettava ohjelma ovat valmiit.`));
  }

  /* ---- the agent ---- */
  private begin(reads: Res[], how: string, message?: string) {
    this.calls++;
    this.ending = true;
    this.told = reads;
    this.agent = "work";
    this.items.push({ id: this.id(), who: "live" });
    const parts = reads.map(asRead);
    if (message) parts.push(message);
    this.read = parts.map((text) => ({ how: "Agentti luki", text }));
    this.add("Agentti", how, true);
    this.later("turn", TURN_MS, () => this.endTurn(this.answer(this.told, message)));
  }
  private turn(reads: Res[], how: string, message?: string) { this.begin(reads, how, message); }
  /** Direction 3: the same turn goes on. */
  private resume(reads: Res[], message?: string) {
    this.dropWait();
    this.begin(reads, reads.length ? "Sai tuloksen ja jatkoi samaa työtä." : "Sai viestisi ja jatkoi samaa työtä.", message);
  }
  private answer(reads: Res[], message?: string): string {
    const r = reads.at(-1);
    const many = reads.length > 1 && this.dir === 0 ? `Luin ${reads.length} tulosta. ` : "";
    if (!r) return message === SAMPLE_ASK ? "En ole nähnyt uutta tulosta. Tarkistin linkit itse, ja kaikki toimivat." : "Selvä.";
    if (r.sid === "publish") return r.exit ? "Palvelin ei vastannut, joten sivua ei viety. Mitään ei muuttunut. Kokeile hetken päästä uudelleen." : "Sivu on julki. Avasin sen osoitteesta yhdistys.example/kesajuhla, ja kaikki linkit toimivat sielläkin.";
    if (r.state === "cancelled") return `${many}Viimeisin tarkistus pysäytettiin, joten en tiedä, toimivatko linkit.`;
    if (r.exit === 2) return `${many}Linkeissä ei ole vikaa, vaan skripti etsi sivua vanhasta paikasta. Korjasin polun muotoon \`sivu/kesajuhla.html\`.`;
    if (r.out.length > 1000) return `${many}Korjasin linkit \`/kartta\` ja \`/arkisto/2019/ohjelma\`.`;
    if (r.exit) return `${many}Karttasivun nimi oli muuttunut. Korjasin linkin \`/kartta\` riville 42.`;
    const bug = reads.findLast((x) => x.exit);
    return `${many}${bug ? "Yhdessä niistä oli vika, mutta viimeisimmässä kaikki linkit toimivat. En muuttanut mitään." : "Kaikki linkit toimivat."}`;
  }
  private endTurn(text: string) {
    this.dropLive();
    this.min += 1;
    this.broken = "ok";
    this.told = [];
    this.ending = false;
    if (this.dir === 2 && this.moment === "evening" || this.dir === 2 && this.moment === "morning") {
      this.items.push({ id: this.id(), who: "agent", text: `${text} Paina uudelleen, kun olet muuttanut lisää.`, time: this.now }, { id: this.id(), who: "wait", sid: "check" });
      this.agent = "wait";
      this.add("Agentti", "Vastasi ja jäi taas odottamaan.");
      return;
    }
    if (this.dir === 2 && this.moment === "work") text += "\n\nTulostettava ohjelma on nyt valmis.";
    this.items.push({ id: this.id(), who: "agent", text, time: this.now });
    this.agent = "rest";
    this.add("Agentti", "Vastasi ja jäi lepäämään.");
    for (const r of this.unread) r.note = "Agentti ei ole lukenut tätä.";
    if (this.queued) { const q = this.queued; this.queued = undefined; q.note = `Agentti sai tämän heti ${this.now}.`; this.turn([q], "Sai odottaneen tuloksen ja aloitti vuoron."); }
  }
  interrupt() {
    this.cancel("turn"); this.cancel("gap");
    this.dropLive();
    this.add("Sinä", this.agent === "wait" ? "Pysäytit agentin. Odotus päättyi." : "Pysäytit agentin.");
    if (this.running && this.agent === "wait") this.stopScript();
    this.items = this.items.map((i) => (i.who === "wait" ? { ...i, dead: true } : i));
    if (this.queued) { this.queued.note = "Agentti ei ole lukenut tätä."; this.unread.push(this.queued); this.queued = undefined; }
    this.agent = "rest";
    this.changed();
  }
  skip() { this.min += 1; this.add("Sinä", "Annoit luvan jatkaa ilman tulosta."); this.resume([], "(The person chose to go on without running it.)"); this.changed(); }
  send(text: string) {
    this.draft = "";
    this.min += 1;
    const who = this.guest ? "guest" : "me";
    this.put({ id: this.id(), who, text, time: this.now });
    this.add("Sinä", this.guest ? "Kirjoitit agentille vieraana." : "Kirjoitit agentille.");
    if (this.agent === "work") {
      this.calls++;
      this.read = [{ how: "Agentti luki työn välissä", text }];
      this.add("Agentti", this.unread.length ? "Luki viestisi työn välissä, mutta ei painikkeen tulosta." : "Luki viestisi työn välissä.", true);
    } else if (this.agent === "wait") this.resume([], text);
    else {
      this.dropWait();
      const reads = this.unread;
      this.unread = [];
      for (const r of reads) r.note = `Agentti luki tämän ${this.now}.`;
      this.turn(reads, reads.length ? `Aloitti vuoron ja luki ${reads.length === 1 ? "yhden tuloksen" : `${reads.length} tulosta`} viestisi kanssa.` : "Aloitti vuoron viestistäsi.", text);
    }
    this.changed();
  }
  remove(sid: Sid) { this.offers = this.offers.filter((s) => s !== sid); this.removed = sid; this.changed(); }
  restore() { if (this.removed) this.offers = [this.removed, ...this.offers]; this.removed = undefined; this.changed(); }
}
