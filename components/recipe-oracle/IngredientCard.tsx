import { type Ingredient, type IngredientGroupId } from "@/data/recipe-oracle";
import styles from "./recipe-oracle.module.css";

type IngredientCardProps = {
  groupId: IngredientGroupId;
  ingredient: Ingredient;
  locked: boolean;
  slotId: string;
  slotLabel: string;
  onChange: (groupId: IngredientGroupId, slotId: string) => void;
  onConfirm: (groupId: IngredientGroupId, slotId: string) => void;
};

export function IngredientCard({
  groupId,
  ingredient,
  locked,
  slotId,
  slotLabel,
  onChange,
  onConfirm
}: IngredientCardProps) {
  return (
    <article className={`${styles.card} ${locked ? styles.cardLocked : ""}`}>
      <div className={styles.cardTop}>
        <div>
          <p className={styles.groupName}>{slotLabel}</p>
          <h3 className={styles.ingredientName}>{ingredient.name}</h3>
        </div>
        {locked ? <span className={styles.status}>已确定</span> : null}
      </div>

      <p className={styles.description}>{ingredient.description}</p>

      <div className={styles.tagRow} aria-label={`${ingredient.name}标签`}>
        {ingredient.tags.map((tag) => (
          <span className={styles.tag} key={tag}>
            {tag}
          </span>
        ))}
      </div>

      <div className={styles.buttonRow}>
        <button
          className={styles.button}
          disabled={locked}
          onClick={() => onChange(groupId, slotId)}
          type="button"
        >
          换一个
        </button>
        <button
          className={`${styles.button} ${locked ? styles.lockedButton : styles.primaryButton}`}
          onClick={() => (locked ? onChange(groupId, slotId) : onConfirm(groupId, slotId))}
          type="button"
        >
          {locked ? "重新选择" : "确定"}
        </button>
      </div>
    </article>
  );
}
