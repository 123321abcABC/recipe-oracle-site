import { ingredientGroups, type IngredientGroupId } from "@/data/recipe-oracle";
import { ingredientSlotLimits, type IngredientSlotMap } from "@/lib/recipe-oracle";
import { IngredientCard } from "./IngredientCard";
import styles from "./recipe-oracle.module.css";

type IngredientStepProps = {
  ingredientSlots: IngredientSlotMap;
  warning: string;
  onAddSlot: (groupId: IngredientGroupId) => void;
  onChangeIngredient: (groupId: IngredientGroupId, slotId: string) => void;
  onConfirmIngredient: (groupId: IngredientGroupId, slotId: string) => void;
  onRemoveSlot: (groupId: IngredientGroupId) => void;
  onNext: () => void;
  onReset: () => void;
};

export function IngredientStep({
  ingredientSlots,
  warning,
  onAddSlot,
  onChangeIngredient,
  onConfirmIngredient,
  onRemoveSlot,
  onNext,
  onReset
}: IngredientStepProps) {
  return (
    <>
      <div className={styles.stepHeader}>
        <div className={styles.steps} aria-label="当前流程">
          <span className={`${styles.stepPill} ${styles.stepPillActive}`}>1 食材</span>
          <span className={styles.stepPill}>2 做法</span>
          <span className={styles.stepPill}>3 菜谱</span>
        </div>
        <div>
          <h2 className={styles.sectionTitle}>先确定今天的食材</h2>
          <p className={styles.sectionCopy}>先决定荤菜、素菜和主食数量，再确认今天要用的食材。</p>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.categoryList}>
          {ingredientGroups.map((group) => {
            const slots = ingredientSlots[group.id];
            const limits = ingredientSlotLimits[group.id];
            const canChangeCount = limits.min !== limits.max;

            return (
              <section className={styles.categorySection} key={group.id}>
                <div className={styles.categoryHeader}>
                  <div>
                    <h3 className={styles.categoryTitle}>{group.name}</h3>
                    <p className={styles.categoryHint}>
                      {canChangeCount
                        ? `可选 ${limits.min}-${limits.max} 个，已放入 ${slots.length} 个候选`
                        : "固定保留 1 个主食候选"}
                    </p>
                  </div>

                  {canChangeCount ? (
                    <div className={styles.quantityControl} aria-label={`${group.name}数量`}>
                      <button
                        className={styles.stepperButton}
                        disabled={slots.length <= limits.min}
                        onClick={() => onRemoveSlot(group.id)}
                        type="button"
                      >
                        -
                      </button>
                      <span className={styles.quantityValue}>{slots.length}</span>
                      <button
                        className={styles.stepperButton}
                        disabled={slots.length >= limits.max}
                        onClick={() => onAddSlot(group.id)}
                        type="button"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <span className={styles.fixedCount}>固定 1 个</span>
                  )}
                </div>

                {slots.length > 0 ? (
                  <div className={styles.categoryCards}>
                    {slots.map((slot, index) => (
                      <IngredientCard
                        groupId={group.id}
                        ingredient={slot.ingredient}
                        key={slot.id}
                        locked={slot.locked}
                        slotId={slot.id}
                        slotLabel={`${group.name} ${index + 1}`}
                        onChange={onChangeIngredient}
                        onConfirm={onConfirmIngredient}
                      />
                    ))}
                  </div>
                ) : (
                  <p className={styles.emptyCategory}>这一类先不选，想加回来可以点 “+”。</p>
                )}
              </section>
            );
          })}
        </div>

        <div className={styles.footerActions}>
          <p className={styles.warning} role="status">
            {warning}
          </p>
          <div className={styles.buttonRow}>
            <button className={`${styles.button} ${styles.ghostButton}`} onClick={onReset} type="button">
              重置选择
            </button>
            <button
              className={`${styles.button} ${styles.primaryButton}`}
              onClick={onNext}
              type="button"
            >
              下一步
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
