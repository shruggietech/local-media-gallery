# Brand integration

ShruggieTech maintains the Local Media Gallery identity under the `localmedia-gallery` brand slug. The gallery and website use the delivered Web/React interface assets, identity, and fonts. The gallery toolbar prioritizes folder and viewing controls. [Upstream brand repository](https://github.com/shruggietech/shruggie-brand)

The pinned [consumer contract](../../brand/kit/enforcement/consumer-contract.json) and [implementation guidance](../../brand/kit/enforcement/IMPLEMENTATION.md) define the delivered identity and interface rules. [Integration lock](../../brand/lock.json) identifies the exact archive and its provenance. Brand versions are independent of the software version.

Maintainers can check the installed kit with `npm run brand:verify` and inspect available upstream releases with `npm run brand:check`. Use `npm run brand:update` for an approved upstream repin. Governed files under `brand/kit/` come from that updater. [License notices](../../NOTICE)
