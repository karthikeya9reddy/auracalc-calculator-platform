# AuraCalc release recovery

The annotated `auracalc-v1.0` tag identifies the recovered production baseline. The `auracalc-v1.1` tag identifies the Eclipse release before Reforge. The `auracalc-v1.1-reforge` tag identifies the subsequent Reforge release. Git history within each tag preserves the calculator definitions, verification cases, method versions and application code needed to rebuild it.

For a full rollback, identify the release merge on main with `git log --first-parent --merges main`. The Reforge merge has `auracalc-v1.1` as its first parent. Start from current main, revert that merge with `git revert -m 1 <merge-commit>`, and run the build and audits before publishing the revert. This keeps both releases available in history. If production has advanced beyond the V1.1 merge, review the revert for overlap with later changes.

For an individual calculator rollback, compare its definition and tests with the relevant tag. Restore the affected method and compatible unit or registry changes together. Verify the public route and saved calculation behavior before publishing. Browser-local history belongs to the visitor's browser profile.

## Release checks

- Run `npm test` and `npm audit --omit=dev`.
- Build with `AURACALC_PUBLIC_URL` set to the public origin, or use the project's Cloudflare Pages environment. Run `node scripts/audit-eclipse-build.mjs` on the result.
- Run the generated layout audit against the local preview. After publishing, check the homepage, a calculator, a converter, the sitemap and the search-engine verification files on the public origin.
- Preserve each release with a new annotated tag. Keep the release tags on the remote and include them in an independent Git backup.
