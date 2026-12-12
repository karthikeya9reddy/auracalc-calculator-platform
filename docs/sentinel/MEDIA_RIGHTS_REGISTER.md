# Sentinel media rights register

The table inventories substantial visual resources in the Reforge static artifact. It separates repository history from proof of authorship, permission or exclusive rights.

| Resource | Origin evidence | Distribution and unresolved questions |
| --- | --- | --- |
| Operator artwork, wide and mobile | `web/eclipse/operators-wide.webp` and `web/eclipse/operators-mobile.webp` appear in the Eclipse revision history. The project review records owner approval of the opening artwork. | An art-generation or source handoff record was unavailable in the shipped repository. Record the creator or generator, source inputs and applicable terms to close clearance. Owner approval establishes design acceptance. [Eclipse interaction review](../eclipse/interaction-review.md) |
| Brand mark | `web/icon.svg` is tracked as project artwork and used by the shared page chrome. The Reforge build contains the same file as the source tree. | Logo authorship and name clearance still require owner records. |
| Measure practice board | `web/measure/demo.svg` is a repository-tracked illustration shipped as the local practice resource. | This inventory records the asset path and provenance evidence. Photo + AI feature acceptance belongs to its separate review. |
| Mathematical diagrams and icons | The reviewed UI builds diagrams and icon paths from repository modules and calculation values. The project sources contain the rendering code. | Substantive third-party diagrams or art need asset-specific attribution and permission if introduced. Source citations alone do not supply redistribution rights. |
| DM Sans | `web/eclipse/dmsans-regular.woff2` ships with `dmsans-LICENSE.txt` and the copyright attribution. | SIL Open Font License 1.1. Preserve the included license and naming terms when distributing or modifying. [Upstream font directory](https://github.com/google/fonts/tree/main/ofl/dmsans) |
| Barlow Condensed | `web/eclipse/barlow-condensed-bold.woff2` ships with `barlow-LICENSE.txt` and the copyright attribution. | SIL Open Font License 1.1. Preserve the included license and naming terms when distributing or modifying. [Upstream font directory](https://github.com/google/fonts/tree/main/ofl/barlowcondensed) |
| Reference recordings and experimental art | Review documentation under `docs/eclipse/` identifies the recordings and selected design principles. | Build audit confirmed the recordings and review folders are excluded from the public artifact. No public sound or video assets appeared in the inventory. [Build audit](../../scripts/audit-eclipse-build.mjs) |

See the [copyright and license review](COPYRIGHT_AND_LICENSE_AUDIT.md) for animation software, source texts and the name screening.
