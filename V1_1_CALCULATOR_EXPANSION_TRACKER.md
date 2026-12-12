# Reforge expansion tracker

Baseline commit `12bc19f1` contains 303 formula definitions and 3,038 directed converter definitions. The independent scientific workspace and converter routes do not count toward the formula expansion target.

| Registered ID and route | Calculation | Evidence |
| --- | --- | --- |
| /calculators/greatest-common-divisor/ | Largest common divisor using Euclidean remainders | Compare against enumeration of all divisors for 156 pairs, zero handling and rejection of fractions. |
| /calculators/modular-multiplicative-inverse/ | Invert a residue using a Bézout coefficient | Exhaustively search residues for each tested modulus from 2 through 12, including negatives and no-solution cases. |
| /calculators/simultaneous-remainders/ | First coincidence and repeat period for two integer cycles | Enumerate agreements with noncoprime periods, incompatible offsets, periods of one and near-limit inputs. Chrome submitted a working form for the 8 modulo 15 example. |

The three definitions share the educational registry and mathematical source, with individual descriptions, worked steps and limits. The source is MIT 18.781 lectures 2 and 5. No independent human reviewer has signed off. See `test/catalog/integer-arithmetic.test.mjs` and `test/web/calculator-result-browser.test.mjs`.

After this batch the source registry contains 306 formula tools and 3,080 converters. The 42 additional directed conversions add m/min and mm/s to ten existing speed units, including both directions between the new units. Tests include a known scale in both directions and the catalog-wide round trip. No converter was counted as a formula tool.

The second batch adds seven distinct routes. Prime factorization and divisor count use trial division, totient counts coprime residues, base representation and finite continued fractions expose exact digit or coefficient sequences, Farey neighbors bound a reduced fraction, and multiplicative order finds the first power congruent to one. See `test/catalog/number-theory-expansion.test.mjs` for independent checks and `test/web/calculator-result-browser.test.mjs` for form submissions on all seven routes. The build checks the field membership and sitemap against the public registry. Verification commands are `node scripts/test.mjs`, `node scripts/build-static.mjs`, and `node scripts/audit-eclipse-build.mjs`.

The current registry contains 313 formula tools and 3,080 converter routes. Of 200 proposed formula tools, ten are implemented and 190 remain candidates. All other entries in the expansion plan have candidate status. Select and verify cohorts independently. The candidate matrix is a planning inventory; individual sources and comparison with existing formulas remain release gates.

### Geometry batch

Four further tools bring the registry to 317 formula calculators (14 of the planned 200 Reforge additions). The public forms for spherical cap volume, conical frustum volume, ellipse eccentricity and circular segment area were submitted in headless Chrome. The Node geometry tests compare solid volumes with independent disk integrations, recover a known eccentricity under unit scaling, check complementary segments against the full disk, and exercise tiny angles. The catalog-wide unit test exposed round-off between equivalent semi-axis lengths. The ellipse tool now explicitly documents and applies its machine-precision equality criterion. The 186 other candidates are pending.

### Triangle, projection and disk geometry

The Reforge catalog now contains 18 new formula tools (321 total). Four new public forms calculate an incircle radius from side lengths, a circumcenter from three vertices, the nearest point on a finite segment, and disk overlap. The tests cover invalid triangles, endpoint clamping, concentric disks, near tangencies and widely separated radius scales. Independent checks compare the overlap against integrated vertical slices and verify the circumcenter against all three vertices. Chrome submitted each form and inspected geometric proportions in the disk-overlap, ellipse and frustum illustrations. The other 182 proposed additions remain candidates.

### Practical planning cohort

Eight distinct additions bring the Reforge total to 26 tools and the public formula registry to 329. The new routes cover identical board cuts, staggered planting beds, booklet sheet imposition, matched fabric panels, equal shelf bays, open fence runs, equal stair rises, and uniform-orientation box packing. Each tool is indexed under arithmetic and its applicable field. The board diagram shows finished material, kerf loss, and offcut as fractions of the original stock length.

Independent tests enumerate 800 small board layouts and check how offcuts and blade widths affect exact-end cuts. Other checks enumerate planted centres, reconstruct full folded booklet pagination, align panel starts on a repeating pattern, reconstruct shelf widths and rises, and rotate boxes through an exact tiling. Public forms are exercised by the Chrome regression. Calendar workday offsets and time-zone overlap remain pending in this family. The packing tool compares six uniform orientations and cannot certify an optimal mixed-orientation layout.

### Probability cohort

Ten distinct formula tools bring the Reforge expansion to 36 and the full formula registry to 339. The cohort covers sampling without replacement, Poisson count intervals, first and rth success, Bayesian odds, shared birthdays, collecting distinct types, conditional event tables, exponential waiting-time quantiles, and sums of two dice. Tools appear under both mathematics and statistics. The dice diagram shows individual outcome frequencies for short supports and a piecewise linear envelope for long supports. Keyboard-accessible forms preserve the numerical result independently of the diagram.

Tests enumerate all subsets of seven items, fair coin strings through eight trials, small birthday assignments and ordered dice outcomes. Further checks cover tail probabilities, impossible events, zero probabilities, conditioning on an absent event and the infinite quantile boundary. The complete local run passed 207 tests, including the ten browser forms. Release build and sitemap verification covered 3,473 entries.

### Linear algebra, first three tools

The experiment has 342 formula calculators, 39 above baseline. The two-equation solver exchanges rows when necessary and reports the largest residual. The condition calculator returns the infinity-norm condition number and its reciprocal. The Cholesky tool accepts the three independent entries of a symmetric two-by-two matrix and returns its lower triangular factor. All three include source references and reject unusable inputs. Tests reconstruct equations and matrix products at several scales, compare a condition number with an independently known inverse, and reject singular or indefinite examples as applicable.
