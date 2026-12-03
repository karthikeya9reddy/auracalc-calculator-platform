# Reforge calculator expansion

The starting registry at `12bc19f1` contains 303 distinct formula IDs and 3,038 converter definitions. Counts exclude independent workspaces. This planning inventory contains 200 proposals including the first three implemented tools. Priority is provisional. Before coding each batch, compare its problem, accepted inputs and outputs to the entire current registry. Several older entries already have overlapping titles and formulas. Preserve existing URLs. Resolve ambiguous candidates by expanding an existing tool or choosing a distinct problem; count only a new verified problem.

For release, each definition needs a reviewed primary reference, documented domain, executable ordinary, boundary and invalid cases, a public form test, search and sitemap coverage. The headings below identify method families; individual sources and workload estimates still need review before implementation. Tools involving structural loads or financial decisions require domain-specific review. Extend the existing shared framework only for demonstrated input types such as arrays or complex quantities.

### Integer arithmetic

MIT 18.781, lectures 2–5. Use small integer enumeration as the independent oracle. Expose a remainder or divisibility check.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Greatest common divisor | Practical | 10–20 per validation batch |
| 2 | Modular multiplicative inverse | Practical | 10–20 per validation batch |
| 3 | Simultaneous remainder solver | Practical | 10–20 per validation batch |
| 4 | Prime factorization | Practical | 10–20 per validation batch |
| 5 | Divisor count | Practical | 10–20 per validation batch |
| 6 | Euler totient | Specialist | 10–20 per validation batch |
| 7 | Integer base representation | Specialist | 10–20 per validation batch |
| 8 | Continued fraction expansion | Specialist | 10–20 per validation batch |
| 9 | Farey neighbors | Specialist | 10–20 per validation batch |
| 10 | Multiplicative order | Advanced | 3–8 per validation batch |

### Geometry

Euclidean identities and coordinate geometry. Verify by coordinates, scale invariance and degenerate limits. Label the measured segments.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Polygon area from vertices | Practical | 10–20 per validation batch |
| 2 | Polygon centroid | Practical | 10–20 per validation batch |
| 3 | Point to segment distance | Practical | 10–20 per validation batch |
| 4 | Circle intersection area | Practical | 10–20 per validation batch |
| 5 | Triangle inradius | Practical | 10–20 per validation batch |
| 6 | Triangle circumcenter | Specialist | 10–20 per validation batch |
| 7 | Ellipse eccentricity | Specialist | 10–20 per validation batch |
| 8 | Spherical cap volume | Specialist | 10–20 per validation batch |
| 9 | Frustum volume | Specialist | 10–20 per validation batch |
| 10 | Circular segment area | Advanced | 3–8 per validation batch |

### Practical planning

Discrete packing, scheduling and conservation of quantities. Use hand-enumerated schedules or package lists. Show leftovers separately.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Board cut list with kerf | Practical | 10–20 per validation batch |
| 2 | Staggered planting grid | Practical | 10–20 per validation batch |
| 3 | Booklet imposition | Practical | 10–20 per validation batch |
| 4 | Fabric pattern repeat yardage | Practical | 10–20 per validation batch |
| 5 | Stair riser layout | Practical | 10–20 per validation batch |
| 6 | Shelf bay spacing | Specialist | 10–20 per validation batch |
| 7 | Fence post count on open paths | Specialist | 10–20 per validation batch |
| 8 | Moving box packing by orientation | Specialist | 10–20 per validation batch |
| 9 | Calendar workday offset | Specialist | 10–20 per validation batch |
| 10 | Time zone meeting overlap | Advanced | 3–8 per validation batch |

### Numerical methods

Convergence criteria and residuals. Check polynomial or analytic solutions and adversarial conditioning. Display tolerance and residual.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Bracketed root solver | Advanced | 3–8 per validation batch |
| 2 | Newton root iteration | Advanced | 3–8 per validation batch |
| 3 | Adaptive Simpson integration | Advanced | 3–8 per validation batch |
| 4 | Composite Gaussian quadrature | Advanced | 3–8 per validation batch |
| 5 | Central difference derivative | Advanced | 3–8 per validation batch |
| 6 | Richardson extrapolation | Advanced | 3–8 per validation batch |
| 7 | Barycentric polynomial interpolation | Advanced | 3–8 per validation batch |
| 8 | Natural cubic spline | Advanced | 3–8 per validation batch |
| 9 | Romberg integration | Advanced | 3–8 per validation batch |
| 10 | Runge–Kutta initial value solver | Advanced | 3–8 per validation batch |

### Linear algebra

Matrix decompositions and residual checks. Compare independent multiplication or reconstruction. Require scaled rather than absolute-only tolerances.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Pivoted linear system solver | Advanced | 3–8 per validation batch |
| 2 | Symmetric matrix eigenpairs | Advanced | 3–8 per validation batch |
| 3 | Least squares QR fit | Advanced | 3–8 per validation batch |
| 4 | Cholesky decomposition | Advanced | 3–8 per validation batch |
| 5 | Matrix condition estimate | Advanced | 3–8 per validation batch |
| 6 | Projection onto a subspace | Advanced | 3–8 per validation batch |
| 7 | Gram–Schmidt basis | Advanced | 3–8 per validation batch |
| 8 | Affine transform composition | Advanced | 3–8 per validation batch |
| 9 | Principal axes of planar points | Advanced | 3–8 per validation batch |
| 10 | Markov chain stationary distribution | Advanced | 3–8 per validation batch |

### Probability

Discrete and continuous distribution identities. Use small exact enumerations, quantiles and total probability checks. Display support.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Hypergeometric sampling | Practical | 10–20 per validation batch |
| 2 | Poisson arrival range | Practical | 10–20 per validation batch |
| 3 | Geometric waiting probability | Practical | 10–20 per validation batch |
| 4 | Negative binomial trials | Practical | 10–20 per validation batch |
| 5 | Bayes posterior odds | Practical | 10–20 per validation batch |
| 6 | Birthday collision probability | Specialist | 10–20 per validation batch |
| 7 | Coupon collector expectation | Specialist | 10–20 per validation batch |
| 8 | Conditional probability table | Specialist | 10–20 per validation batch |
| 9 | Exponential waiting quantile | Specialist | 10–20 per validation batch |
| 10 | Two dice sum distribution | Advanced | 3–8 per validation batch |

### Statistics

NIST statistical handbook and published methods. Use reference datasets, permutation checks and constant-series cases. Show sample size and assumptions.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Wilson proportion interval | Practical | 10–20 per validation batch |
| 2 | Welch two-sample interval | Practical | 10–20 per validation batch |
| 3 | Paired mean interval | Practical | 10–20 per validation batch |
| 4 | Pearson correlation | Practical | 10–20 per validation batch |
| 5 | Spearman rank correlation with ties | Practical | 10–20 per validation batch |
| 6 | Median absolute deviation | Specialist | 10–20 per validation batch |
| 7 | Interquartile fences | Specialist | 10–20 per validation batch |
| 8 | Least squares residual diagnostics | Specialist | 10–20 per validation batch |
| 9 | Pooled variance | Specialist | 10–20 per validation batch |
| 10 | Weighted quantile | Advanced | 3–8 per validation batch |

### Signal processing

Discrete Fourier and linear systems relationships. Test sine, impulse and constant inputs. Mark sample and frequency units.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Nyquist alias frequency | Practical | 10–20 per validation batch |
| 2 | DFT spectrum of samples | Practical | 10–20 per validation batch |
| 3 | Window coherent gain | Practical | 10–20 per validation batch |
| 4 | Finite impulse response convolution | Practical | 10–20 per validation batch |
| 5 | Cross correlation lag | Practical | 10–20 per validation batch |
| 6 | Moving median filter | Specialist | 10–20 per validation batch |
| 7 | Decimation output spectrum | Specialist | 10–20 per validation batch |
| 8 | Sampling clock drift | Specialist | 10–20 per validation batch |
| 9 | Audio beat frequency | Specialist | 10–20 per validation batch |
| 10 | Signal to noise from paired traces | Advanced | 3–8 per validation batch |

### Circuits

Kirchhoff laws and sinusoidal steady state. Verify open/short limits and complex magnitude/phase. Display circuit topology.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Series RLC impedance | Practical | 10–20 per validation batch |
| 2 | Loaded voltage divider | Practical | 10–20 per validation batch |
| 3 | Wheatstone bridge imbalance | Practical | 10–20 per validation batch |
| 4 | RC low-pass cutoff response | Practical | 10–20 per validation batch |
| 5 | Two-port resistive attenuation | Practical | 10–20 per validation batch |
| 6 | Op amp noninverting closed-loop gain | Specialist | 10–20 per validation batch |
| 7 | Diode small-signal resistance | Specialist | 10–20 per validation batch |
| 8 | Capacitor bank series voltage | Specialist | 10–20 per validation batch |
| 9 | Maximum power transfer to load | Specialist | 10–20 per validation batch |
| 10 | AC resonance bandwidth | Advanced | 3–8 per validation batch |

### Optics

Geometrical optics and interference. Check symmetric cases, sign conventions and limiting angles. Draw the optical path.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Snell refraction angle | Practical | 10–20 per validation batch |
| 2 | Critical angle | Practical | 10–20 per validation batch |
| 3 | Thin lens image position | Practical | 10–20 per validation batch |
| 4 | Two-lens effective focal length | Practical | 10–20 per validation batch |
| 5 | Diffraction grating orders | Practical | 10–20 per validation batch |
| 6 | Double-slit fringe spacing | Specialist | 10–20 per validation batch |
| 7 | Rayleigh angular resolution | Specialist | 10–20 per validation batch |
| 8 | Brewster angle | Specialist | 10–20 per validation batch |
| 9 | Polarizer transmission | Specialist | 10–20 per validation batch |
| 10 | Optical path length difference | Advanced | 3–8 per validation batch |

### Thermal science

First-law and heat-transfer models. Check equilibrium and limiting material cases with validated property values. Display assumptions.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Composite wall heat flux | Practical | 10–20 per validation batch |
| 2 | Counterflow heat exchanger LMTD | Practical | 10–20 per validation batch |
| 3 | Lumped body cooling time | Practical | 10–20 per validation batch |
| 4 | Ideal mixing equilibrium temperature | Practical | 10–20 per validation batch |
| 5 | Isothermal gas expansion work | Practical | 10–20 per validation batch |
| 6 | Adiabatic compression temperature | Specialist | 10–20 per validation batch |
| 7 | Carnot refrigerator COP | Specialist | 10–20 per validation batch |
| 8 | Thermal contact resistance drop | Specialist | 10–20 per validation batch |
| 9 | Radial cylinder conduction | Specialist | 10–20 per validation batch |
| 10 | Thermal penetration depth | Advanced | 3–8 per validation batch |

### Fluid mechanics

Conservation of momentum and mass, viscous flow. Use laminar analytic limits, reference examples and dimensional checks. Identify supported flow regimes.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Darcy–Weisbach pressure loss | Practical | 10–20 per validation batch |
| 2 | Colebrook friction factor | Practical | 10–20 per validation batch |
| 3 | Laminar capillary flow | Practical | 10–20 per validation batch |
| 4 | Hydraulic diameter | Practical | 10–20 per validation batch |
| 5 | Venturi meter flow | Practical | 10–20 per validation batch |
| 6 | Open-channel Froude number | Specialist | 10–20 per validation batch |
| 7 | Settling velocity in creeping flow | Specialist | 10–20 per validation batch |
| 8 | Capillary rise | Specialist | 10–20 per validation batch |
| 9 | Water hammer upper estimate | Specialist | 10–20 per validation batch |
| 10 | Series pipe system operating point | Advanced | 3–8 per validation batch |

### Mechanics

Rigid-body equilibrium and linear elasticity. Check symmetry, boundary conditions and SI equivalents. Document idealizations.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Parallel-axis inertia | Practical | 10–20 per validation batch |
| 2 | Composite centroid of sections | Practical | 10–20 per validation batch |
| 3 | Simply supported beam center deflection | Practical | 10–20 per validation batch |
| 4 | Cantilever tip deflection | Practical | 10–20 per validation batch |
| 5 | Torsion angle of circular shaft | Practical | 10–20 per validation batch |
| 6 | Plane principal stresses | Specialist | 10–20 per validation batch |
| 7 | Mohr circle orientation | Specialist | 10–20 per validation batch |
| 8 | Bearing life under constant load | Specialist | 10–20 per validation batch |
| 9 | Spring–mass damping ratio | Specialist | 10–20 per validation batch |
| 10 | Rolling without slipping energy split | Advanced | 3–8 per validation batch |

### Finance

Cash-flow timing and discount conventions. Compare equal-cash-flow and zero-rate cases using independent schedules. Separate fees and timing.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Irregular cash-flow present value | Practical | 10–20 per validation batch |
| 2 | Multiple IRR detector | Practical | 10–20 per validation batch |
| 3 | Effective annual rate with fees | Practical | 10–20 per validation batch |
| 4 | Amortization schedule with prepayment | Practical | 10–20 per validation batch |
| 5 | Bond clean versus dirty price | Practical | 10–20 per validation batch |
| 6 | Bond duration and convexity | Specialist | 10–20 per validation batch |
| 7 | Discounted payback period | Specialist | 10–20 per validation batch |
| 8 | Lease versus buy cash flows | Specialist | 10–20 per validation batch |
| 9 | Growing annuity present value | Specialist | 10–20 per validation batch |
| 10 | Unequal deposit savings schedule | Advanced | 3–8 per validation batch |

### Computing

Representation and systems arithmetic. Compare small byte strings and hand-built data structures. Show discrete rounding.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | RAID usable capacity | Practical | 10–20 per validation batch |
| 2 | Bloom filter false-positive rate | Practical | 10–20 per validation batch |
| 3 | Binary search comparison bound | Practical | 10–20 per validation batch |
| 4 | Page table memory footprint | Practical | 10–20 per validation batch |
| 5 | Cache set and tag breakdown | Practical | 10–20 per validation batch |
| 6 | Disk seek scheduling distance | Specialist | 10–20 per validation batch |
| 7 | Raster stride with padding | Specialist | 10–20 per validation batch |
| 8 | UTF-8 byte length | Specialist | 10–20 per validation batch |
| 9 | Hamming distance | Specialist | 10–20 per validation batch |
| 10 | Fixed-point quantization error | Advanced | 3–8 per validation batch |

### Networks

Packet framing, delay and probability. Construct a packet timeline, include overhead and verify edge cases.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Bandwidth-delay product | Practical | 10–20 per validation batch |
| 2 | Packet serialization and propagation delay | Practical | 10–20 per validation batch |
| 3 | TCP payload per MTU | Practical | 10–20 per validation batch |
| 4 | CIDR subnet range | Practical | 10–20 per validation batch |
| 5 | CIDR block aggregation | Practical | 10–20 per validation batch |
| 6 | Token bucket burst duration | Specialist | 10–20 per validation batch |
| 7 | Packet loss over multiple hops | Specialist | 10–20 per validation batch |
| 8 | Queue drain with arrivals | Specialist | 10–20 per validation batch |
| 9 | Retransmission expected attempts | Specialist | 10–20 per validation batch |
| 10 | Jitter from packet arrival times | Advanced | 3–8 per validation batch |

### Imaging

Projective geometry, exposure and sampling. Check center/corner coordinates and field limits; compare known sensor data.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Depth of field near and far limits | Practical | 10–20 per validation batch |
| 2 | Hyperfocal focus distance | Practical | 10–20 per validation batch |
| 3 | Pixel scale for astronomy | Practical | 10–20 per validation batch |
| 4 | Image print dimensions at target DPI | Practical | 10–20 per validation batch |
| 5 | Exposure bracket sequence | Practical | 10–20 per validation batch |
| 6 | Motion blur in image pixels | Specialist | 10–20 per validation batch |
| 7 | Lens extension magnification | Specialist | 10–20 per validation batch |
| 8 | Panorama overlap planning | Specialist | 10–20 per validation batch |
| 9 | Image crop coordinate mapping | Specialist | 10–20 per validation batch |
| 10 | Homography from four point pairs | Advanced | 3–8 per validation batch |

### Operations

Inventory and scheduling models. Verify tiny plans by enumeration. Show feasible and infeasible states.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Reorder point with variable demand | Practical | 10–20 per validation batch |
| 2 | Inventory safety stock service level | Practical | 10–20 per validation batch |
| 3 | Newsvendor order quantity | Practical | 10–20 per validation batch |
| 4 | Erlang C queue wait | Practical | 10–20 per validation batch |
| 5 | Critical path in a project | Practical | 10–20 per validation batch |
| 6 | Line balancing takt time | Specialist | 10–20 per validation batch |
| 7 | Lot size with quantity discounts | Specialist | 10–20 per validation batch |
| 8 | ABC inventory classification | Specialist | 10–20 per validation batch |
| 9 | Machine availability from failure logs | Specialist | 10–20 per validation batch |
| 10 | Resource leveling two jobs | Advanced | 3–8 per validation batch |

### Earth and environment

Geodesy, water and solar geometry. Check conservation balances and analytic cases; cite datum, units and spatial scope.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Great-circle initial bearing | Practical | 10–20 per validation batch |
| 2 | Cross-track route distance | Practical | 10–20 per validation batch |
| 3 | Local solar noon offset | Practical | 10–20 per validation batch |
| 4 | Solar elevation by latitude and declination | Practical | 10–20 per validation batch |
| 5 | Daylight duration with polar limits | Practical | 10–20 per validation batch |
| 6 | Rainfall moving intensity | Specialist | 10–20 per validation batch |
| 7 | Catchment storage balance | Specialist | 10–20 per validation batch |
| 8 | Soil-water deficit depth | Specialist | 10–20 per validation batch |
| 9 | Hydrograph runoff volume | Specialist | 10–20 per validation batch |
| 10 | Elevation profile cumulative ascent | Advanced | 3–8 per validation batch |

### Chemistry

Stoichiometry and equilibrium models. Check mass balance, analytical limiting cases and input domains. Avoid reaction procedure guidance.

| Priority within family | Candidate | Tier | Review estimate |
| --- | --- | --- | --- |
| 1 | Limiting reactant from coefficients | Practical | 10–20 per validation batch |
| 2 | Elemental mass fractions | Practical | 10–20 per validation batch |
| 3 | Empirical formula from composition | Practical | 10–20 per validation batch |
| 4 | Gas mixture partial pressures | Practical | 10–20 per validation batch |
| 5 | Raoult ideal mixture vapor pressure | Practical | 10–20 per validation batch |
| 6 | Colligative freezing point depression | Specialist | 10–20 per validation batch |
| 7 | Osmotic pressure ideal solution | Specialist | 10–20 per validation batch |
| 8 | Equilibrium quotient comparison | Specialist | 10–20 per validation batch |
| 9 | First-order concentration time series | Specialist | 10–20 per validation batch |
| 10 | Weighted isotope atomic mass | Advanced | 3–8 per validation batch |
