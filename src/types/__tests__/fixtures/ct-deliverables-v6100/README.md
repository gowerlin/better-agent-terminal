# CT 6.10.0 work order `deliverables` fixtures (PLAN-075 / T1113, T1117)

CT 6.10.0 adds the optional work order frontmatter key `deliverables` (the work order's 產出文件; contract:
CT `work-order-template.md` § `deliverables`). All four files are CT's own examples, copied byte for byte from the
CT 6.10.0 release, `BMad-Control-Tower-v6.10.0/skills/control-tower/scripts/tests/fixtures/frontmatter/good/`
(`cmp` identical, T1117):

| File | SHA-256 | What it shows |
|---|---|---|
| `workorder-deliverables.md` | `aa2763c5b7dd02cae38f7bb7030ae2dcf10490344a63705c3cc11cb006d85f39` | two mappings: one with `series` / `categories` / `version`, one research report under `_ct-workorders/research/` |
| `workorder-deliverables-shorthand.md` | `f7e0c78b511872209257efdf0928ea38cdf4e0b62e0fe0b0a113b6b1f3be8c02` | the same two files: the spreadsheet as `path` + the same `series: "wbs-inventory"`, the research report as a plain string → the same paths |
| `workorder-deliverables-empty-list.md` | `f44dbc821a16914e5b5c80f9123008c5d3f1cf54601d5997ab611e06a414737e` | `deliverables: []` (a CT warning) → no items, nothing skipped |
| `workorder-deliverables-dotname.md` | `ba4aa32eb2b4bbab256145bebe6cce43f329687019d5283d2ed485a59cc67cb2` | file names containing `..` (`notes-v1..v2.md`, `a..b.md`): `..` blocks only a whole path segment → both read |

Read by `src/lib/__tests__/ct-deliverables.test.ts`. Do not edit these files: replace them with a new copy from CT
when CT changes them. The text is made up (example ids and paths, no real project data).
