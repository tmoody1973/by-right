# City inputs

Record the download date and exact URL for each file. "Locate" means the page is not confirmed yet.

| # | Input | Save as | Where | Needed | Downloaded on | URL used |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Master Property File (MPROP) | `mprop.csv` | https://data.milwaukee.gov/dataset/mprop | Tue | 2026-12-08 (portal says file last modified 2026-12-08T10:00) | https://data.milwaukee.gov/dataset/562ab824-48a5-42cd-b714-87e205e489ba/resource/0a2c7f31-cd15-4151-8222-09dd57d5f16d/download/mprop.csv |
| 2 | MPROP documentation, land-use codes | `mprop-docs.pdf`, `land-use-codes.csv` | Linked from the MPROP page | Tue | 2026-12-08 (PDF only; `land-use-codes.csv` not made yet, the codes are Appendix G, pages 27 to 41) | https://data.milwaukee.gov/dataset/562ab824-48a5-42cd-b714-87e205e489ba/resource/3d94613b-a1df-4ed1-86d9-d9205925e2ab/download/mprop_fall_2024.pdf |
| 3 | Parcel Polygons | `parcels/` | https://data.milwaukee.gov/dataset/parcel-outlines | Tue | | |
| 4 | Zoning code Subchapter 5, Residential Districts | `zoning-ch295-sub5.pdf` | https://city.milwaukee.gov/zoningcode | Tue | | |
| 5 | Zoning code Subchapter 2, Definitions | `zoning-ch295-sub2.pdf` | https://city.milwaukee.gov/zoningcode | Tue | | |
| 6 | Proposed zoning code changes | `proposed-zoning-changes.pdf` | Locate: DCD engagement site | Wed | | |
| 7 | Housing Element (final plan, 2025) | `housing-element.pdf` | https://city.milwaukee.gov/ImageLibrary/Groups/cityDCD/planning/plans/Growing-MKE/Housing-Element---FINAL-PLAN---web.pdf | Wed | | |
| 8 | City-owned lots for sale | `city-lots-for-sale.*` | Locate | Wed | | |
| 9 | Tax-foreclosed property list | `tax-foreclosed.*` | Locate | Wed | | |
| 10 | Transit stops and routes (GTFS) | `gtfs/` | Locate: county transit system | Wed | | |
| 11 | Neighborhood boundaries | `neighborhoods/` | Locate: open data portal | Wed | | |
| 12 | Overlay boundaries, Subchapter 10 | `overlays/`, `zoning-ch295-sub10.pdf` | Locate boundaries; PDF on the zoning code page | Wed evening | | |
| 13 | Near West Side Area Plan | `area-plan-near-west.pdf` | https://city.milwaukee.gov/AreaPlans/NearWest.htm | Wed evening | | |

## File checks

| File | Bytes | SHA-256 | Notes |
| --- | --- | --- | --- |
| `mprop.csv` | 90,096,784 | `5f9fe31278ef3f07f4d04c7cee67dee2f90f8fbbd2991d665ef66df766b32a33` | 159,950 rows, 92 columns, old-Mac line endings (CR). License on the portal: Creative Commons Attribution. |
| `mprop-docs.pdf` | 764,130 | `11099177344e3c40f9eef4fa81c32a4a8b87b13bcf2c9c70aeac168a7c0c93dc` | 44 pages, "Master Property File Documentation", file name `mprop_fall_2024.pdf`. |

Links were found through the portal's catalog API, `https://data.milwaukee.gov/api/3/action/package_show?id=mprop`.
