# NAV02_STAGE0_BASELINE_REPORT.md
## CMMS-TPT — NAV-02 Stage 0: Git Baseline + Verification

Date: 2026-11-24
Status: COMPLETE

### 1. Git Baseline
- BASELINE_COMMIT: `2c6ca5808a176bfeba355c97ec8258611811abb2`
- Pre-Stage-0 working tree: clean (no tracked modifications). 29 untracked files under `docs/` (NAV-01/NAV-01.7C/NAV-01.8 documentation) — preserved, not modified.
- Uncommitted user changes: none on tracked files at baseline. All untracked doc files retained.
- Rollback target: `2c6ca5808a176bfeba355c97ec8258611811abb2` (recorded, not executed).
- Feature branch: NAV-02 work committed on working tree; user's untracked files untouched.

### 2. NAV-01.8 CSV vs Source Verification
- CSV rows: 263, unique routes: 263 (matches).
- Static: 244, Dynamic: 19 (matches).
- Sidebar hrefs: 141 (Primary 63, Secondary 78) (matches).
- Menu groups: 12 (matches).
- Outside sidebar: 8 (matches).
- Legacy candidates: 12 (11 Redirect + 1 Deprecation Candidate) (matches).
- Permission gaps: 14 (matches).
- Decisions: 23 (KEEP 231, MOVE 6, OUTSIDE 8, LEGACY 12, INVESTIGATE 4, CROSS-LINK 2) (matches).
- Permission keys (distinct, sidebar): 131 (matches).
- No baseline drift detected.

### 3. Route Count Verification
- Total routes in `frontend/app/`: 263 (verified by build output listing).
- No route added/removed/renamed.

### 4. Permission Key Set Verification
- Source (sidebar-nav.tsx): 131 distinct perm keys.
- CSV (sidebar items): 131 distinct perm keys.
- Set equality: 0 diff both ways (PASS).

### 5. Conclusion
Stage 0 baseline recorded. No drift. No source code changed during Stage 0 (verification only). Ready for Stage 1.