# Result and remaining acceptance

The new own-machines rule keeps the personal card and saved machines, shows the administrator pause and the remote key removal command, and omits new managed connection actions. The agent resources list likewise keeps saved machines without claiming they are reachable or suggesting a new managed connection. Integration tiles keep the site reason but no longer show an unusable Connect button when a site rule suppresses all choices.

## Cross-feature review

| Rule family | Where the ordinary-person behavior lives and what remains |
| --- | --- |
| AI routes and own keys | The model and AI-account paths use effective choices, and stale turns already have a reason and alternative. Browser coverage exercises pause and restore and checks that saved keys remain removable. Verify onboarding with no allowed choices and the difference between no usable installation route and a saved personal choice across both model pickers. |
| Mail and iCloud, Microsoft, Google and Dropbox | Accounts stay visible with reason, allowed level changes and Remove. The tile change hides Connect when the rule offers nothing. Connected-account add/re-authorize controls and setup/onboarding are separate entry points; audit those across a partial ceiling, an empty registration intersection and a missing registration. |
| Shared conversations and public links | Existing journeys keep grants/publications visible, with withdrawal and normal access checks on restoration. The share tools and stale guest/write responses need the same check as the settings cards. File size limits affect new offers rather than pausing existing ones. |
| Experiments | The settings show the person's kept choice when the site masks it. Existing journeys cover opt-in versus exclusion and restoration. Verify all experiment-owned launchers and stale operations, not just the settings row. |
| Server browser, page reader and editor | Managed browser and editor already have feature-specific site-off and missing-setup states; the page-reader extension reports its refusal in the conversation. These consumers use separate refusal codes (`browser_site_off`, `read_page_site_off`, editor site-off state) rather than one consistently rendered `capability_off` flow. Check the no-save and built-in-only ceilings and the fallback action in a real ordinary-person journey. |
| Own machines and schedules | The personal machines page distinguishes not installed, not connected and site pause. Schedules remain listed and their cleanup is independent of the site switch. See the dedicated result files for the lifecycle checks. |

The web checks and focused Rules browser suite pass. The latter covers a mix of Finnish and US/UK English, desktop and phone, and verifies that Explain holds back saving until the person leaves Explain. The full end-to-end acceptance across all feature families remains open; in particular, a broken rules snapshot should not be presented as an intentional administrative pause on the personal machines card.

## Decisions for later review

- Retain the current settings cards instead of introducing a new policy page for ordinary people. The reason is useful at the affected setting and needs no administrator attribution or usage data.
- The full cross-feature acceptance is not established by the current browser coverage. Finish the remaining entry-point and stale-tool checks in this issue; a uniform explanation across the tool paths involves multiple independent consumers and is not a copy-only change. Do not mark the issue done just because the own-machines journey and integration tile are covered.
