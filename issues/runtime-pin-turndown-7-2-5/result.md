# Result: deferred until the next page-reader release

Turndown 7.2.5 is still the npm `latest` release. The product now pins page-reader 0.2.0 (the research used 0.1.0), but the 0.2.0 release still depends on Turndown 7.2.0 exactly and resolves the browser build from inside its own package. Neither pin changed here. The issue stays open.

## Decisions for later review

- Raise Turndown in the next upstream page-reader release, then raise both product pins and verify browser extraction and consumer resolution. A root-only bump would retain the old copy for `read_page`. A product-local override could force the change, but Habitat maintains the reader and can test and publish the intended dependency at its source instead.
