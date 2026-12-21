---
created: 2026-12-17
updated: 2026-12-21
type: bug
reporter: jari
status: fixed
priority: normal
provenance: chat
closed: 2026-12-21
---

# Service failure row in the connect dialog: text squeezed into a narrow middle column

## Description

Observed on the test server 17.12.2026 in 'Yhdistä tili: Microsoft 365'. The unified service failure row (status word / text / actions) is laid out as three columns inside the dialog: the status word 'Odottaa sinua' sits alone on the left, the message wraps into a narrow middle column of about five words per line, and 'Sulje' and 'Aloita alusta' sit on the right. In a dialog the row should use the width for the text (status above or beside, actions below or after), as the Sana design intends for narrow containers.
