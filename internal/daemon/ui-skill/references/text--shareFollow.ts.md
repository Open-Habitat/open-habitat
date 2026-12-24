# text/shareFollow.ts

Generated from web/src/text/shareFollow.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// A share that follows its output: what its owner is told on the card and
// above the opened output, and what its recipient is told. `at` reads inside
// a sentence ("klo 14.20"), `from` names a version by its time.
const fi = {
  at: (time: string) => `klo ${time}`,
  atDay: (day: string, time: string) => `${day} klo ${time}`,
  from: (time: string) => `klo ${time}`,
  fromDay: (day: string, time: string) => `${day} klo ${time}`,

  // The owner
  promise:
    "Jaat tuotoksen, et yhtä versiota. Kun agentti tekee uuden version, valitut henkilöt näkevät sen heti, ja voit palata aiempaan. Julkinen linkki ei päivity itsestään.",
  follows: "Muut näkevät tämän. Uudet versiot menevät jakoon itsestään.",
  ruled:
    "Muut näkevät tämän. Palvelimen sääntö on asettanut päivitykset tauolle.",
  ruledWaiting: (from: string) =>
    `Ei jaossa: palvelimen sääntö on asettanut päivitykset tauolle. Muut näkevät version ${from}.`,
  held: "Muut näkevät tämän. Uudet versiot odottavat.",
  went: (at: string) => `Meni jakoon ${at}`,
  wentBack: (at: string) =>
    `Palautit tämän jakoon ${at}. Uudet versiot odottavat.`,
  goBack: (from: string) => `Palauta ${from}`,
  waiting: (from: string) => `Ei jaossa. Muut näkevät version ${from}.`,
  waitingLinked: (from: string) =>
    `Et jaa tätä henkilöille. He näkevät version ${from}.`,
  going: (from: string) =>
    `Menossa jakoon. Muut näkevät vielä version ${from}.`,
  delayed: (from: string) =>
    `Ei ole vielä päässyt jakoon. Muut näkevät version ${from}.`,
  resume: "Jaa tämä ja jatka",
  resumeVersion: (from: string) => `Jaa versio ${from} ja jatka`,
  resumeHere: "Jatka päivityksiä",
  retry: "Yritä uudelleen",
  takenBack: "Vedit takaisin jaosta",
  unshared: "Ei ollut jaossa",
  earlier: "Aiempi versio, ei enää jaossa",
  ended: (at: string) => `Lopetit jaon ${at}. Kukaan muu ei enää näe tätä.`,
  endedPublic: (at: string) => `Lopetit jaon ${at}. Julkinen linkki toimii.`,
  frozen: "Muut näkevät tämän version. Uudet versiot eivät mene jakoon.",
  start: "Päivitä jakoa uusilla versioilla",
  linkHere: "Julkinen linkki näyttää tämän version",
  linkOld: (from: string) => `Julkinen linkki näyttää yhä version ${from}`,
  moveLink: "Vie linkkiin",
  linkLeft: "Julkinen linkki näyttää yhä tämän version kaikille, joilla se on.",
  withdrawLink: "Poista linkki käytöstä",
  moveLinkTo: (from: string) => `Vie linkki versioon ${from}`,
  versionGone:
    "Tätä versiota ei enää ole, joten siihen ei voi palata. Jako pysyi ennallaan.",
  notFollowable:
    "Tästä tuotoksesta ei tiedetä, mikä on sen uusi versio. Jako pysyi ennallaan.",
  alreadyFollowed:
    "Tämän tuotoksen toinen jako päivittyy jo uusilla versioilla. Jako pysyi ennallaan.",
  failed: "Muutosta ei voitu vahvistaa. Tarkista tila hetken päästä.",
  updating: "Uudet versiot menevät jakoon itsestään",
  paused: "Päivitykset ovat pysähdyksissä",
  versions: "Versiot",
  firstVersion: "Ensimmäinen versio",
  noNote: "Uusi versio",
  visible: "Näkyy muille",
  restore: "Palauta tämä",
  restoreVersion: (from: string) => `Palauta jakoon versio ${from}`,

  // The recipient
  shared: (at: string) => `Jaettu ${at}`,
  fresh: (state: string) => `Uusi · ${state}`,
  updated: (at: string) => `Päivitetty ${at}`,
  ownerWentBack: (owner: string, at: string) =>
    `${owner} palautti aiemman version ${at}`,
  updatesItself: (owner: string) =>
    `Päivittyy itsestään, kun ${owner} saa agentilta uuden version. Voit katsoa, et muuttaa.`,
  viewOnly: "Voit katsoa, et muuttaa.",
  reading: "Luet aiempaa versiota.",
  readingChange: (change: string) => `${change}. Luet aiempaa versiota.`,
  readingGone: "Näkemäsi versio ei ole enää jaossa.",
  showCurrent: "Näytä nykyinen",
  changed: "Muuttui:",
  readGone: "Aiemmin lukemasi uudempi versio ei ole enää jaossa.",
  endedHead: "Ei enää aukea",
  endedWithdrawn: (owner: string, at: string) => `${owner} lopetti jaon ${at}`,
  endedDeleted: (at: string) => `Tuotos poistettiin ${at}`,
  endedHelp: (owner: string) =>
    `${owner} voi jakaa sen uudelleen, jos tarvitset sitä.`,
  dismiss: (title: string) => `Poista listalta: ${title}`,
  news: (place: string, count: number) =>
    count === 1
      ? `${place}, 1 uusi tai päivitetty jako`
      : `${place}, ${count} uutta tai päivitettyä jakoa`,
};

export const shareFollowText = catalog(fi, {
  at: (time: string) => `at ${time}`,
  atDay: (day: string, time: string) => `on ${day} at ${time}`,
  from: (time: string) => `from ${time}`,
  fromDay: (day: string, time: string) => `from ${day}, ${time}`,

  promise:
    "You’re sharing the output, not one version. When the agent makes a new version, the people you selected see it right away, and you can go back. A public link doesn’t update by itself.",
  follows: "Others see this. New versions are shared automatically.",
  ruled: "Others see this. A server rule has paused updates.",
  ruledWaiting: (from: string) =>
    `Not shared: a server rule has paused updates. Others see the version ${from}.`,
  held: "Others see this. New versions are on hold.",
  went: (at: string) => `Shared ${at}`,
  wentBack: (at: string) =>
    `You went back to this version ${at}. New versions are on hold.`,
  goBack: (from: string) => `Go back to the version ${from}`,
  waiting: (from: string) => `Not shared. Others see the version ${from}.`,
  waitingLinked: (from: string) =>
    `Not shared with people. They see the version ${from}.`,
  going: (from: string) =>
    `Being shared. For now, others see the version ${from}.`,
  delayed: (from: string) =>
    `Couldn’t be shared yet. Others see the version ${from}.`,
  resume: "Share this and resume updates",
  resumeVersion: (from: string) =>
    `Share the version ${from} and resume updates`,
  resumeHere: "Resume updates",
  retry: "Try again",
  takenBack: "You took this back from the share",
  unshared: "Wasn’t shared",
  earlier: "Earlier version, no longer shared",
  ended: (at: string) =>
    `You stopped sharing ${at}. No one else can see this now.`,
  endedPublic: (at: string) =>
    `You stopped sharing ${at}. The public link still works.`,
  frozen: "Others see this version. New versions aren’t shared.",
  start: "Share new versions too",
  linkHere: "The public link shows this version",
  linkOld: (from: string) => `The public link still shows the version ${from}`,
  moveLink: "Update the link",
  linkLeft: "The public link still shows this version to anyone who has it.",
  withdrawLink: "Turn off the link",
  moveLinkTo: (from: string) => `Move the link to the version ${from}`,
  versionGone:
    "This version no longer exists, so you can’t go back to it. Sharing hasn’t changed.",
  notFollowable:
    "Habitat can’t tell which output is a new version of this one. Sharing hasn’t changed.",
  alreadyFollowed:
    "Another share of this output already follows new versions. Sharing hasn’t changed.",
  failed: "Couldn’t confirm the change. Check the status in a moment.",
  updating: "New versions are shared automatically",
  paused: "Updates are paused",
  versions: "Versions",
  firstVersion: "First version",
  noNote: "New version",
  visible: "Others see this",
  restore: "Go back to this",
  restoreVersion: (from: string) => `Go back to sharing the version ${from}`,

  shared: (at: string) => `Shared ${at}`,
  fresh: (state: string) => `New · ${state}`,
  updated: (at: string) => `Updated ${at}`,
  ownerWentBack: (owner: string, at: string) =>
    `${owner} went back to an earlier version ${at}`,
  updatesItself: (owner: string) =>
    `Updates automatically when ${owner}’s agent makes a new version. You can view it but not change it.`,
  viewOnly: "You can view this but not change it.",
  reading: "You’re reading an earlier version.",
  readingChange: (change: string) =>
    `${change}. You’re reading an earlier version.`,
  readingGone: "The version you’re looking at is no longer shared.",
  showCurrent: "Show current version",
  changed: "What changed:",
  readGone: "The newer version you read earlier is no longer shared.",
  endedHead: "No longer available",
  endedWithdrawn: (owner: string, at: string) =>
    `${owner} stopped sharing this ${at}`,
  endedDeleted: (at: string) => `The output was deleted ${at}`,
  endedHelp: (owner: string) =>
    `${owner} can share it with you again if you need it.`,
  dismiss: (title: string) => `Remove ${title} from the list`,
  news: (place: string, count: number) =>
    count === 1
      ? `${place}, 1 new or updated share`
      : `${place}, ${count} new or updated shares`,
});

```
