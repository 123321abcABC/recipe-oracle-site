"use client";

import { useEffect, useMemo, useState } from "react";
import { IngredientStep } from "@/components/recipe-oracle/IngredientStep";
import { MethodStep } from "@/components/recipe-oracle/MethodStep";
import { ResultStep } from "@/components/recipe-oracle/ResultStep";
import { ingredientGroups, type ChickenPartId, type IngredientGroupId } from "@/data/recipe-oracle";
import {
  createRandomIngredientSlot,
  defaultRecipePreferences,
  generateMenu,
  getDishHistoryLimit,
  getIngredientKey,
  getIngredientHistoryLimit,
  getInitialIngredientSlots,
  getRandomIngredient,
  getRandomIngredientSlots,
  ingredientSlotLimits,
  rerollDishInMenu,
  selectDishInMenu,
  selectStapleVariantInMenu,
  toSelectedIngredients,
  type IngredientSlotMap,
  type MenuRecommendation,
  type RecipeDishCandidate,
  type RecentRecipeHistory,
  type RecipeDishRecommendation,
  type RecipePreferences
} from "@/lib/recipe-oracle";
import styles from "@/components/recipe-oracle/recipe-oracle.module.css";

type Step = "ingredients" | "method" | "result";

const lastRecommendationKey = "recipe-oracle:last-menu";
const recentHistoryKey = "recipe-oracle:recent-history";

type LastRecommendation = {
  dishNames: string[];
  ingredients: string[];
};

type ProcessItem = {
  label: string;
  value: string;
  active: boolean;
};

function toLastRecommendation(menu: MenuRecommendation): LastRecommendation {
  return {
    dishNames: menu.dishes.map(getDisplayDishName),
    ingredients: menu.selectedIngredients.map((ingredient) => ingredient.name)
  };
}

export function RecipeOracleApp() {
  const [step, setStep] = useState<Step>("ingredients");
  const [ingredientSlots, setIngredientSlots] = useState<IngredientSlotMap>(() => getInitialIngredientSlots());
  const [warning, setWarning] = useState("");
  const [menu, setMenu] = useState<MenuRecommendation | null>(null);
  const [chickenParts, setChickenParts] = useState<Partial<Record<string, ChickenPartId>>>({});
  const [preferences, setPreferences] = useState<RecipePreferences>(defaultRecipePreferences);
  const [recentHistory, setRecentHistory] = useState<RecentRecipeHistory>(() => createEmptyRecentHistory());
  const [lastRecommendation, setLastRecommendation] = useState<LastRecommendation | null>(null);

  useEffect(() => {
    const initClientState = window.setTimeout(() => {
      try {
        const savedHistory = window.localStorage.getItem(recentHistoryKey);
        const loadedHistory = parseRecentHistory(savedHistory);
        const nextSlots = getRandomIngredientSlots(loadedHistory.ingredientsByGroup);
        const nextHistory = recordIngredientSlotsInHistory(loadedHistory, nextSlots);

        setRecentHistory(nextHistory);
        persistRecentHistory(nextHistory);
        setIngredientSlots(nextSlots);

        const savedRecommendation = window.localStorage.getItem(lastRecommendationKey);

        if (savedRecommendation) {
          setLastRecommendation(JSON.parse(savedRecommendation) as LastRecommendation);
        }
      } catch {
        window.localStorage.removeItem(recentHistoryKey);
        window.localStorage.removeItem(lastRecommendationKey);
      }
    }, 0);

    return () => window.clearTimeout(initClientState);
  }, []);

  useEffect(() => {
    if (step !== "result" || !menu) {
      return;
    }

    const persistRecommendation = window.setTimeout(() => {
      const latest = toLastRecommendation(menu);
      setLastRecommendation(latest);

      try {
        window.localStorage.setItem(lastRecommendationKey, JSON.stringify(latest));
      } catch {
        // Storage is optional. The core recommendation flow should keep working.
      }
    }, 0);

    return () => window.clearTimeout(persistRecommendation);
  }, [menu, step]);

  const selectedIngredients = useMemo(
    () => toSelectedIngredients(ingredientSlots),
    [ingredientSlots]
  );
  const processItems = useMemo<ProcessItem[]>(() => {
    const selectedNames = selectedIngredients.map((ingredient) => ingredient.name).join("、");
    const menuNames = menu?.dishes.map((dish) => `${dish.ingredient.name}：${getDisplayDishName(dish)}`).join("；");
    const slotCount = ingredientGroups.reduce(
      (count, group) => count + ingredientSlots[group.id].length,
      0
    );

    return [
      {
        label: "菜品数量",
        value: `当前准备 ${slotCount} 个候选，已确定 ${selectedIngredients.length} 个`,
        active: step === "ingredients"
      },
      {
        label: "确定选择",
        value: selectedNames ? `已确定 ${selectedIngredients.length} 个：${selectedNames}` : "先确定今天要用的食材",
        active: selectedIngredients.length > 0
      },
      {
        label: "推荐做法",
        value: menuNames ? menuNames : "按口味和用时为已确定食材推荐",
        active: step === "method"
      },
      {
        label: "最终菜单",
        value: step === "result" && menu ? `最终菜单 ${menu.dishes.length} 道` : "点“就吃这些”后生成完整菜单",
        active: step === "result"
      }
    ];
  }, [ingredientSlots, menu, selectedIngredients, step]);

  function handleChangeIngredient(groupId: IngredientGroupId, slotId: string) {
    setWarning("");
    const slots = ingredientSlots[groupId];
    const currentSlot = slots.find((slot) => slot.id === slotId);
    const nextIngredient = getRandomIngredient(
      groupId,
      slots
        .filter((item) => item.id !== slotId)
        .map((item) => item.ingredient.name)
        .concat(currentSlot?.ingredient.name ?? []),
      recentHistory.ingredientsByGroup[groupId]
    );
    commitRecentHistory(recordIngredientInHistory(recentHistory, groupId, nextIngredient.name));
    setIngredientSlots((current) => ({
      ...current,
      [groupId]: current[groupId].map((slot) => {
        if (slot.id !== slotId) {
          return slot;
        }

        return {
          ...slot,
          ingredient: nextIngredient,
          locked: false
        };
      })
    }));
    setChickenParts((current) => {
      const next = { ...current };
      Object.keys(next).forEach((key) => {
        if (key.includes(`${groupId}:${slotId}:`)) {
          delete next[key];
        }
      });
      return next;
    });
  }

  function handleConfirmIngredient(groupId: IngredientGroupId, slotId: string) {
    setWarning("");
    setIngredientSlots((current) => ({
      ...current,
      [groupId]: current[groupId].map((slot) =>
        slot.id === slotId ? { ...slot, locked: true } : slot
      )
    }));
  }

  function handleAddSlot(groupId: IngredientGroupId) {
    setWarning("");
    const slots = ingredientSlots[groupId];

    if (slots.length >= ingredientSlotLimits[groupId].max) {
      return;
    }

    const nextSlot = createRandomIngredientSlot(
      groupId,
      slots,
      recentHistory.ingredientsByGroup[groupId]
    );
    commitRecentHistory(recordIngredientInHistory(recentHistory, groupId, nextSlot.ingredient.name));
    setIngredientSlots((current) => {
      if (current[groupId].length >= ingredientSlotLimits[groupId].max) {
        return current;
      }

      return {
        ...current,
        [groupId]: [...current[groupId], nextSlot]
      };
    });
  }

  function handleRemoveSlot(groupId: IngredientGroupId) {
    setWarning("");
    setIngredientSlots((current) => {
      const slots = current[groupId];

      if (slots.length <= ingredientSlotLimits[groupId].min) {
        return current;
      }

      const removeIndex = findSlotToRemove(slots);
      const removedSlot = slots[removeIndex];

      setChickenParts((currentParts) => {
        const nextParts = { ...currentParts };
        Object.keys(nextParts).forEach((key) => {
          if (key.includes(`${groupId}:${removedSlot.id}:`)) {
            delete nextParts[key];
          }
        });
        return nextParts;
      });

      return {
        ...current,
        [groupId]: slots.filter((_, index) => index !== removeIndex)
      };
    });
  }

  function handleReset() {
    setStep("ingredients");
    setWarning("");
    setMenu(null);
    setChickenParts({});
    const nextSlots = getRandomIngredientSlots(recentHistory.ingredientsByGroup);
    commitRecentHistory(recordIngredientSlotsInHistory(recentHistory, nextSlots));
    setIngredientSlots(nextSlots);
  }

  function goToMethod() {
    const validationMessage = getSelectionWarning(ingredientSlots, selectedIngredients);

    if (validationMessage) {
      setWarning(validationMessage);
      return;
    }

    const activeChickenParts = getActiveChickenParts(selectedIngredients, chickenParts);
    setChickenParts(activeChickenParts);
    setMenu((current) => {
      const nextMenu = generateMenu(
        selectedIngredients,
        current,
        activeChickenParts,
        preferences,
        recentHistory.dishesByIngredient,
        "initial"
      );
      commitRecentHistory(recordDisplayedDishesInHistory(recentHistory, nextMenu.dishes));
      return nextMenu;
    });
    setStep("method");
  }

  function rerollAll(targetStep: Step = "method") {
    const validationMessage = getSelectionWarning(ingredientSlots, selectedIngredients);

    if (validationMessage) {
      setStep("ingredients");
      setWarning(validationMessage);
      return;
    }

    const activeChickenParts = getActiveChickenParts(selectedIngredients, chickenParts);
    setChickenParts(activeChickenParts);
    setMenu((current) => {
      const nextMenu = generateMenu(
        selectedIngredients,
        current,
        activeChickenParts,
        preferences,
        recentHistory.dishesByIngredient,
        "advance"
      );
      commitRecentHistory(recordDisplayedDishesInHistory(recentHistory, nextMenu.dishes));
      return nextMenu;
    });
    setStep(targetStep);
  }

  function rerollCurrentMenuDishes(targetStep: Step = "result") {
    setMenu((current) => {
      if (!current) {
        return current;
      }

      const activeChickenParts = getActiveChickenParts(current.selectedIngredients, chickenParts);
      setChickenParts(activeChickenParts);
      const nextMenu = generateMenu(
        current.selectedIngredients,
        current,
        activeChickenParts,
        preferences,
        recentHistory.dishesByIngredient,
        "advance"
      );
      commitRecentHistory(recordDisplayedDishesInHistory(recentHistory, nextMenu.dishes));
      return nextMenu;
    });
    setStep(targetStep);
  }

  function rerollDish(ingredientKey: string) {
    setMenu((current) => {
      if (!current) {
        return current;
      }

      const nextMenu = rerollDishInMenu(
        current,
        ingredientKey,
        chickenParts,
        preferences,
        recentHistory.dishesByIngredient,
        "advance"
      );
      const changedDish = nextMenu.dishes.find(
        (dish) => getIngredientKey(dish.ingredient) === ingredientKey
      );

      if (changedDish) {
        commitRecentHistory(recordDisplayedDishesInHistory(recentHistory, [changedDish]));
      }

      return nextMenu;
    });
  }

  function handleChickenPartChange(ingredientKey: string, chickenPart: ChickenPartId) {
    const nextChickenParts = {
      ...chickenParts,
      [ingredientKey]: chickenPart
    };

    setChickenParts(nextChickenParts);
    setMenu((currentMenu) => {
      if (!currentMenu) {
        return currentMenu;
      }

      const nextMenu = rerollDishInMenu(
        currentMenu,
        ingredientKey,
        nextChickenParts,
        preferences,
        recentHistory.dishesByIngredient,
        "initial"
      );
      const changedDish = nextMenu.dishes.find(
        (dish) => getIngredientKey(dish.ingredient) === ingredientKey
      );

      if (changedDish) {
        commitRecentHistory(recordDisplayedDishesInHistory(recentHistory, [changedDish]));
      }

      return nextMenu;
    });
  }

  function handlePreferencesChange(nextPreferences: RecipePreferences) {
    setPreferences(nextPreferences);

    if (step === "method" || step === "result") {
      const activeChickenParts = getActiveChickenParts(selectedIngredients, chickenParts);
      setChickenParts(activeChickenParts);
      setMenu((current) => {
        const nextMenu = generateMenu(
          selectedIngredients,
          current,
          activeChickenParts,
          nextPreferences,
          recentHistory.dishesByIngredient,
          "initial"
        );
        commitRecentHistory(recordDisplayedDishesInHistory(recentHistory, nextMenu.dishes));
        return nextMenu;
      });
    }
  }

  function selectDish(ingredientKey: string, dishName: string) {
    setMenu((current) => {
      if (!current) {
        return current;
      }

      const nextMenu = selectDishInMenu(current, ingredientKey, dishName);
      const selectedDish = nextMenu.dishes.find(
        (dish) => getIngredientKey(dish.ingredient) === ingredientKey
      );

      if (selectedDish) {
        commitRecentHistory(recordSelectedDishInHistory(recentHistory, selectedDish));
      }

      return nextMenu;
    });
  }

  function selectStapleVariant(ingredientKey: string, variantId: string) {
    setMenu((current) => {
      if (!current) {
        return current;
      }

      return selectStapleVariantInMenu(current, ingredientKey, variantId);
    });
  }

  function confirmMenu() {
    if (!menu) {
      rerollAll("result");
      return;
    }

    setStep("result");
  }

  function commitRecentHistory(nextHistory: RecentRecipeHistory) {
    setRecentHistory(nextHistory);
    persistRecentHistory(nextHistory);
  }

  const stepContent =
    step === "ingredients" ? (
      <IngredientStep
        ingredientSlots={ingredientSlots}
        warning={warning}
        onAddSlot={handleAddSlot}
        onChangeIngredient={handleChangeIngredient}
        onConfirmIngredient={handleConfirmIngredient}
        onRemoveSlot={handleRemoveSlot}
        onNext={goToMethod}
        onReset={handleReset}
      />
    ) : step === "method" && menu ? (
      <MethodStep
        menu={menu}
        chickenParts={chickenParts}
        preferences={preferences}
        selectedIngredients={selectedIngredients}
        onBack={() => setStep("ingredients")}
        onChickenPartChange={handleChickenPartChange}
        onConfirm={confirmMenu}
        onPreferencesChange={handlePreferencesChange}
        onRerollAll={() => rerollAll("method")}
        onRerollDish={rerollDish}
        onSelectDish={selectDish}
        onStapleVariantChange={selectStapleVariant}
      />
    ) : menu ? (
      <ResultStep
        menu={menu}
        onBackToIngredients={() => setStep("ingredients")}
        onChangeMethod={() => rerollCurrentMenuDishes("result")}
        onRestart={handleReset}
      />
    ) : null;

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <aside className={styles.heroPanel}>
          <div className={styles.titleBlock}>
            <h1 className={styles.title}>今天吃什么？</h1>
            <p className={styles.subtitle}>选择困难终结器</p>
            <p className={styles.intro}>按你选好的食材，给你配一份今天能直接照着做的菜单。</p>
          </div>

          <section className={styles.selectedBox} aria-label="当前已选食材">
            <div className={styles.selectedHeader}>
              <p className={styles.eyebrow}>当前选择</p>
              <span className={styles.selectedCount}>{selectedIngredients.length}</span>
            </div>
            {selectedIngredients.length > 0 ? (
              <ul className={styles.selectedList}>
                {selectedIngredients.map((ingredient) => (
                  <li className={styles.selectedChip} key={getIngredientKey(ingredient)}>
                    {ingredient.groupName}：{ingredient.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.emptyText}>
                还没确定食材。可以先从
                {ingredientGroups.map((group) => group.name).join("、")}里确定今天要吃的组合。
              </p>
            )}
          </section>

          {lastRecommendation ? (
            <section className={styles.lastBox} aria-label="上次推荐">
              <p className={styles.eyebrow}>上次推荐</p>
              <p className={styles.lastDish}>{lastRecommendation.dishNames.join("、")}</p>
              <p className={styles.lastMeta}>{lastRecommendation.ingredients.join("、")}</p>
            </section>
          ) : null}

          <section className={styles.processBox} aria-label="模拟运行过程">
            <p className={styles.eyebrow}>模拟运行</p>
            <ol className={styles.processList}>
              {processItems.map((item, index) => (
                <li
                  className={`${styles.processItem} ${item.active ? styles.processItemActive : ""}`}
                  key={item.label}
                >
                  <span className={styles.processIndex}>{index + 1}</span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.value}</small>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </aside>

        <section className={styles.workPanel}>{stepContent}</section>
      </div>
    </main>
  );
}

function findSlotToRemove(slots: { locked: boolean }[]): number {
  const lastUnlockedIndex = slots.findLastIndex((slot) => !slot.locked);

  return lastUnlockedIndex >= 0 ? lastUnlockedIndex : slots.length - 1;
}

function getDisplayDishName(dish: RecipeDishRecommendation): string {
  return dish.selectedStapleVariant
    ? `${dish.dishName}：${dish.selectedStapleVariant.name}`
    : dish.dishName;
}

function getActiveChickenParts(
  selectedIngredients: ReturnType<typeof toSelectedIngredients>,
  chickenParts: Partial<Record<string, ChickenPartId>>
): Partial<Record<string, ChickenPartId>> {
  return Object.fromEntries(
    selectedIngredients
      .filter((ingredient) => ingredient.name === "鸡")
      .map((ingredient) => {
        const ingredientKey = getIngredientKey(ingredient);
        return [ingredientKey, chickenParts[ingredientKey] ?? "any"];
      })
  );
}

function getSelectionWarning(
  ingredientSlots: IngredientSlotMap,
  selectedIngredients: ReturnType<typeof toSelectedIngredients>
): string {
  const selectedCounts = selectedIngredients.reduce<Record<IngredientGroupId, number>>(
    (counts, ingredient) => ({
      ...counts,
      [ingredient.groupId]: counts[ingredient.groupId] + 1
    }),
    { meat: 0, vegetable: 0, staple: 0 }
  );
  const missingMeat = Math.max(0, ingredientSlots.meat.length - selectedCounts.meat);
  const missingVegetable = Math.max(0, ingredientSlots.vegetable.length - selectedCounts.vegetable);
  const missingStaple = Math.max(0, ingredientSlots.staple.length - selectedCounts.staple);
  const messages: string[] = [];

  if (missingMeat > 0) {
    messages.push(`还差 ${missingMeat} 个荤菜没有确定`);
  }

  if (missingVegetable > 0) {
    messages.push(`还差 ${missingVegetable} 个素菜没有确定`);
  }

  if (missingStaple > 0) {
    messages.push("请先确定主食");
  }

  return messages.join("，");
}

function createEmptyRecentHistory(): RecentRecipeHistory {
  return {
    dishesByIngredient: {},
    ingredientsByGroup: {}
  };
}

function parseRecentHistory(savedHistory: string | null): RecentRecipeHistory {
  if (!savedHistory) {
    return createEmptyRecentHistory();
  }

  const parsed = JSON.parse(savedHistory) as Partial<RecentRecipeHistory>;

  return {
    dishesByIngredient: sanitizeHistoryRecord(parsed.dishesByIngredient),
    ingredientsByGroup: sanitizeIngredientHistory(parsed.ingredientsByGroup)
  };
}

function persistRecentHistory(history: RecentRecipeHistory) {
  try {
    window.localStorage.setItem(recentHistoryKey, JSON.stringify(history));
  } catch {
    // Recent history only improves variety. Recommendations should still work without storage.
  }
}

function recordIngredientSlotsInHistory(
  history: RecentRecipeHistory,
  ingredientSlots: IngredientSlotMap
): RecentRecipeHistory {
  return ingredientGroups.reduce(
    (nextHistory, group) =>
      ingredientSlots[group.id].reduce(
        (groupHistory, slot) => recordIngredientInHistory(groupHistory, group.id, slot.ingredient.name),
        nextHistory
      ),
    history
  );
}

function recordIngredientInHistory(
  history: RecentRecipeHistory,
  groupId: IngredientGroupId,
  ingredientName: string
): RecentRecipeHistory {
  const poolSize = getIngredientPoolSize(groupId);
  const limit = getIngredientHistoryLimit(poolSize);

  return {
    ...history,
    ingredientsByGroup: {
      ...history.ingredientsByGroup,
      [groupId]: pushRecent(history.ingredientsByGroup[groupId] ?? [], ingredientName, limit)
    }
  };
}

function recordDisplayedDishesInHistory(
  history: RecentRecipeHistory,
  dishes: RecipeDishRecommendation[]
): RecentRecipeHistory {
  return dishes.reduce(
    (nextHistory, dish) => recordDishCandidatesInHistory(nextHistory, dish.ingredient.name, dish.optionDishes),
    history
  );
}

function recordSelectedDishInHistory(
  history: RecentRecipeHistory,
  dish: RecipeDishRecommendation
): RecentRecipeHistory {
  return recordDishCandidatesInHistory(history, dish.ingredient.name, [
    {
      id: dish.id,
      dishName: dish.dishName,
      method: dish.method,
      tasteTags: dish.tasteTags,
      timeTag: dish.timeTag,
      sceneTags: dish.sceneTags,
      steps: dish.steps,
      chickenPart: dish.chickenPart,
      tip: dish.tip,
      candidatePoolSize: dish.candidatePoolSize,
      selectedChickenPart: dish.selectedChickenPart,
      selectedStapleVariant: dish.selectedStapleVariant
    }
  ]);
}

function recordDishCandidatesInHistory(
  history: RecentRecipeHistory,
  ingredientName: string,
  dishes: RecipeDishCandidate[]
): RecentRecipeHistory {
  return dishes.reduce((nextHistory, dish) => {
    const limit = getDishHistoryLimit(dish.candidatePoolSize);

    return {
      ...nextHistory,
      dishesByIngredient: {
        ...nextHistory.dishesByIngredient,
        [ingredientName]: pushRecent(
          nextHistory.dishesByIngredient[ingredientName] ?? [],
          dish.dishName,
          limit
        )
      }
    };
  }, history);
}

function pushRecent(items: string[], value: string, limit: number): string[] {
  if (limit <= 0) {
    return [];
  }

  return [value, ...items.filter((item) => item !== value)].slice(0, limit);
}

function sanitizeHistoryRecord(record: unknown): Record<string, string[]> {
  if (!record || typeof record !== "object") {
    return {};
  }

  return Object.fromEntries(
    Object.entries(record)
      .filter(([, value]) => Array.isArray(value))
      .map(([key, value]) => [
        key,
        (value as unknown[]).filter((item): item is string => typeof item === "string")
      ])
  );
}

function sanitizeIngredientHistory(
  record: unknown
): Partial<Record<IngredientGroupId, string[]>> {
  const sanitized = sanitizeHistoryRecord(record);
  const knownGroupIds = new Set(ingredientGroups.map((group) => group.id));

  return Object.fromEntries(
    Object.entries(sanitized).filter(([groupId]) => knownGroupIds.has(groupId as IngredientGroupId))
  ) as Partial<Record<IngredientGroupId, string[]>>;
}

function getIngredientPoolSize(groupId: IngredientGroupId): number {
  return ingredientGroups.find((group) => group.id === groupId)?.ingredients.length ?? 0;
}
