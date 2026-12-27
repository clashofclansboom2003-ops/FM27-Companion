# Latest project handoff

The FM27 Space refresh is based on main at 73b0da9. The homepage is Player search and /database is My imports. The Stitch project is 16197792819122689979. Use Git history for subsequent changes and verify production separately.

Keep the stadium profile banner with the name on the left and portrait on the right. Technical, Mental and Physical each run down one column in that order, including on iPad and phone. Preserve this order when experimenting with other layouts. The desktop rail collapses from 184px to 56px. Regular text uses locally hosted Inter.

The production build passed. Local Chromium checks used a separate UI harness with real catalog files and an isolated browser storage key at 390, 768, 1024 and 1366px. Checked search, sort, position filter, profiles, back, reset, pagination, navigation, import modes, My imports filters, column editor, squad and redirect pages. No page overflow observed. Live sign-in, saved player operations, backup writes and every individual modal path remain unverified. No changes to authentication, data, calculations, routes or search logic.
