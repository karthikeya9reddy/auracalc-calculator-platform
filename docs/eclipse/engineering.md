# Engineering standard and Reforge handoff

## Follow a calculation through the application

| Responsibility | Existing integration point | Contract to preserve |
|---|---|---|
| Formula and release | `catalog/public/rectangle-area.mjs` and `catalog/public/index.mjs` | Stable ID and version, supported quantities, optional inputs, assumptions, precision, references, release evidence and executable cases. |
| Parsing and computation | `src/calculation-core/` | Parse locale-aware input, check dimensions and range, normalize compatible units and retain internal precision. Display rounding belongs at the output boundary. Pure calculations run in Node without a DOM. |
| Discovery and pages | `scripts/generate-calculator-pages.mjs`, `web/unified-search.mjs` | Keep canonical routes, synonyms, unit-aware search and existing deep links working. Check both a generated page and its interactive form. |
| Persistence and transfer | `web/storage.mjs`, `src/calculation-core/workflow.mjs` | Keep stable record IDs and method versions. A change to a calculation input invalidates the active answer and its actions. Previously saved records remain readable. Carry the quantity and unit together into a compatible input. |
| Graphics | `web/visual-system.mjs`, `web/eclipse/sensitivity.mjs` | Consume a validated result or evaluate samples with the existing engine. A chart needs a readable quantity and unit, including when animation is disabled. Dispose custom renderers when their owner releases them. |
| Motion and appearance | `web/eclipse/system.css`, `web/eclipse/opening.mjs` | Use existing color and type roles. Scope motion to its owning component and release observers, timelines and device resources when their lifecycle ends. Keep submission, navigation and numerical results usable with motion disabled. |
| Distribution | `scripts/build-static.mjs`, `scripts/audit-eclipse-build.mjs` | Stage and validate the generated site before replacing the previous local build. Keep local demos, recordings and review material outside the public artifact. |

## Add a tool in Reforge

1. Start with a reviewed definition in the closest family. Specify the valid domain, dimensional requirements, source, numerical limits and verification examples. Include a boundary value, a unit-equivalent input and a failing case. A new unit needs dimension and conversion tests in the core.
2. Register the definition through the public catalog. Confirm that its route, field membership and search terms resolve. Exercise the generated form with keyboard submission, a corrected invalid value and a change of display unit.
3. Add a visual only where it explains the quantity. Reuse a declared visualization profile or register a specialized renderer through `registerVisualizationRenderer`. Preserve a textual result. Test history, export and any compatible Calculation Flow against the same unrounded output.
4. Run `npm test`, build with the public origin set, then run `node scripts/audit-eclipse-build.mjs`. Check the affected route in the local preview. Record the browser, viewport, scenario and any limits on verification.

## Future parametric and CAD work

Calculator results can supply versioned, unit-bearing parameters to a future document. That document will need its own schema version, stable object IDs, local and world coordinates, transforms, references and layers. Store canonical dimensions and explicit tolerances. Apply edits as transactions so undo can restore the model consistently. A screen-space drag should resolve to a model-space operation with the same precision entry available from the keyboard.

Constraint solving, robust intersections, solids and interchange formats need dedicated design, test datasets and precision decisions. Keep those algorithms independent of projection and renderer choice. When a measured workload justifies a worker, send versioned input snapshots, cancel obsolete jobs and discard out-of-date replies. Rendering can consume tessellated results at a separate frame rate and release GPU resources on disposal or context loss. Existing diagrams establish a presentation extension point. A future geometry kernel and document model are separate engineering work.

## Maintenance

Trace static imports, late imports, route generation, service-worker entries and existing saved data before replacing an implementation. Verify the replacement through its public callers and remove the obsolete copy in the same change when safe. Prefer one owner for each piece of state and each animated property. Introduce dependencies only for a demonstrated requirement with acceptable loading cost and licensing. Record measured regressions, unavailable hardware and skipped checks in the handoff.
