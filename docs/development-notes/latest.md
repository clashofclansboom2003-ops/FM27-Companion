# Latest project handoff

The visual update is based on main at ff98df9. Stitch project 16197792819122689979 contains the current Player Search mockup. A matching profile mockup is being generated. The user's approved profile direction is the stadium panel with the name at upper left, transparent upper-body image at right, CA/PA strip along the bottom, and separate hidden-personality area beside it.

On player profiles, Technical, Mental and Physical remain three uninterrupted columns in game order on desktop and stack in that order on mobile. Attribute values are plain colored numbers. Only 20 gets an empty emerald outline. The compact navigation rail collapses to icons. Inter is bundled in src/app so it loads on the sign-in page.

There are 314 club-roster photos matched to FM27 player name, database ID and club. 293 were PNG source images with transparency. 21 were transparent WebP cutouts. Women players are excluded from this added collection. Other players keep their existing photo or fallback. External image hosts may change their URLs over time.

Verification: production build passed. Previous Chromium checks covered routes, filters, import controls and widths 390, 768, 1024 and 1366px. Photo records were checked against the player catalog name, ID, and club. Live signed-in player data operations remain unverified. No search logic, calculations, schema or authentication changed.
