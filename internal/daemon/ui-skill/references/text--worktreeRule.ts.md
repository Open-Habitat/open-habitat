# text/worktreeRule.ts

Generated from web/src/text/worktreeRule.ts; do not edit.

```tsx
import { catalog } from "../i18n";

export const worktreeRuleText = catalog(
  {
    title: "Worktreiden siivoussääntö",
    advisory:
      "Tässä kokeilussa Habitat vain tarkistaa worktreet. Se ei poista niitä automaattisesti.",
    preview: "Esikatsele sääntöä",
    previewIntro:
      "Tarkistuspäivä on aikaisintaan viikon päästä. Tämä ei ole poistolupa. Jos automaattinen siivous joskus otetaan käyttöön, haara säilyy mutta työkopiosta ei tehdä kopiota roskakoriin.",
    enable: "Ota sääntö käyttöön",
    stop: "Lopeta sääntö",
    close: "Sulje esikatselu",
    keep: "Pidä",
    undo: "Kumoa",
    date: "Tarkista aikaisintaan",
    none: "Ei worktreitä tarkistettavaksi.",
    incomplete: "Tarkistus jäi kesken. Kaikkia worktreitä ei ehkä näy.",
    pending: "Odottaa seuraavaa tarkistusta.",
    notice: "Worktreiden siivouksen tulos",
    checkNotice: "Worktreiden tarkistuksen tulos",
    noRemoval: "Habitat ei poistanut worktreitä.",
    removed: (n: number) =>
      `Habitat siivosi ${n} ${n === 1 ? "worktreen" : "worktreetä"}.`,
    details: "Näytä tulos",
    estimated: "Työkopion arvioitu koko",
    restore: "Palauta…",
    confirm: "Palauta haarasta",
    cancel: "Peruuta",
    restoreIntro: (branch: string) =>
      `Habitat luo haarasta ${branch} uuden työkopion. Se ei palauta aiemman kansion paikallista ympäristöä.`,
    error:
      "Siivoussääntöä ei voitu lukea tai päivittää. Päivitä tulos ennen uutta yritystä.",
    retry: "Päivitä tulos",
    restoreUnavailable:
      "Haaraa tai työtilaa ei voi palauttaa. Tarkista Gitin worktree-listaus ja varmista, että haara on vielä tallessa.",
    restorePartial:
      "Palautus jäi kesken. Uusi kansio tai Gitin worktree-merkintä on voinut syntyä. Tarkista ne ennen uutta yritystä.",
    state: {
      waiting: "Odottaa",
      kept: "Jäi paikalleen",
      already_gone: "Oli jo poissa",
      needs_attention: "Tarkistettava",
      removed: "Siivottu",
      restored: "Palautettu",
    },
    reason: {
      taskfleet: "Taskfleet vastaa tästä worktreestä.",
      hidden: "Työtila on piilotettu.",
      missing: "Git tuntee worktreen, mutta kansiota ei enää ole.",
      locked: "Worktree on lukittu.",
      check_incomplete: "Habitat ei voinut tarkistaa kaikkia ehtoja.",
      changes: "Worktreessä on muutoksia tai tiedostoja Gitin ulkopuolella.",
      ignored: "Worktreessä on Gitin ohittamia tiedostoja.",
      not_merged: "Työ ei sisälly kokonaan yhdistämishaaraan.",
      review_only:
        "Paikalliset tarkistukset menivät läpi. Julkaisua ja jatkuvaa käyttämättömyyttä ei ole varmistettu.",
      workspace: "Worktree on myös oma työtilansa.",
      in_use: "Worktree on käytössä.",
      nested:
        "Worktreessä on toinen Git-varasto tai liitetty tiedostojärjestelmä.",
      git_state: "Gitissä on keskeneräinen toiminto tai piilossa olevaa työtä.",
      exception:
        "Valitsit Pidä. Viikko alkaa uudelleen, kun kumoat valinnan ja seuraava tarkistus menee läpi.",
      recheck:
        "Poikkeus on kumottu. Päivä lasketaan seuraavassa tarkistuksessa.",
      not_listed:
        "Worktree ei enää näy Gitin listalla. Habitat ei poistanut sitä.",
      removed: "Haara on tallessa. Voit luoda siitä uuden työkopion.",
      restored: "Haarasta luotiin uusi työkopio.",
    },
  },
  {
    title: "Worktree cleanup rule",
    advisory:
      "In this experiment Habitat only checks worktrees. It does not remove them automatically.",
    preview: "Preview rule",
    previewIntro:
      "The earliest review is a week from now. A review date is not permission to remove anything. If automatic cleanup is introduced later, it will keep the branch but won't save the checkout in Trash.",
    enable: "Enable rule",
    stop: "Stop rule",
    close: "Close preview",
    keep: "Keep",
    undo: "Undo",
    date: "Review no earlier than",
    none: "No worktrees to review.",
    incomplete:
      "The check didn't finish. Some worktrees may be missing from the list.",
    pending: "Waiting for the next check.",
    notice: "Worktree cleanup results",
    checkNotice: "Worktree check results",
    noRemoval: "Habitat didn't remove any worktrees.",
    removed: (n: number) =>
      `Habitat removed ${n} ${n === 1 ? "worktree" : "worktrees"}.`,
    details: "Show results",
    estimated: "Estimated checkout size",
    restore: "Restore…",
    confirm: "Restore from branch",
    cancel: "Cancel",
    restoreIntro: (branch: string) =>
      `Habitat creates a new checkout from ${branch}. It doesn't bring back the old directory's local environment.`,
    error:
      "Couldn't read or update the cleanup rule. Refresh the result before trying again.",
    retry: "Refresh result",
    restoreUnavailable:
      "Couldn't restore this branch or workspace. Check Git's worktree list and make sure the branch still exists.",
    restorePartial:
      "Restore didn't finish. It may have created a directory or a Git worktree entry. Check them before trying again.",
    state: {
      waiting: "Waiting",
      kept: "Stayed",
      already_gone: "Already gone",
      needs_attention: "Needs attention",
      removed: "Removed",
      restored: "Restored",
    },
    reason: {
      taskfleet: "Taskfleet owns this worktree.",
      hidden: "The workspace is hidden.",
      missing: "Git lists the worktree, but the directory is already gone.",
      locked: "The worktree is locked.",
      check_incomplete: "Habitat couldn't check all the conditions.",
      changes: "The worktree has changes or untracked files.",
      ignored: "The worktree has files Git ignores.",
      not_merged: "The integration branch doesn't contain all the work.",
      review_only:
        "The local checks passed. Publication and continuous inactivity haven't been verified.",
      workspace: "The worktree is also a workspace in its own right.",
      in_use: "The worktree is in use.",
      nested:
        "The worktree contains another Git repository or a mounted filesystem.",
      git_state: "Git has an unfinished operation or hidden work.",
      exception:
        "You chose Keep. The week starts again after you undo and the next check passes.",
      recheck: "Keep was undone. The next check sets the date.",
      not_listed: "Git no longer lists the worktree. Habitat didn't remove it.",
      removed:
        "The branch is still available. You can create a new checkout from it.",
      restored: "A new checkout was created from the branch.",
    },
  },
);

```
