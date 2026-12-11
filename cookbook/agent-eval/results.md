# Agent test: with the graph and without it

Model: Claude (sonnet), through Claude Code. Expected answers are computed from `store/` when the test runs.
Both runs start in an empty folder with built-in tools, personal settings and memory switched off. The only difference is whether the read-only graph server is attached.

**With the graph: 8 of 8 right. Without: 1 of 8.**

| # | Question | Expected | With the graph | Without |
| --- | --- | --- | --- | --- |
| 1 | Which zoning district is Milwaukee tax key 3480615000 in? | RT4 | ✅ RT4 | ❌ Unknown (lookup returned no data) |
| 2 | In Milwaukee's RM7 zoning district, what is the minimum lot area per dwelling unit in square feet, and which code section sets it? | 150, 295-505-2 | ✅ 150 square feet per dwelling unit, s. 295-505-2 | ❌ 300 square feet per dwelling unit, Milwaukee Code of Ordinances § 295-505-2 (Table 295-505-2), unverified |
| 3 | How many vacant, city-owned lots in Milwaukee are in zoning districts where a two-family dwelling is a permitted use (status exactly 'permitted')? | 2885 | ✅ 2885 | ❌ not determined (no data retrieved) |
| 4 | How many Milwaukee zoning districts set a minimum lot area per dwelling unit below 1,000 square feet? | 7 | ✅ 7 | ❌ Unknown (not verified) |
| 5 | How many lots in Milwaukee are zoned LB2? | 6129 | ✅ 6129 | ❌ (no ANSWER line) store_active\"),x.get(\"last_modified\"),x[\"url\"]) for x in r[\"resources\"]]'","description":"Look up Milwaukee MPROP dataset reso |
| 6 | In Milwaukee's RT4 district, is a multi-family dwelling permitted, limited, special or prohibited? | limited | ✅ limited | ✅ Limited |
| 7 | On what printed page of the Milwaukee zoning code is the minimum lot area per dwelling unit for district RM4? | 786 | ✅ 786 | ❌ Unknown (not verified) |
| 8 | How many Milwaukee lots are both vacant and city-owned? | 3426 | ✅ 3426 | ❌ 3,000 |
