import { type RecipeDishRecommendation } from "@/lib/recipe-oracle";
import styles from "./recipe-oracle.module.css";

type RecipeResultCardProps = {
  dish: RecipeDishRecommendation;
};

export function RecipeResultCard({ dish }: RecipeResultCardProps) {
  const dishTitle = dish.selectedStapleVariant
    ? `${dish.dishName}：${dish.selectedStapleVariant.name}`
    : dish.dishName;

  return (
    <article
      className={styles.resultCard}
      data-ingredient-name={dish.ingredient.name}
      data-testid={`result-card-${dish.ingredient.groupId}:${dish.ingredient.name}`}
    >
      <header className={styles.recipeHeader}>
        <p className={styles.methodLabel}>{dish.ingredient.groupName} · {dish.ingredient.name}</p>
        <h3 className={styles.recipeTitle}>{dishTitle}</h3>
      </header>

      <div className={styles.detailGrid}>
        <section className={styles.detailBlock}>
          <h4 className={styles.detailTitle}>食材</h4>
          <p className={styles.summaryValue}>{dish.ingredient.name}</p>
        </section>

        <section className={styles.detailBlock}>
          <h4 className={styles.detailTitle}>做法</h4>
          <p className={styles.summaryValue}>{dish.method}</p>
        </section>

        {dish.selectedStapleVariant ? (
          <section className={styles.detailBlock}>
            <h4 className={styles.detailTitle}>{dish.selectedStapleVariant.label}</h4>
            <p className={styles.summaryValue}>{dish.selectedStapleVariant.name}</p>
          </section>
        ) : null}

        <section className={styles.detailBlock}>
          <h4 className={styles.detailTitle}>口味</h4>
          <p className={styles.summaryValue}>{dish.tasteTags.join("、")}</p>
        </section>

        <section className={styles.detailBlock}>
          <h4 className={styles.detailTitle}>用时</h4>
          <p className={styles.summaryValue}>{dish.timeTag}</p>
        </section>

        <section className={styles.detailBlock}>
          <h4 className={styles.detailTitle}>适合场景</h4>
          <p className={styles.summaryValue}>{dish.sceneTags.join("、")}</p>
        </section>

        <section className={styles.detailBlock}>
          <h4 className={styles.detailTitle}>小提示</h4>
          <p className={styles.summaryValue}>{dish.tip ?? "口味偏淡就少放酱油，想更下饭可以最后大火收汁。"}</p>
        </section>
      </div>

      <section>
        <h4 className={styles.detailTitle}>简单做法步骤</h4>
        <ol className={styles.stepList}>
          {dish.steps.map((step, index) => (
            <li className={styles.stepItem} key={step}>
              <span className={styles.stepNumber}>{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
