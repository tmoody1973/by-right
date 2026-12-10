// Where the recipe files live, for the cookbook screens. Read on the server only.
import path from "node:path";
import { loadRecipes, type Recipe } from "./recipes";

export const cookbook = (): Recipe[] => loadRecipes(process.env.BYRIGHT_COOKBOOK ?? path.resolve(process.cwd(), "../cookbook"));
