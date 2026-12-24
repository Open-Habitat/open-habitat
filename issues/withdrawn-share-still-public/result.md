# Result

A version taken back from the people, or never shared with them, that a public link still shows now says so on its card. It offers to turn the link off, or to move it to the version the people see; moving is left out when that version has a public link of its own. The line about the people no longer reads as if nobody saw the version.

## Proof

`view-share-follow.spec.ts` goes back with the link on the newer version, moves the link, and turns it off, on the real gateway. It failed before the fix on the missing state; all five cases pass, including axe and page width in Finnish and English at 1440 and 390 px.

## Decisions for later review

- Going back still leaves the link where it is and asks for a press. The alternative, moving the link along, would change what strangers see as a side effect of a decision about named people.
- An ordinary earlier version with the link on it keeps its plain line without buttons, because its newer version already offers to update the link.
