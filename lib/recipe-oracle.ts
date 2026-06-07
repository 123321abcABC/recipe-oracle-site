import {
  type ChickenPartId,
  fallbackRecipes,
  ingredientGroups,
  recipesByIngredient,
  stapleVariantGroups,
  type Ingredient,
  type IngredientGroupId,
  type RecipeOption,
  type StapleVariantGroupId,
  type StapleVariantOption,
  type TasteTag,
  type TimeTag
} from "@/data/recipe-oracle";

export type SelectedIngredient = Ingredient & {
  slotId: string;
  groupId: IngredientGroupId;
  groupName: string;
};

export type IngredientSlot = {
  id: string;
  ingredient: Ingredient;
  locked: boolean;
};

export type IngredientSlotMap = Record<IngredientGroupId, IngredientSlot[]>;

export type RecentRecipeHistory = {
  dishesByIngredient: Record<string, string[]>;
  ingredientsByGroup: Partial<Record<IngredientGroupId, string[]>>;
};

export type RecipePreferences = {
  taste: TasteTag | "不限";
  time: TimeTag | "不限";
};

export const defaultRecipePreferences: RecipePreferences = {
  taste: "不限",
  time: "不限"
};

export const ingredientSlotLimits: Record<
  IngredientGroupId,
  { defaultCount: number; min: number; max: number }
> = {
  meat: { defaultCount: 1, min: 0, max: 3 },
  vegetable: { defaultCount: 1, min: 0, max: 4 },
  staple: { defaultCount: 1, min: 1, max: 1 }
};

export type RecipeDishCandidate = RecipeOption & {
  id: string;
  candidatePoolSize: number;
  selectedChickenPart?: ChickenPartId;
  selectedStapleVariant?: StapleVariantSelection;
};

export type StapleVariantSelection = StapleVariantOption & {
  groupId: StapleVariantGroupId;
  label: string;
};

export type RecipeDishRecommendation = RecipeDishCandidate & {
  ingredient: SelectedIngredient;
  optionDishes: RecipeDishCandidate[];
  optionOrder: string[];
  optionCursor: number;
  candidateSignature: string;
  selectedStapleVariant?: StapleVariantSelection;
};

export type MenuRecommendation = {
  id: string;
  selectedIngredients: SelectedIngredient[];
  dishes: RecipeDishRecommendation[];
};

export function getInitialIngredientSlots(): IngredientSlotMap {
  return Object.fromEntries(
    ingredientGroups.map((group) => [
      group.id,
      Array.from({ length: ingredientSlotLimits[group.id].defaultCount }, (_, index) =>
        createSlot(group.id, group.ingredients[index % group.ingredients.length], index + 1)
      )
    ])
  ) as IngredientSlotMap;
}

export function getRandomIngredient(
  groupId: IngredientGroupId,
  excludeNames: string | string[] = [],
  recentIngredientHistory: string[] = []
): Ingredient {
  const group = ingredientGroups.find((item) => item.id === groupId);

  if (!group) {
    throw new Error(`Unknown ingredient group: ${groupId}`);
  }

  const excluded = normalizeExclusionList(excludeNames);
  const recentHistory = recentIngredientHistory.slice(
    0,
    getIngredientHistoryLimit(group.ingredients.length)
  );
  const softExcluded = new Set([...excluded, ...recentHistory]);
  const preferredCandidates = group.ingredients.filter(
    (ingredient) => !softExcluded.has(ingredient.name)
  );
  const fallbackCandidates = group.ingredients.filter(
    (ingredient) => !excluded.has(ingredient.name)
  );

  return pickRandom(
    preferredCandidates.length > 0
      ? preferredCandidates
      : fallbackCandidates.length > 0
        ? fallbackCandidates
        : group.ingredients
  );
}

export function getRandomIngredientSlots(
  recentIngredientHistory: Partial<Record<IngredientGroupId, string[]>> = {}
): IngredientSlotMap {
  return Object.fromEntries(
    ingredientGroups.map((group) => {
      const slots: IngredientSlot[] = [];

      for (let index = 0; index < ingredientSlotLimits[group.id].defaultCount; index += 1) {
        slots.push(
          createSlot(
            group.id,
            getRandomIngredient(
              group.id,
              slots.map((slot) => slot.ingredient.name),
              recentIngredientHistory[group.id]
            ),
            index + 1
          )
        );
      }

      return [group.id, slots];
    })
  ) as IngredientSlotMap;
}

export function toSelectedIngredients(
  ingredientSlots: IngredientSlotMap
): SelectedIngredient[] {
  return ingredientGroups.flatMap((group) => {
    return ingredientSlots[group.id]
      .filter((slot) => slot.locked)
      .map((slot) => ({
        ...slot.ingredient,
        slotId: slot.id,
        groupId: group.id,
        groupName: group.name
      }));
  });
}

export function getIngredientKey(ingredient: SelectedIngredient): string {
  return `${ingredient.groupId}:${ingredient.slotId}:${ingredient.name}`;
}

export function createRandomIngredientSlot(
  groupId: IngredientGroupId,
  existingSlots: IngredientSlot[],
  recentIngredientHistory: string[] = []
): IngredientSlot {
  return createSlot(
    groupId,
    getRandomIngredient(
      groupId,
      existingSlots.map((slot) => slot.ingredient.name),
      recentIngredientHistory
    )
  );
}

export function generateMenu(
  selectedIngredients: SelectedIngredient[],
  currentMenu?: MenuRecommendation | null,
  chickenParts: Partial<Record<string, ChickenPartId>> = {},
  preferences: RecipePreferences = defaultRecipePreferences,
  recentDishHistory: Record<string, string[]> = {},
  batchMode: "initial" | "advance" = "initial"
): MenuRecommendation {
  const dishes = selectedIngredients.map((ingredient) => {
    const ingredientKey = getIngredientKey(ingredient);
    const previousDish = currentMenu?.dishes.find(
      (dish) => getIngredientKey(dish.ingredient) === ingredientKey
    );
    const chickenPart = getChickenPartForIngredient(ingredient, chickenParts[ingredientKey]);

    return generateDishForIngredient(
      ingredient,
      previousDish?.dishName,
      chickenPart,
      preferences,
      recentDishHistory[ingredient.name],
      previousDish,
      batchMode
    );
  });

  return {
    id: createId("menu"),
    selectedIngredients,
    dishes
  };
}

export function rerollDishInMenu(
  menu: MenuRecommendation,
  ingredientKey: string,
  chickenParts: Partial<Record<string, ChickenPartId>> = {},
  preferences: RecipePreferences = defaultRecipePreferences,
  recentDishHistory: Record<string, string[]> = {},
  batchMode: "initial" | "advance" = "advance"
): MenuRecommendation {
  return {
    ...menu,
    id: createId("menu"),
    dishes: menu.dishes.map((dish) => {
      if (getIngredientKey(dish.ingredient) !== ingredientKey) {
        return dish;
      }

      return generateDishForIngredient(
        dish.ingredient,
        dish.dishName,
        getChickenPartForIngredient(dish.ingredient, chickenParts[ingredientKey]),
        preferences,
        recentDishHistory[dish.ingredient.name],
        dish,
        batchMode
      );
    })
  };
}

export function selectDishInMenu(
  menu: MenuRecommendation,
  ingredientKey: string,
  dishName: string
): MenuRecommendation {
  return {
    ...menu,
    id: createId("menu"),
    dishes: menu.dishes.map((dish) => {
      if (getIngredientKey(dish.ingredient) !== ingredientKey) {
        return dish;
      }

      const selected = dish.optionDishes.find((option) => option.dishName === dishName);

      return selected ? applySelectedDish(dish, selected) : dish;
    })
  };
}

export function selectStapleVariantInMenu(
  menu: MenuRecommendation,
  ingredientKey: string,
  variantId: string
): MenuRecommendation {
  return {
    ...menu,
    id: createId("menu"),
    dishes: menu.dishes.map((dish) => {
      if (getIngredientKey(dish.ingredient) !== ingredientKey || !dish.stapleVariantGroupId) {
        return dish;
      }

      const selectedVariant = getStapleVariantSelection(dish.stapleVariantGroupId, variantId);

      return selectedVariant ? { ...dish, selectedStapleVariant: selectedVariant } : dish;
    })
  };
}

export function generateDishForIngredient(
  ingredient: SelectedIngredient,
  avoidDishName?: string,
  chickenPart: ChickenPartId = "any",
  preferences: RecipePreferences = defaultRecipePreferences,
  recentDishHistory: string[] = [],
  previousDish?: RecipeDishRecommendation,
  batchMode: "initial" | "advance" = "initial"
): RecipeDishRecommendation {
  const options = getRecipeOptions(ingredient, chickenPart);
  const preferredOptions = filterRecipeOptions(options, preferences);
  const candidateSignature = createCandidateSignature(preferredOptions);
  const shouldAdvancePrevious =
    batchMode === "advance" &&
    previousDish?.candidateSignature === candidateSignature &&
    previousDish.optionOrder.length > 0;
  const batchState = shouldAdvancePrevious
    ? getNextDishBatch(
        preferredOptions,
        previousDish.optionOrder,
        previousDish.optionCursor,
        previousDish.dishName
      )
    : getInitialDishBatch(preferredOptions, avoidDishName, recentDishHistory);
  const selected = batchState.optionDishes.find(
    (option) => option.dishName === previousDish?.dishName
  ) ?? batchState.optionDishes[0];
  const selectedStapleVariant = getSelectedStapleVariant(selected, previousDish);

  return {
    ...selected,
    id: createId(getIngredientKey(ingredient)),
    ingredient,
    candidatePoolSize: preferredOptions.length,
    optionDishes: batchState.optionDishes,
    optionOrder: batchState.optionOrder,
    optionCursor: batchState.optionCursor,
    candidateSignature,
    selectedChickenPart: ingredient.name === "鸡" ? chickenPart : undefined,
    selectedStapleVariant
  };
}

export function getDishHistoryLimit(poolSize: number): number {
  if (poolSize <= 1) return 0;
  if (poolSize <= 3) return 1;
  if (poolSize <= 5) return 2;
  if (poolSize <= 8) return 3;
  if (poolSize <= 12) return 4;
  if (poolSize <= 18) return 6;
  if (poolSize <= 30) return 8;
  if (poolSize <= 50) return 12;
  return 15;
}

export function getIngredientHistoryLimit(poolSize: number): number {
  if (poolSize <= 3) return 1;
  if (poolSize <= 6) return 2;
  if (poolSize <= 10) return 3;
  if (poolSize <= 15) return 4;
  if (poolSize <= 25) return 6;
  return 8;
}

function getRecipeOptions(
  ingredient: SelectedIngredient,
  chickenPart: ChickenPartId
): RecipeOption[] {
  const options = recipesByIngredient[ingredient.name] ?? fallbackRecipes;

  if (ingredient.name !== "鸡") {
    return options;
  }

  if (chickenPart === "wing") {
    return options.filter((option) => option.chickenPart === "wing");
  }

  if (chickenPart === "leg") {
    return options.filter((option) => option.chickenPart !== "wing");
  }

  return options;
}

function filterRecipeOptions(
  options: RecipeOption[],
  preferences: RecipePreferences
): RecipeOption[] {
  const tasteSelected = preferences.taste !== "不限";
  const timeSelected = preferences.time !== "不限";

  if (tasteSelected && timeSelected) {
    const exactMatches = options.filter(
      (option) =>
        option.timeTag === preferences.time &&
        option.tasteTags.includes(preferences.taste as TasteTag)
    );

    if (exactMatches.length > 0) {
      return exactMatches;
    }
  }

  if (timeSelected) {
    const timeMatches = options.filter((option) => option.timeTag === preferences.time);

    if (timeMatches.length > 0) {
      return timeMatches;
    }
  }

  if (tasteSelected) {
    const tasteMatches = options.filter((option) =>
      option.tasteTags.includes(preferences.taste as TasteTag)
    );

    if (tasteMatches.length > 0) {
      return tasteMatches;
    }
  }

  return options;
}

function getChickenPartForIngredient(
  ingredient: SelectedIngredient,
  chickenPart?: ChickenPartId
): ChickenPartId {
  return ingredient.name === "鸡" ? chickenPart ?? "any" : "any";
}

function getInitialDishBatch(
  candidates: RecipeOption[],
  avoidDishName?: string,
  recentDishHistory: string[] = []
): {
  optionDishes: RecipeDishCandidate[];
  optionOrder: string[];
  optionCursor: number;
} {
  const optionOrder = buildDishOptionOrder(candidates, avoidDishName, recentDishHistory);

  return getNextDishBatch(candidates, optionOrder, 0);
}

function getNextDishBatch(
  candidates: RecipeOption[],
  optionOrder: string[],
  optionCursor: number,
  avoidDishName?: string
): {
  optionDishes: RecipeDishCandidate[];
  optionOrder: string[];
  optionCursor: number;
} {
  const normalizedOrder = normalizeDishOptionOrder(candidates, optionOrder);
  const avoidedNames = normalizeExclusionList(avoidDishName ?? []);

  if (candidates.length <= 4) {
    return {
      optionDishes: normalizedOrder.map((dishName) =>
        createDishCandidate(getRecipeOptionByName(candidates, dishName), candidates.length)
      ),
      optionOrder: normalizedOrder,
      optionCursor: 0
    };
  }

  const safeCursor = Math.min(optionCursor, normalizedOrder.length);
  const nextSlice = normalizedOrder.slice(safeCursor, safeCursor + 4);
  const remainingNames = nextSlice.filter((dishName) => !avoidedNames.has(dishName));
  let nextOrder = normalizedOrder;
  let nextCursor = safeCursor + nextSlice.length;
  let batchNames = remainingNames;

  if (batchNames.length < 4) {
    const nextCycleOrder = shuffle(candidates.map((option) => option.dishName));
    const fillNames = nextCycleOrder
      .filter((dishName) => !batchNames.includes(dishName) && !avoidedNames.has(dishName))
      .slice(0, 4 - batchNames.length);

    batchNames = [...batchNames, ...fillNames];
    nextOrder = nextCycleOrder;
    nextCursor = fillNames.length;
  }

  return {
    optionDishes: batchNames.map((dishName) =>
      createDishCandidate(getRecipeOptionByName(candidates, dishName), candidates.length)
    ),
    optionOrder: nextOrder,
    optionCursor: nextCursor
  };
}

function buildDishOptionOrder(
  candidates: RecipeOption[],
  avoidDishName?: string,
  recentDishHistory: string[] = []
): string[] {
  const currentExclusions = normalizeExclusionList(avoidDishName ?? []);
  const recentHistory = recentDishHistory.slice(0, getDishHistoryLimit(candidates.length));
  const softExclusions = new Set([...currentExclusions, ...recentHistory]);
  const preferredCandidates = candidates.filter((option) => !softExclusions.has(option.dishName));
  const fallbackCandidates = candidates.filter((option) => softExclusions.has(option.dishName));

  return [...shuffle(preferredCandidates), ...shuffle(fallbackCandidates)].map(
    (option) => option.dishName
  );
}

function normalizeDishOptionOrder(
  candidates: RecipeOption[],
  optionOrder: string[]
): string[] {
  const candidateNames = candidates.map((option) => option.dishName);
  const candidateNameSet = new Set(candidateNames);
  const knownNames = optionOrder.filter((dishName) => candidateNameSet.has(dishName));
  const missingNames = candidateNames.filter((dishName) => !knownNames.includes(dishName));

  return [...knownNames, ...shuffle(missingNames)];
}

function getRecipeOptionByName(candidates: RecipeOption[], dishName: string): RecipeOption {
  return candidates.find((option) => option.dishName === dishName) ?? candidates[0];
}

function createDishCandidate(
  option: RecipeOption,
  candidatePoolSize: number
): RecipeDishCandidate {
  return {
    ...option,
    id: createId(`dish-${option.dishName}`),
    candidatePoolSize
  };
}

function applySelectedDish(
  dish: RecipeDishRecommendation,
  selected: RecipeDishCandidate
): RecipeDishRecommendation {
  return {
    ...dish,
    dishName: selected.dishName,
    method: selected.method,
    tasteTags: selected.tasteTags,
    timeTag: selected.timeTag,
    sceneTags: selected.sceneTags,
    steps: selected.steps,
    chickenPart: selected.chickenPart,
    stapleVariantGroupId: selected.stapleVariantGroupId,
    tip: selected.tip,
    candidatePoolSize: selected.candidatePoolSize,
    selectedChickenPart: dish.selectedChickenPart,
    selectedStapleVariant: getDefaultStapleVariant(selected)
  };
}

function getSelectedStapleVariant(
  selected: RecipeDishCandidate,
  previousDish?: RecipeDishRecommendation
): StapleVariantSelection | undefined {
  if (!selected.stapleVariantGroupId) {
    return undefined;
  }

  if (
    previousDish?.dishName === selected.dishName &&
    previousDish.selectedStapleVariant?.groupId === selected.stapleVariantGroupId
  ) {
    return previousDish.selectedStapleVariant;
  }

  return getDefaultStapleVariant(selected);
}

function getDefaultStapleVariant(
  option: Pick<RecipeOption, "stapleVariantGroupId">
): StapleVariantSelection | undefined {
  if (!option.stapleVariantGroupId) {
    return undefined;
  }

  return getStapleVariantSelection(option.stapleVariantGroupId, undefined);
}

function getStapleVariantSelection(
  groupId: StapleVariantGroupId,
  variantId?: string
): StapleVariantSelection | undefined {
  const group = stapleVariantGroups[groupId];
  const selectedOption =
    group.options.find((option) => option.id === variantId) ?? group.options[0];

  return selectedOption
    ? {
        ...selectedOption,
        groupId: group.id,
        label: group.label
      }
    : undefined;
}

function createCandidateSignature(candidates: RecipeOption[]): string {
  return candidates.map((option) => option.dishName).join("|");
}

function shuffle<T>(items: T[]): T[] {
  const nextItems = [...items];

  for (let index = nextItems.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [nextItems[index], nextItems[swapIndex]] = [nextItems[swapIndex], nextItems[index]];
  }

  return nextItems;
}

function normalizeExclusionList(excludeNames: string | string[]): Set<string> {
  return new Set(
    (Array.isArray(excludeNames) ? excludeNames : [excludeNames]).filter((name) => name.length > 0)
  );
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function createSlot(
  groupId: IngredientGroupId,
  ingredient: Ingredient,
  stableIndex?: number
): IngredientSlot {
  return {
    id: stableIndex ? `${groupId}-${stableIndex}` : createId(groupId),
    ingredient,
    locked: false
  };
}
