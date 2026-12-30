# Latest project handoff

Added Salford-Tactical-Key-Findings.pdf with FM27-only sources, starting instructions and conditional changes after Colchester. Checked both pages and project build. Touch availability of Play With More Patience remains unverified.
Added the standalone Salford-Offside-Trap.mp4 replay. Verified both freeze frames and full audio and video decoding. No app changes.
Added Salford-Tactics-v2.mp4 alongside the original. Verified 23 chapters, 30 fps, full decode, all 79 ball paths and seven encoded motion samples. No application changes.

Added output/video/Salford-Tactics.mp4, a narrated tactical walkthrough based on the Salford guides. Verified all 23 chapters, full audio and video decoding and the project build. No app changes.
Added output/pdf/Salford-Weekly-Training-Plan.pdf with a four-week rotation and 29 weeks covering 40 upcoming matches. Both pages rendered and checked. Build passed. Existing guides unchanged. Future cup ties may change the schedule.

Corrected the training PDF against Salford-League-One.pdf page 3. Pages 5 and 16 cover traits to add, remove or retain. Checked 16 rendered pages, 33 profile links and nine removal candidates against listed traits. Touch menus and save-specific traits require in-game confirmation. No app changes.

Final checkpoint after 0ede323: centered profile faces and added 1,365 Premier League profile mappings (640 FM27, 725 legacy) using official FPL and archived 2024–26 FPL rosters, matching names and birth dates. 1,679 total profile mappings for 969 distinct database IDs. Verified new PNG transparency, dimensions and duplicate content. External URLs can expire. Full live rendering not checked. Stop here at user request.

The visual update is based on main at 2926d7f. Stitch project 16197792819122689979 contains the current Player Search mockup and the profile direction approved by the user: a stadium panel with the name at upper left, transparent upper-body image at right, CA/PA strip along the bottom, and separate hidden-personality area beside it. The latest Stitch profile edit (screen `af8e48ac1a1345e2affd95e7121d990d`) still rendered a broken image and added unsupported sample details, so do not copy those generated values or artwork into the live app.

On player profiles, Technical, Mental and Physical remain three uninterrupted columns in game order on desktop and mobile. Attribute values are plain colored numbers: 1–4 red, 5–9 grey, 10–14 orange and 15–20 green. Only 20 gets an empty emerald outline. The compact navigation rail collapses to icons. Inter is bundled in src/app so it loads on the sign-in page.

The Technical, Mental and Physical attribute cards have varied clipped corners restored. The hero, other panels, and navigation were left unchanged in this follow-up.

There are 314 club-roster photos matched to FM27 player name, database ID and club. 293 were PNG source images with transparency. 21 were transparent WebP cutouts. Women players are excluded from this added collection. There are also 243 existing local PNG face portraits in `portraits.json`. Profile image priority is matched upper-body cutout, matching PNG face portrait, then a generic football stance silhouette. Compact search-row portraits retain their existing fallback behavior. Jude Bellingham's matched hero image is `https://assets.realmadrid.com/is/image/realmadrid/BELLINGHAM_POSE_1500X2000?wid=420&fmt=png-alpha`; it returned HTTP 200 as a transparent 420×840 PNG when checked. External image hosts may change their URLs over time.

Verification: production build passed. Previous Chromium checks covered routes, filters, import controls and widths 390, 768, 1024 and 1366px. Photo records were checked against the player catalog name, ID, and club. Live signed-in player data operations remain unverified. No search logic, calculations, schema or authentication changed.
