# CT 6.10.0-pre.1 work order `deliverables` fixtures (PLAN-075 / T1113)

CT 6.10.0 adds the optional work order frontmatter key `deliverables` (the work order's 產出文件; contract:
CT `work-order-template.md` § `deliverables`). All three files are CT's own examples, copied byte for byte from
`BMad-Control-Tower-v6.10.0-pre.1/skills/control-tower/scripts/tests/fixtures/frontmatter/good/` (`cmp` identical):

| File | SHA-256 | What it shows |
|---|---|---|
| `workorder-deliverables.md` | `aa2763c5b7dd02cae38f7bb7030ae2dcf10490344a63705c3cc11cb006d85f39` | two mappings: one with `series` / `categories` / `version`, one research report under `_ct-workorders/research/` |
| `workorder-deliverables-shorthand.md` | `c83e40e861da254ab8a2bf5bcb3cbc57ca64b6eaaf33401a2c86c2796540f14e` | the same two files as plain strings → the same paths |
| `workorder-deliverables-empty-list.md` | `f44dbc821a16914e5b5c80f9123008c5d3f1cf54601d5997ab611e06a414737e` | `deliverables: []` (a CT warning) → no items, nothing skipped |

Read by `src/lib/__tests__/ct-deliverables.test.ts`. Do not edit these files: replace them with a new copy from CT
when CT changes them. The text is made up (example ids and paths, no real project data).
