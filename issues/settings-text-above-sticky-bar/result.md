# Diagnosis

Not fixed yet. The phone bar (`.ah-mobile-toolbar` in `web/src/components/components.css`) sticks at `main`'s padding edge, 18 px below the top, and scrolled content paints in that padding. Every ordinary phone view that scrolls `main` has the gap, not only settings. The workspace page already covers it with a `::before` on the bar (`web/src/app/WorkspacePage.css`); the same cover on the general rule, left out for the conversation's floating buttons, would fix the rest. A cover wider than the bar would add sideways scroll where `main` has no padding.
