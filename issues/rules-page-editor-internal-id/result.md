# Result

The Rules page reads people's names from the access list, as the Integrations page already did; both now use the same `usePeopleNames`. Two people with the same name are told apart by their account name, or by the id when an account has none. An id nobody on the list has is shown as it is. The attribution appears once the names are read, so the id does not flash first.

## Proof

`SiteRulesSettings.test.tsx`: a local administrator, two people of the same name, and an unknown id. The first two failed before the fix.

## Decisions for later review

- The account name is preferred to the id for telling two people apart, because an administrator recognises it. The alternative was the id always.
