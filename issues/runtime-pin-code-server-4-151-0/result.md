# Result

The optional editor profile pins both official code-server 4.151.0 standalone archives. Their bundled Node and editor remain separate from the core runtime. Habitat still lets the gateway handle authentication; the upstream password-cookie changes do not change that boundary.

Built and sealed the amd64 profile, ran its packaged code-server to confirm 4.151.0/Code 1.151.0, and verified the profile in the combined runtime manifest. The three native editor browser cases passed: workspace tree, extensions policy, and workspace resource freshness across a restored editor and sign-out. Release qualification still needs the arm64 archive and a native editor launch and workspace smoke on arm64.
