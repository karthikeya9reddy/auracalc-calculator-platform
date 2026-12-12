# Reforge measurement checks

The owner reports location availability on a Poco X6 Pro and unavailable AR on another phone. Device browser, AR runtime support, permission state, location quality and field accuracy have not been independently established. The field tests below are pending.

## Record the release evidence

Use the same experiment build throughout a test session. Record its Git commit, date, device model, operating system, browser version and the reference method. Attach the coordinate-free speed log where applicable. A passing fallback check shows how the interface handles an unsupported browser. Accuracy evidence requires compatible hardware.

| Check | Evidence to capture |
| --- | --- |
| GPS on Poco X6 Pro | Desk and walking observations, plus a comparison against an independent speed reference when available. Record withheld readings and gaps alongside errors. |
| Photo measurement | Measure known lengths in a real photograph. Include a reference and target on the same plane, plus an oblique or poorly lit scene to document limitations. Switch between the rear and front cameras in both orientations, then close the preview and confirm the original calibration is still available. Also select an unreadable replacement and verify that it preserves the calibration. |
| Live AR | On supported hardware, compare surface distances and camera-to-marker ranges with measured references. Interrupt tracking between marks and verify the first point resets when position tracking is lost or frames stop arriving. Confirm completed readings stay available after exiting AR. On unsupported hardware, verify the Photo Measurement fallback preserves an existing photo. |
| Moving object tracking | Compare the local prototype against timed travel over known distances on the calibrated plane. Record the effect of poor texture, occlusion and out-of-plane motion. |

For the Gmail check, confirm that the report ID shown in the feedback form matches the one delivered to the recipient inbox. The [relay instructions](../integrations/gmail/README.md) cover setup and verification. Keep inbox contents out of the repository.

## Comparing photo and AR trials

Keep one photo or AR mode and one set of conditions per study. Include every attempted trial, including those where the instrument withheld a result. Record the reference from an independent ruler, target or instrument and note its uncertainty in your protocol.

Save the trials as a CSV with this header and plain decimal values. This example uses synthetic readings.

```csv
reference,reference_unit,reading,reading_unit,outcome,elapsed_ms
100,cm,950,mm,measured,120
200,cm,,,tracking-lost,400
```

Use `measured` for a displayed value. Use a short, consistent outcome such as `tracking-lost`, `no-outline` or `unsupported` for a withheld result and leave its reading cells blank. The timing column is optional. Define its start, end and timing method consistently, and leave it blank when you did not time a trial. Avoid storing photos, coordinates, camera poses or personal details in either input file.

Save the conditions as JSON. For an actual trial, set `evidence` to `physical` and keep the full SHA of the build you tested. The modes are `photo-length`, `photo-area`, `photo-angle`, `ar-surface-distance` and `ar-marker-distance`. This example is synthetic.

```json
{
  "commit": "29d79659789712bb7df07da0979f291382287f45",
  "date": "2026-12-12",
  "evidence": "simulated",
  "mode": "ar-surface-distance",
  "device": "Synthetic input",
  "operatingSystem": "Controlled fixture",
  "browser": "None",
  "calibration": "Known points on a virtual plane",
  "referenceSource": "Fixture specification",
  "conditions": "One successful trial and one interrupted trial",
  "confidenceBehavior": "Reading withheld after tracking loss",
  "latencyMethod": "Synthetic timestamps"
}
```

Run `node scripts/reforge-physical-study.mjs trials.csv protocol.json`. The report normalizes length to metres, area to square metres and angle to degrees using AuraCalc's unit registry. It reports reference range, outcome counts, withheld fraction, mean and worst error, and p95 and worst elapsed time. Relative error is a fraction over positive reference values. A zero reference still contributes absolute error. Timing summarizes the trial intervals you supplied and uses the method in the protocol.

To record a predeclared acceptance check, add a `criteria` object to the protocol with `minimumCompared`, `maximumAbsoluteError` in the report's unit, `maximumWithheldFraction` between 0 and 1, and a `rationale` tied to the intended use. Without a criterion the report leaves the verdict open. A passing simulated report does not establish physical accuracy.

## Device travel speed

Open /measure/speed/ on the experiment build over HTTPS. Choose Record this session, then Start. Logging is optional and memory-only. Download the CSV before resetting or leaving. Report browser/version, date, device, environment and reference method separately. The log excludes coordinates.

1. Leave the phone on a desk for one minute, then rotate and shake it in place. Note the number of nonzero readings, unavailable intervals and duration observed. A missing fix is not a stationary sample.
2. Walk a measured level route while an independent observer times the traverse. Record lengths, elapsed time, tracking availability and reference uncertainty.
3. As a passenger, compare start, steady motion, braking and full stops against a synchronized independent speed reference. Record reference values and time offsets. A dashboard may have systematic bias. The driver should not operate the test.
4. Repeat with poor reception, revoked permission, backgrounding and a restart. Confirm a gap gives an unavailable reading, no active handoff, and no continued camera or GPS watch after stopping.
5. Report mean and maximum absolute error on aligned valid pairs, fraction of observations withheld, stationary false positives, median/worst sample interval, and time from reference stop to the first and second usable quiet fixes. Relative error is undefined at zero. The CSV callback-to-frame column measures the next animation callback, not hardware sensing latency or physical display scanout.

The estimator consumes only location fixes. It requires a fresh finite coordinate, accuracy within 35 m and movement greater than the sum of two accuracy radii before confirming initial travel. A spherical Earth model supplies fallback horizontal displacement only between resolved fixes. Stops require two quiet native readings at or below 0.25 m/s. After the first quiet reading the previous moving value clears. The freshness limit is six seconds. Further heuristics reject implausible position or speed changes. These thresholds are initial engineering choices. A slow walker or a device with coarse position accuracy may get no reading. Native speed and position need not use the same underlying sensor. Unknown speed remains unavailable. Peak and time-weighted mean summarize validated readings; the mean omits gaps.

## Camera motion and AR

The local-only prototype at /prototype/reforge-motion/ runs on the development server and is excluded from the public build. In relative image mode, select a textured fixed mark and a separate textured moving target. The result is in analysis pixels per second. In calibrated mode, measure the width and height of a rectangle on the motion plane. Select its four fixed, textured corners clockwise from the upper-left. Track a separate textured point inside the rectangle, on that same plane.

The matcher uses normalized correlation on the original 9×9 texture within a nine-pixel search radius per frame. It requires texture and a separated best match. It rejects ambiguous or faint matches, even if brightness alone changes. In a local synthetic comparison, the earlier tracker lost all five marks after applying 45% gain and a 32-level brightness offset. The revised tracker recovered all five. [Template matching reference](https://docs.opencv.org/4.x/de/da9/tutorial_template_matching.html)

An obscured target clears the live speed and lets the operator choose another target while all fixed marks remain tracked. A lost fixed mark, frame gap or changed camera dimensions clears calibration. The preview preserves the video's aspect ratio with up to 320 pixels on its longer side. The display offers m/s, km/h, mph and ft/s for planar readings and px/s for relative motion. The mean is weighted by the duration of valid intervals and the peak is the highest measured interval speed. The planar mode maps each frame's corners to the same measured rectangle before computing displacement. This compensates for perspective changes while the four corners and target remain tracked. The camera model assumes negligible lens distortion and motion within the plane. [Perspective transform reference](https://legacy-docs.opencv.org/4.x/da/d54/group__imgproc__transform.html)

Synthetic math tests recover 1 m/s from known planar motion while the camera projection changes, and recover zero for a stationary target. The Chrome test uses synthetic textured frames at a 360 px viewport. It observed 0.50 m/s in a 2 m calibration after a controlled brightness and gain change, checked conversion and interval-weighted statistics, resumed after target loss without replacing the fixed marks, reset calibration when the frame rotated, and verified camera release on Stop. These are controlled software checks. For a physical trial, use a timed traverse inside the measured rectangle, repeat from an oblique angle and while slowly moving the camera, and compare errors and withheld readings. Cover a corner and verify that tracking stops and requires a new selection. Repeat with low contrast, motion blur and several frame rates. A target that moves farther than the local search radius or changes its appearance may need to be selected again. Record conditions and repeatability before release.

The normal /measure/ar/ page checks for immersive AR. Real distance additionally requires surface hit testing and an interaction overlay. A phone with location or camera permission may still lack this capability. Unsupported visitors can open the calibrated photo workflow. Repeat known lengths, test tracking loss and record errors on supported hardware before claiming field accuracy. Photo AI needs separate review and ground truth.

### Recording a camera motion benchmark

Open the local motion lab and select **Record the next camera session** before starting. Run one mode and one experiment condition per recorded session. Download the CSV after stopping and before another recorded session or leaving the page. The optional log holds up to 18,000 rows in memory. It records timing, browser frame counters, result units, tracking states and speed estimates. It contains no images, selected coordinates or location data.

Run `node scripts/reforge-motion-study.mjs auracalc-camera-motion.csv` for a summary. Callback cadence uses successive video media timestamps. The presentation counter counts frames missed between callbacks. The browser's playback drop counter, when available, is reported separately. Processing time measures the cost of handling a frame, including copying its pixels and tracking the points. It excludes the camera's capture latency and the display's response. The reported fraction of frames with an estimate includes setup and reacquisition. Recovery time includes the time it takes the user to choose new marks.

To compare calibrated speed, add a reference CSV as the second argument. Use the header `start_media_ms,end_media_ms,reference_mps`. The video media clock starts at zero on the first recorded callback. Synchronize the reference to that origin and record its timing uncertainty. Enter only disjoint intervals with a known, steady reference speed. The end of each interval is excluded. Unknown intervals and pixel-mode readings are excluded from the error calculation, and withheld metric readings count separately. An independently timed start-to-finish traverse supports an aggregate comparison if the target's speed varies during the run.

For each physical trial, note the device and browser, reference method, measured rectangle dimensions, speed range, lighting, whether the camera was held still or moved, and the number of repeats. Include a stationary baseline, a steady traverse, one covered corner and one deliberate exit from the rectangle. Keep physical accuracy claims pending the reference results.
### Comparing a field log with reference data

Run `node scripts/reforge-speed-study.mjs observations.csv reference.csv`. In the reference file use the header `start_fix_ms,end_fix_ms,reference_mps` and one row per independently synchronized interval of known speed. Use the same relative clock as the exported GPS fix times. Intervals include the start and exclude the end. A stationary test uses reference speed zero. A timed walk gives a whole-walk average only. Use it for a separate aggregate comparison unless the speed was independently shown to be steady. Leave acceleration and other unknown intervals unlabelled.

The report counts observed fixes without a displayed speed separately, and excludes observations outside reference windows. Its error figures weight observations equally. Callback-to-frame time measures browser scheduling only. A missing callback creates no row and the report cannot determine sensor availability during that gap. Record the actual elapsed test duration separately.

Photo editing now retains up to 100 states per image. Undo and redo restore points, the calibration, reviewed edges, readings and their selection together. A new edit discards the overwritten redo path. Starting over or replacing the photo clears its edit history. Chrome verified a revised 42-pixel reading through undo, redo, clear, recovery, branching, and reset. Synthetic touch events doubled the image zoom. Physical two-finger ergonomics and camera accuracy still require a device trial.

### Angled photo calibration

In Photo Measurement, expand **Calibrate an angled photo**. Enter the measured width and height of a flat reference rectangle in the selected length unit. Mark its corners clockwise from the top-left, starting across the measured width. Measure two independently known lengths, a polygon area and a known angle inside the rectangle. Repeat with the same setup photographed straight on and obliquely. Record the reference values, error, device, lens and lighting. Keep marks on the same physical plane.

Synthetic geometry and Chrome tests verify the perspective correction, rejection of points outside the rectangle, and preservation of the reference in undo, reports and calculator transfers. Real device trials still need to establish accuracy under different camera angles, resolutions and lens distortion.

### Photo outline suggestions

Use **Find outlines** for a flat subject against a fairly uniform background. The tool compares the image margin with the interior and proposes up to four separate outlines. Choose a numbered outline and review it. If the scan finds no useful boundary, choose **Mark a point inside the subject** for a colour-based proposal or trace the subject manually. The scan works on a local thumbnail of up to 320 pixels on its longer side. It can decline clipped, faint, perforated or complicated shapes, and touching subjects can require a manual trace. [Connected regions and contours](https://legacy-docs.opencv.org/4.x/d3/dc0/group__imgproc__shape.html)

Select individual marks and use **Move point** to correct them as needed, then choose **Use outline** to accept the proposal. Area appears in square pixels until you set a physical reference. Use a ruler for a straight-on image or the four-corner reference for an angled image. The notebook and report record that the outline was suggested and reviewed.

Synthetic tests cover separate subjects, exact pixel areas, holes, low contrast, clipped subjects and a nonuniform background. Chrome checked selection, editing, undo and redo, and a synthetic 800 px² outline that becomes 32 cm² after calibration and carries into a calculator. For actual photos, compare each suggestion with an independently measured or manually annotated reference. Record lighting, subject and background colours, partial occlusion, rejected outlines and incorrect boundaries.

### AR tracking interruptions

Surface measurement now requires consecutive steady frames. A frame interval over 250 ms restarts acquisition. An emulated position is ineligible. A separate timer clears the live distance and disables point placement when frames stop arriving. The save action checks freshness again. Synthetic session tests exercise a pause, an emulated pose, reference-space reset, and a recovered 3–4–5 metre measurement. The 250 ms cutoff is a freshness rule, not a hardware performance or accuracy claim. On supported hardware, interrupt and restore tracking between the two marks and verify that a stale endpoint cannot be saved.

### Moving image target

In /measure/ar/, choose the image attached to a rigid, flat moving object and enter the measured width of its print in centimetres. Test on a browser with WebXR image tracking. Measure several known distances from the camera to the print centre. Move the camera alone, the print alone, and both together. Turn or cover the print and confirm the live reading clears. Save a reading and verify it stays fixed as the live distance changes. Record reference distances, errors, device, browser and conditions. The Chrome test supplies synthetic poses and cannot establish phone accuracy.

### Trip distance and measurement transfers

Trip distance integrates adjacent accepted device speed samples over their observed time intervals. When a phone reports positions without speed, it uses the resolved position interval and counts its duration once. Pausing, losing a fix or exceeding the freshness window excludes the gap. Compare a continuous trial against independently measured distance and record coverage separately. A 10 m/s synthetic trip lasting one observed second displayed 10 m in Chrome.

Measurement destinations prioritize familiar uses for the measured quantity. The picker searches compatible calculators by task, calculator name or input label. It checks the current value and unit again before transfer. **Convert measurement units** carries the reading to Unit Converters. Chrome verified a floor-area transfer from a tiling question and a 1 m reading arriving in the converter.

A camera-to-marker range and a surface-to-surface reading retain distinct methods when transferred to a calculator. A three-point photo angle carries its image-plane method. The transfer records the time of measurement, including when an earlier notebook entry is selected again.
