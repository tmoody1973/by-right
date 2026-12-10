# City inputs

Record the download date and exact URL for each file. "Locate" means the page is not confirmed yet.

| # | Input | Save as | Where | Needed | Downloaded on | URL used |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Master Property File (MPROP) | `mprop.csv` | https://data.milwaukee.gov/dataset/mprop | Tue | 2026-12-08 (portal says file last modified 2026-12-08T10:00) | https://data.milwaukee.gov/dataset/562ab824-48a5-42cd-b714-87e205e489ba/resource/0a2c7f31-cd15-4151-8222-09dd57d5f16d/download/mprop.csv |
| 2 | MPROP documentation, land-use codes | `mprop-docs.pdf`, `land-use-codes.csv` | Linked from the MPROP page | Tue | 2026-12-08 (PDF only; `land-use-codes.csv` not made yet, the codes are Appendix G, pages 27 to 41) | https://data.milwaukee.gov/dataset/562ab824-48a5-42cd-b714-87e205e489ba/resource/3d94613b-a1df-4ed1-86d9-d9205925e2ab/download/mprop_fall_2024.pdf |
| 3 | Parcel Polygons | `parcels/` | https://data.milwaukee.gov/dataset/3e238aee-5a21-4e2f-8ae7-803440c5d88a/resource/83503103-1049-4bc6-851f-2597d9cf580e/download/parcelpolygontax.zip | 2026-12-09 | 40,136,255 bytes | sha256 `eacf35c23b8992721850b3bb1ac0179642647dc6fc9c6d75ea49b570b878fa17`; shapefile, 159,950 outlines, map grid EPSG:32054 (NAD27 Wisconsin South, feet) |
| 4 | Zoning code Subchapter 5, Residential Districts | `zoning-ch295-sub5.pdf` | https://city.milwaukee.gov/zoningcode | Tue 2026-12-08 (saved by hand by Tarik; the site refuses scripted requests) | Exact link not recorded yet: Tarik to supply |
| 5 | Zoning code Subchapter 2, Definitions | `zoning-ch295-sub2.pdf` | https://city.milwaukee.gov/zoningcode | Tue 2026-12-08 (saved by hand by Tarik; the site refuses scripted requests) | Exact link not recorded yet: Tarik to supply |
| 6 | Proposed zoning code changes | `proposed-zoning-changes.pdf` | Locate: DCD engagement site | Wed 2026-12-09 (plain download by Claude) | https://engage.milwaukee.gov/download_file/4555/920 |
| 7 | Housing Element (final plan, 2025) | `housing-element.pdf` | https://city.milwaukee.gov/ImageLibrary/Groups/cityDCD/planning/plans/Growing-MKE/Housing-Element---FINAL-PLAN---web.pdf | Wed 2026-12-09 (saved by hand by Tarik; the site refuses scripted requests) | Exact link not recorded yet: Tarik to supply |
| 8 | City-owned lots for sale | `city-lots-for-sale.*` | Locate | Wed | | |
| 9 | Tax-foreclosed property list | `tax-foreclosed.*` | Locate | Wed | | |
| 10 | Transit stops and routes (GTFS) | `gtfs/` | Locate: county transit system | Wed | | |
| 11 | Neighborhood boundaries | `neighborhoods/` | Locate: open data portal | Wed | | |
| 12 | Overlay boundaries, Subchapter 10 | `overlays/`, `zoning-ch295-sub10.pdf` | Locate boundaries; PDF on the zoning code page | Wed evening 2026-12-09 (saved by hand by Tarik; the site refuses scripted requests) | Exact link not recorded yet: Tarik to supply |
| 13 | Near West Side Area Plan | `area-plan-near-west.pdf` | https://city.milwaukee.gov/AreaPlans/NearWest.htm | Wed evening 2026-12-09 (saved by hand by Tarik; the site refuses scripted requests) | Exact link not recorded yet: Tarik to supply |

## File checks

| File | Bytes | SHA-256 | Notes |
| --- | --- | --- | --- |
| `mprop.csv` | 90,096,784 | `5f9fe31278ef3f07f4d04c7cee67dee2f90f8fbbd2991d665ef66df766b32a33` | 159,950 rows, 92 columns, old-Mac line endings (CR). License on the portal: Creative Commons Attribution. |
| `mprop-docs.pdf` | 764,130 | `11099177344e3c40f9eef4fa81c32a4a8b87b13bcf2c9c70aeac168a7c0c93dc` | 44 pages, "Master Property File Documentation", file name `mprop_fall_2024.pdf`. |
| `zoning-ch295-sub5.pdf` | 862,440 | `fa92de2c8d86f6e448aae129436b455d23dc11d8815a6123e58df11ceb77ae49` | 35 pages. Printed page = PDF page + 770. Page footers are dated 4/22/2025 and 7/15/2025. Use table 295-503-1 starts on PDF page 3 (printed 773); design standards table 295-505-2 is on PDF pages 14 and 16 (printed 784, 786). Saved with a leading space in its name; renamed. |
| `zoning-ch295-sub2.pdf` | 817,483 | `26d0f1fe2b2b5fb0424aa77110e677155f1c006a0f759178de29fab1fb9f8ac2` | 42 pages. Printed page = PDF page + 660. Page footers carry different dates (7/15/2025 on p. 661, 10/13/2026 on p. 686). |
| `proposed-zoning-changes.pdf` | 12,572,421 | `a55cfbafcb8f18df4b42c10b3652b7156279c214aaf65fde66f521df963b046e` | 66 pages. Cover reads "Housing Zoning Code Tune-up, Information Packet - Nov. 2026". |
| `housing-element.pdf` | 11,178,514 | `51104d2377cddddcab810a0e830a91467a75580ff019e3b5dfa2357535b9cf57` | 72 pages. Cover reads "AUGUST 2025", "City of Milwaukee Comprehensive Plan // Housing Element". Downloaded as `Housing-Element---FINAL-PLAN---web.pdf`. |
| `zoning-ch295-sub6.pdf` | 597,837 | `198a9062664ed8499838570152f0111392dd126366a4950b0dd3e28f32362f24` | 24 pages, "Subchapter 6, Commercial Districts" (s. 295-601 to 295-605). First page is printed p. 811, footer dated 7/15/2025. Downloaded as `CH295-sub6.pdf`. Printed page = PDF page + 810 for PDF pages 1 to 12 only: PDF pages 13 and 14 are printed 822a and 822b, so from PDF page 15 on it is PDF page + 808. Footer dates vary by page (7/15/2025 or 6/11/2024). Saved by hand by Tarik on Wed 2026-12-09 from https://city.milwaukee.gov/zoningcode. Not yet read for rules; nothing from it is in the vault. |
| `zoning-ch295-sub7.pdf` | 461,078 | `2421b641c3c1be9b8ca48d4d3606f6402d19a786c0a8285862da7064550ef382` | 18 pages, "Subchapter 7, Downtown Districts" (s. 295-701 to 295-705). First page is printed p. 841, footer dated 7/15/2025. Downloaded as `CH295-sub7.pdf`. Saved by hand by Tarik on Wed 2026-12-09 from https://city.milwaukee.gov/zoningcode. Not yet read for rules; nothing from it is in the vault. |
| `zoning-ch295-sub8.pdf` | 564,679 | `f395dadd8d8bae3399005bd5abab5532941310628f304644bf9933915c561112` | 20 pages, "Subchapter 8, Industrial Districts" (s. 295-801 to 295-805). First page is printed p. 871, footer dated 7/15/2025. Downloaded as `CH295-sub8.pdf`. Saved by hand by Tarik on Wed 2026-12-09 from https://city.milwaukee.gov/zoningcode. Not yet read for rules; nothing from it is in the vault. |
| `zoning-ch295-sub9.pdf` | 493,119 | `877091e3a9b26e260197406e9a7d1679636b5260a2a84aed9869e1dc3c223524` | 22 pages, "Subchapter 9, Special Districts" (s. 295-901 to 295-903). First page is printed p. 901, footer dated 7/15/2025. Downloaded as `CH295-sub9.pdf`. Saved by hand by Tarik on Wed 2026-12-09 from https://city.milwaukee.gov/zoningcode. Not yet read for rules; nothing from it is in the vault. |
| `zoning-ch295-sub10.pdf` | 210,058 | `eaddbfbc441a084746cb7c6d39f81f8cf1b6a8d8aed0a24b793f4e8f18615c00` | 12 pages, "Subchapter 10, Overlay Zones". Downloaded as `CH295-sub10.pdf`. Overlay boundary files not collected yet. |
| `area-plan-near-west.pdf` | 15,740,122 | `fecdff4dd9bb8786d3020be6c20bd963b811a7605195c8ba1b1cb619cef7bf42` | 89 pages. Downloaded as `NearWestPlan.pdf`. **Check before use:** 19 pages carry a "DRAFT - Near West Side Comprehensive Plan" header (first page reads "Page 47"). Whether this is the adopted plan is not confirmed. |
| `area-plan-near-west-n27th-amendment.pdf` | 51,663,731 | `d7b7d03bea69da6c97452d748c72470ae6d7ba3d75bc16292641372891362d19` | 76 pages. Cover reads "North 27th Street Corridor Strategy, A Part of the Near West Side Area Plan", Department of City Development, January 2018. Page 12 says the strategy "will become an amendment to the Near West Side Area Plan". Supplied by Tarik on 2026-12-09 as the plan's amendment; downloaded as `North27thStreetPlan_FINAL.pdf`. Not one of the 13 inputs in the handoff. Link not recorded. |

Links were found through the portal's catalog API, `https://data.milwaukee.gov/api/3/action/package_show?id=mprop`.

## Near West Side Area Plan: adoption history

Supplied by Tarik on 2026-12-09, quoted as given (where the sentence comes from is not recorded yet):

> The Near West Side Area Plan was adopted by the Common Council on March 19, 2004; amended on March 3, 2009; and amended again on January 29, 2017 to include the North 27th Street Corridor Strategy.

**Date to confirm before it is shown anywhere:** the strategy's own cover is dated January 2018, and its page 12 speaks of adoption in the future ("Upon adoption by the Common Council, this North 27th Street Corridor Strategy will become an amendment"). A document dated January 2018 cannot have been adopted on January 29, 2017. Either the year in the sentence is 2018, or the file is a later printing. No date has been changed here.

Not collected: the March 3, 2009 amendment.

## City lots for sale (pages read 2026-12-09)

Tarik supplied these links on 2026-12-09 and said to read them with TinyFish (a page-reading service), because city.milwaukee.gov refuses plain scripted requests. Saved as text plus the page's links in `for-sale/` (not in git).

| Page | Saved as | What it holds |
| --- | --- | --- |
| https://city.milwaukee.gov/dcd/city-real-estate | `for-sale/real-estate.md` | Index page |
| https://city.milwaukee.gov/dcd/city-real-estate/homebuildingsites | `for-sale/home-building-sites.md` | 95 street addresses of lots offered for new homes, grouped by neighborhood, 9 marked "Pending"; 130 links to listing-sheet PDFs (not opened) |
| https://city.milwaukee.gov/dcd/city-real-estate/cre | `for-sale/commercial.md` | Commercial buildings for sale; no residential lot list |

First look, not yet built into anything: 94 of the 95 addresses match a residential parcel in the store by address; 90 of those are coded vacant and 92 carry the city-owned flag. The one with no match is 2477 N 35th St. The page gives addresses only, no tax keys and no prices.

## Building permits (downloaded 2026-12-09)

| File | From | Size | Check |
| --- | --- | --- | --- |
| `permits/buildingpermits.csv` | https://data.milwaukee.gov/dataset/9bada2e0-fad5-4545-8674-1b2c8c4e9f2f/resource/828e9630-d7cb-42e4-960e-964eae916397/download/buildingpermits.csv ("Residential and Commercial Permit Work Data", Creative Commons Attribution, portal says updated monthly) | 3,059,594 bytes | sha256 `c3ff9d0965b024e437ae8f2d64cf7ede25fad5a1b27a6300883217b653111454` |

16,685 rows, 16,384 distinct permit numbers. Every row has status "Issued". The newest issue date is 2026-06-15 although the portal shows the file as modified 2026-12-09. Lines end with a bare carriage return.

**Matched to lots on 2026-12-09** by `scripts/build_for_sale.py` (sha256 of `for-sale/home-building-sites.md`: `76ef9fb83a297787040a93b27d93232968b3f75c4dc60cde63804a9927ddf7d2`): 95 listed, 93 flagged on one lot each, 9 pending. Not flagged: 2724 North Buffum Street (two covered lots share the address), 2477 North 35th Street (no covered lot).
