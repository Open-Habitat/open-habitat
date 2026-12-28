---
created: 2026-12-28
updated: 2026-12-28
type: feature
reporter: jari
status: testing
priority: normal
---

# Find a page or text in a long PDF

## Description

A long PDF opened in Habitat can only be scrolled. To find a certain page or passage in a report of a hundred pages the person scrolls all the way or asks the agent. The pages are drawn as pictures, so the browser's own search finds nothing in them either, and a preview leaves out everything after page 200.

## Next action

In the PDF preview, wherever it opens (an output, an attachment, a file link):

- the present page and the number of pages, and a field to go to a page;
- search in the document's text: number of hits, next and previous, the hit's place marked on the page, the list of pages usable on a phone.

## Acceptance Criteria

- [x] "Go to page 73" takes one press and the number, by mouse, touch and keyboard, and the page number follows scrolling.
- [x] Search finds text on a page that has not been drawn yet, ignores case, finds a word that was split in the file's text runs or hyphenated at a line's end where the file allows it, and shows which hit of how many is shown. Next and previous move to it and mark it. Esc closes the search and gives the focus back.
- [x] A document without text (scanned pages) says so instead of "no hits"; a search still reading the document says how far it is.
- [x] Every page can be reached, also after page 200, without drawing them all.
- [x] A document of several hundred pages stays responsive, and nothing in the document runs.
