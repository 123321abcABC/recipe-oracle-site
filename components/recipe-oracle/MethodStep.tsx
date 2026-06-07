import {
  chickenPartOptions,
  stapleVariantGroups,
  tasteFilterOptions,
  timeFilterOptions,
  type ChickenPartId
} from "@/data/recipe-oracle";
import {
  getIngredientKey,
  type MenuRecommendation,
  type RecipePreferences,
  type SelectedIngredient
} from "@/lib/recipe-oracle";
import styles from "./recipe-oracle.module.css";

type MethodStepProps = {
  menu: MenuRecommendation;
  chickenParts: Partial<Record<string, ChickenPartId>>;
  preferences: RecipePreferences;
  selectedIngredients: SelectedIngredient[];
  onBack: () => void;
  onChickenPartChange: (ingredientKey: string, chickenPart: ChickenPartId) => void;
  onConfirm: () => void;
  onPreferencesChange: (preferences: RecipePreferences) => void;
  onRerollDish: (ingredientKey: string) => void;
  onSelectDish: (ingredientKey: string, dishName: string) => void;
  onStapleVariantChange: (ingredientKey: string, variantId: string) => void;
  onRerollAll: () => void;
};

export function MethodStep({
  menu,
  chickenParts,
  preferences,
  selectedIngredients,
  onBack,
  onChickenPartChange,
  onConfirm,
  onPreferencesChange,
  onRerollDish,
  onSelectDish,
  onStapleVariantChange,
  onRerollAll
}: MethodStepProps) {
  return (
    <>
      <div className={styles.stepHeader}>
        <div className={styles.steps} aria-label="当前流程">
          <span className={styles.stepPill}>1 食材</span>
          <span className={`${styles.stepPill} ${styles.stepPillActive}`}>2 做法</span>
          <span className={styles.stepPill}>3 菜谱</span>
        </div>
        <div>
          <h2 className={styles.sectionTitle}>按口味和用时推荐做法</h2>
          <p className={styles.sectionCopy}>按你选好的食材，给你配一份今天能直接照着做的菜单。</p>
        </div>
      </div>

      <div className={styles.content}>
        <section className={styles.summaryPanel} aria-label="已选食材">
          <div className={styles.selectedHeader}>
            <p className={styles.eyebrow}>已选食材</p>
            <span className={styles.selectedCount}>{selectedIngredients.length}</span>
          </div>
          <ul className={styles.selectedList}>
            {selectedIngredients.map((ingredient) => (
              <li className={styles.selectedChip} key={getIngredientKey(ingredient)}>
                {ingredient.groupName}：{ingredient.name}
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.filterPanel} aria-label="推荐筛选">
          <div className={styles.filterGroup}>
            <p className={styles.filterLabel}>口味</p>
            <div className={styles.filterButtonGroup}>
              {tasteFilterOptions.map((taste) => (
                <button
                  className={`${styles.filterButton} ${
                    preferences.taste === taste ? styles.filterButtonActive : ""
                  }`}
                  key={taste}
                  onClick={() => onPreferencesChange({ ...preferences, taste })}
                  type="button"
                >
                  {taste}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.filterGroup}>
            <p className={styles.filterLabel}>用时</p>
            <div className={styles.filterButtonGroup}>
              {timeFilterOptions.map((time) => (
                <button
                  className={`${styles.filterButton} ${
                    preferences.time === time ? styles.filterButtonActive : ""
                  }`}
                  key={time}
                  onClick={() => onPreferencesChange({ ...preferences, time })}
                  type="button"
                >
                  {time}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className={styles.methodList}>
            {menu.dishes.map((dish) => (
            (() => {
              const ingredientKey = getIngredientKey(dish.ingredient);
              const selectedChickenPart = chickenParts[ingredientKey] ?? "any";
              const selectedDishLabel = dish.selectedStapleVariant
                ? `${dish.dishName}：${dish.selectedStapleVariant.name}`
                : dish.dishName;

              return (
            <article
              className={styles.methodCard}
              data-ingredient-name={dish.ingredient.name}
              data-testid={`method-card-${ingredientKey}`}
              key={dish.id}
            >
              <div className={styles.methodCardTop}>
                <div>
                  <p className={styles.methodLabel}>{dish.ingredient.groupName} · {dish.ingredient.name}</p>
                  <h3 className={styles.dishName}>{dish.ingredient.name}</h3>
                </div>
                <span className={styles.status}>已选：{selectedDishLabel}</span>
              </div>

              {dish.ingredient.name === "鸡" ? (
                <section className={styles.partSelector} aria-label="鸡肉部位">
                  <p className={styles.partSelectorLabel}>鸡肉部位</p>
                  <div className={styles.partButtonGroup}>
                    {chickenPartOptions.map((option) => (
                      <button
                        className={`${styles.partButton} ${
                          selectedChickenPart === option.id ? styles.partButtonActive : ""
                        }`}
                        key={option.id}
                        onClick={() => onChickenPartChange(ingredientKey, option.id)}
                        type="button"
                      >
                        {option.name}
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              {dish.stapleVariantGroupId ? (
                <section className={styles.partSelector} aria-label={stapleVariantGroups[dish.stapleVariantGroupId].label}>
                  <p className={styles.partSelectorLabel}>
                    {stapleVariantGroups[dish.stapleVariantGroupId].label}
                  </p>
                  <div className={styles.variantButtonGroup}>
                    {stapleVariantGroups[dish.stapleVariantGroupId].options.map((option) => (
                      <button
                        className={`${styles.partButton} ${
                          dish.selectedStapleVariant?.id === option.id ? styles.partButtonActive : ""
                        }`}
                        key={option.id}
                        onClick={() => onStapleVariantChange(ingredientKey, option.id)}
                        type="button"
                      >
                        <span>{option.name}</span>
                        <small>{option.description}</small>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              <div className={styles.dishOptionGrid}>
                {dish.optionDishes.map((option) => {
                  const isSelected = option.dishName === dish.dishName;

                  return (
                    <button
                      className={`${styles.dishOptionCard} ${
                        isSelected ? styles.dishOptionCardActive : ""
                      }`}
                      key={option.id}
                      onClick={() => onSelectDish(ingredientKey, option.dishName)}
                      type="button"
                    >
                      <span className={styles.dishOptionStatus}>
                        {isSelected ? "已选" : "可选"}
                      </span>
                      <strong>{option.dishName}</strong>
                      <small>{option.method}</small>
                      <span className={styles.dishOptionTags}>
                        {[...option.tasteTags, option.timeTag].join("、")}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                className={styles.button}
                disabled={dish.candidatePoolSize <= 4}
                onClick={() => onRerollDish(getIngredientKey(dish.ingredient))}
                type="button"
              >
                {dish.candidatePoolSize <= 4 ? "已展示全部做法" : "换一批做法"}
              </button>
            </article>
              );
            })()
          ))}
        </div>

        <div className={styles.methodActions}>
          <button className={styles.button} onClick={onRerollAll} type="button">
            全部换一批
          </button>
          <button className={`${styles.button} ${styles.primaryButton}`} onClick={onConfirm} type="button">
            就吃这些
          </button>
          <button className={`${styles.button} ${styles.ghostButton}`} onClick={onBack} type="button">
            返回重新选食材
          </button>
        </div>
      </div>
    </>
  );
}
