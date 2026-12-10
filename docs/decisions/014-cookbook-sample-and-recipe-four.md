# 014: The cookbook sample is a box, and recipe 4 measures to a point

- **Decision** — The cookbook's sample store covers a rectangle of the city, not a named neighborhood, and recipe 4 measures distance to a point on the map, not to a bus stop.

- **Why this came up** — The requirement asks for a sample "covering one neighborhood" and a recipe for lots that are "buildable, buyable and near a bus stop". The project holds no neighborhood boundary file and no transit stops. Writing either into a recipe would mean naming a neighborhood or a stop from memory, which the project's first rule forbids.

- **Options**
  1. *Wait for the files.* Fully matches the requirement. Cost: no sample store, so no cookbook at all, until two more datasets are loaded and checked.
  2. *Use a box, and a point (chosen).* The sample is every lot inside stated latitude and longitude bounds (2,021 lots, 14 for sale). Recipe 4 keeps "buildable" and "buyable" and measures meters to the middle of the box. Cost: the recipe no longer answers the transit question, and the sample has no name a reader recognizes.
  3. *Mark recipe 4 as waiting, like 7 and 8.* Honest, and simplest. Cost: the only recipe that shows Relate measuring distance, and the only one using the for-sale data, would show nothing.

- **What we chose and why** — Option 2. Claude's call, for Tarik to overrule. The recipe's title and first paragraph say plainly that transit stops are not loaded. Swapping the point for stops later changes one line of the query.

- **What we gave up** — The "near a bus stop" claim in the requirement, for now. A named neighborhood in the sample. Recipes 7 and 8 remain without results.

- **How we'll know if this was right** — When transit stops are loaded, recipe 4 changes by one `MATCH` line and its recorded result, and nothing else in the cookbook moves.

- **What actually happened** —
