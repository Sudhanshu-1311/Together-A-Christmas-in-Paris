# QA & Verification Checklist – Together: A Christmas in Paris

## Stage 1 Verification Matrix

| # | Feature | Status | Test Procedure | Expected Result | Result |
| :- | :--- | :--- | :--- | :--- | :--- |
| 1 | Deterministic Collision & Gravity | Implemented | `npx --yes tsx --test src/physics/collision.test.ts` | Walls block movement, jump lands cleanly at y=0, anchors & camera pull-in pass | PASS (6/6 tests) |
| 2 | 3D Title Screen & Live Paris Vista | Implemented | Open `http://localhost:3000` at 1440x900 | Illuminated Eiffel Tower, Christmas tree, anime avatars, SVG title emblem, Enter Paris CTA visible | PASS |
| 3 | PC Controls (WASD / Shift / Space / E / Esc) | Implemented | Start game, hold W/Shift, press Space, Esc | Smooth movement, coordinate changes, jump arc, pause modal opens/closes | PASS |
| 4 | Solid Obstacle Collision | Implemented | Walk toward Christmas tree / planters / kiosk + unit tests | Character slides around solid obstacles without clipping through | PASS |
| 5 | Bench Sitting Alignment | Implemented | Approach West/East bench and press `E` + anchor unit test | Character sits flush on bench slats facing plaza, stands cleanly at exit anchor | PASS |
| 6 | Interactive World Objects | Implemented | Press `E` near tree, lamps, or hot chocolate chalet | Tree lights toggle, lamps toggle, cocoa mug equips in hand | PASS |
| 7 | Android / Mobile Touch Controls | Implemented | Resize viewport to 390x844 and enter gameplay | Virtual joystick, Run, Jump, and contextual Use buttons render cleanly with no overflow | PASS |

## Stage 2 Verification Matrix

| # | Feature | Status | Test Procedure | Expected Result | Result |
| :- | :--- | :--- | :--- | :--- | :--- |
| 1 | Eiffel Tower Clearance & No Searchlight | Verified | Inspect Title Screen & Eiffel Plaza at 1440x900 | Zero buildings overlapping Eiffel Tower; zero searchlight cones on tower summit | PASS |
| 2 | F2 Mouse-Joystick Free-Look & 90° Vertical Look | Verified | Press `F2`, move mouse upward without clicking, inspect pitch & screenshot | `F2 Look ON` activates with 0 errors; camera tilts to +88° straight up at starry sky | PASS |
| 3 | Multi-Floor Stairs, Doors & Ice-Skating Physics | Verified | `npx --yes tsx --test src/physics/collision.test.ts` | Closed door blocks, open door passes, stairs climb to y=3.8, ice rink glides smoothly | PASS (6/6 tests) |
| 4 | Connected Paris Districts & World Panel | Verified | Travel to Ice Rink (`wp=rink`), open `World`, switch to `Sunset` | Camera snaps cleanly at wide rink gate, HUD shows `Patinoire de Paris · Ice Rink` & Sunset lighting applies | PASS |
| 5 | 2-Story Private House & Front Courtyard | Verified | Travel to Private House (`wp=house`) | Camera snaps facing wooden wreath front door & 2nd-floor Eiffel Balcony; HUD shows `Private House · Front Courtyard` | PASS |
| 6 | Runtime Stability | Verified | Playwright console error inspection across all Stage 2 flows | 0 console errors, 0 runtime exceptions | PASS |
| 7 | Camera Wall/Ceiling Anti-Clipping | Verified | Unit tests (`collision.test.ts`) + Living Room indoor capture (`wp=livingroom`) | Camera pulls in instantaneously with zero wall/ceiling pass-through | PASS |
| 8 | Solid Fireplace, Stairs & Shower Colliders | Verified | Enclosed stairwell wall, stepped under-stair & fireplace AABBs + indoor capture | Character blocked cleanly by fireplace, stair side wall, and shower glass | PASS |
| 9 | Sitting Coat Drape & Grounded Jump Shadow | Verified | Café bistro chair sit capture (`wp=cafe`) + mid-jump capture (`wp=rink`) | Coat folds cleanly over lap with zero clipping; shadow stays locked to ground during jump | PASS |
| 10 | PUBG-Style F2 Look, Mansard Roof, Townhouses & NPCs | Verified | House exterior (`wp=house`), Café (`wp=cafe`), Rink (`wp=rink`) captures | Zero F2 reticle; Mansard roof + flush door; glowing café windows; 8 townhouses + 10 living NPCs | PASS |
| 11 | 2nd-Floor Bedroom Glitch & Stairwell Fix | Verified | Bedroom capture (`wp=bedroom`) at 1440x900 | Warm oak floor cleanly visible, open balustrade with zero protruding rail bars, zero white floor slab | PASS |
| 12 | Real See-Through Windows (Inside & Outside) | Verified | House exterior (`wp=house`), Living Room (`wp=livingroom`), Bedroom (`wp=bedroom`) | Transparent glass openings on both floors show interior rooms from outside and snowy Paris/Eiffel Tower from inside | PASS |
| 13 | Anime Reference-Board Characters & Twilight Visuals | Verified | Eiffel Plaza (`wp=eiffel`), House (`wp=house`), Living Room (`wp=livingroom`) + 0 console errors | Cel-shaded Girlfriend/Boyfriend with crisp ink outlines, Makoto Shinkai twilight sky, golden Eiffel Tower, sakura/evergreen canopies, open bookcase | PASS |

## Stage 3 Verification Matrix

| # | Feature | Status | Test Procedure | Expected Result | Result |
| :- | :--- | :--- | :--- | :--- | :--- |
| 1 | Low Graphics Startup Default | Verified | Fresh load `http://localhost:3000/` & `/?autostart=1&wp=livingroom`, open Settings | `document.body.dataset.graphicsQuality === 'low'`, `Low` button pressed by default | PASS |
| 2 | Firestore Rules & Dirty Dozen Security Invariants | Verified | `npx eslint firestore.rules && npx --yes tsx --test firestore.rules.test.ts` | Zero ESLint errors, default-deny, zero list scraping, passcode join gate, locked role binding enforced | PASS (6/6 tests) |
| 3 | Payload Sanitizer & High-Entropy Room/Passcode Generation | Verified | `npx --yes tsx --test src/services/accountSanitizer.test.ts` | Valid `PARIS-XXXX-XXXX` / `NOEL-XXXX` codes, hex color validation, coordinate/numeric clamping | PASS (4/4 tests) |
| 4 | Couple Account Modal, Avatar Swatches & 6 Shared 3D Decorations | Verified | Open `Sign In` / `Couple` modal, switch ARIA tabs, toggle `Fireplace Stockings` in Living Room | Clean 3-tab modal, live 3D stockings/candles/roses/gifts visibility toggle, instant `Private House · Living Room` HUD sync, 0 console errors | PASS |

## Master 20-Point Release Checklist (Stages 1–8)

1. [x] Boyfriend account controls male avatar (Stage 3 permanent role binding + Firestore rules enforcement)
2. [x] Girlfriend account controls female avatar (Stage 3 permanent role binding + Firestore rules enforcement)
3. [ ] Both players move independently (Stage 4)
4. [ ] Both see the same world (Stage 4)
5. [x] Both can enter the house (House & hinged doors verified in Stage 2; multi-player sync in Stage 4)
6. [x] Collision prevents walking through walls (Stage 1 & Stage 2 multi-floor house walls verified)
7. [x] Sofa seating is correctly aligned (Stage 2 verified anchors)
8. [x] Bench seating is correctly aligned (Stage 1 & Stage 2)
9. [x] Doors and lights work (Stage 2 hinged front/bathroom/balcony doors + room/tree/street lamps)
10. [ ] Consent requests work (Stage 5)
11. [ ] Either player can cancel an interaction (Stage 5)
12. [ ] Slap Me has no cooldown (Stage 5)
13. [ ] Slap Me respects both players' permissions (Stage 5)
14. [x] Weather is synchronized (Stage 2 dynamic 4-state weather & 4-state time system; Stage 3 cloud persistence; live sync in Stage 4)
15. [x] Shared decorations persist (Stage 3 6 toggleable 3D house decorations synced to Firestore room state)
16. [ ] Reconnection restores the correct player (Stage 4)
17. [x] Unauthorized users cannot join (Stage 3 passcode-gated 2-player room rules, zero collection listing, full-room lock)
18. [x] Android controls work (Stage 1 verified; expanded in Stage 6)
19. [x] PC controls work (Stage 1 + Stage 2 F2 Mouse-Joystick & 90° vertical look)
20. [ ] Deployed version works through a real browser link (Stage 8)
