# Site API discovery names the proxy

The discovery reply has two new fields, `proxy_url` and `ca_file`, beside the services. They come from the files that the running proxy publishes. If there are services but no published proxy, discovery answers 503 instead of handing out placeholders that no call could use. The environment guide reads both values from the reply and says plainly that a direct call sends the placeholder, not the key.

## Proof

`TestSiteAPIDiscoveryNamesTheProxy` covers the reply, a missing proxy or CA file, an address that is not on loopback, and an empty service list. The `ironproxy` and `cli` packages pass.

## Limits

Whether fresh agents now always use the proxy was not measured with a model.

## Trial

On an installation with a site API service, ask several fresh agents to find and call the service. Each call should go through the proxy.

## Decisions for later review

- The two fields are given once for all services, not in each entry, because there is one proxy.
- Discovery fails when the proxy is not running. The alternative, listing the services without a proxy, is the fault this issue describes.
