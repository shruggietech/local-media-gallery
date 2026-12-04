# S062 hosted verification

1. Open GitHub Qualification for the PR and locate the website job.
2. Confirm the job verifies both the no-release export and the export with
   verified public release metadata.
3. The browser tests open Search on desktop and mobile, check loading,
   empty, result, no-match and unavailable states, and exercise keyboard
   dismissal and result navigation.
4. The search regression covers `download`, `sidecar`, `schema`,
   available generated references and the displayed version scope while a
   different version is pending.
