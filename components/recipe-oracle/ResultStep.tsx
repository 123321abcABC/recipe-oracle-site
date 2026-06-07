"use client";

import { useState } from "react";
import { type MenuRecommendation } from "@/lib/recipe-oracle";
import { RecipeResultCard } from "./RecipeResultCard";
import styles from "./recipe-oracle.module.css";

type ResultStepProps = {
  menu: MenuRecommendation;
  onBackToIngredients: () => void;
  onChangeMethod: () => void;
  onRestart: () => void;
};

export function ResultStep({
  menu,
  onBackToIngredients,
  onChangeMethod,
  onRestart
}: ResultStepProps) {
  const [shareStatus, setShareStatus] = useState("");

  async function handleShare() {
    const text = createShareText(menu);
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({
          title: "今天就吃这些",
          text,
          url
        });
        setShareStatus("已打开分享面板");
        return;
      }

      await navigator.clipboard.writeText(`${text}\n${url}`);
      setShareStatus("推荐文案已复制");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setShareStatus("已取消分享");
        return;
      }

      setShareStatus("分享失败，可以手动复制菜单发给朋友");
    }
  }

  return (
    <>
      <div className={styles.stepHeader}>
        <div className={styles.steps} aria-label="当前流程">
          <span className={styles.stepPill}>1 食材</span>
          <span className={styles.stepPill}>2 做法</span>
          <span className={`${styles.stepPill} ${styles.stepPillActive}`}>3 菜谱</span>
        </div>
        <div>
          <h2 className={styles.sectionTitle}>今天就吃这些</h2>
          <p className={styles.sectionCopy}>生成一份今天的菜单，照着卡片做就行。</p>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.resultList}>
          {menu.dishes.map((dish) => (
            <RecipeResultCard dish={dish} key={dish.id} />
          ))}
        </div>

        <div className={styles.resultActions}>
          <button className={`${styles.button} ${styles.primaryButton}`} onClick={handleShare} type="button">
            分享给朋友
          </button>
          <button className={`${styles.button} ${styles.primaryButton}`} onClick={onRestart} type="button">
            重新推荐
          </button>
          <button className={styles.button} onClick={onChangeMethod} type="button">
            换一批做法
          </button>
          <button className={`${styles.button} ${styles.ghostButton}`} onClick={onBackToIngredients} type="button">
            返回选食材
          </button>
        </div>
        <p className={styles.shareStatus} role="status">
          {shareStatus}
        </p>
      </div>
    </>
  );
}

function createShareText(menu: MenuRecommendation): string {
  return [
    "今天就吃这些：",
    ...menu.dishes.map(
      (dish, index) => {
        const dishName = dish.selectedStapleVariant
          ? `${dish.dishName}：${dish.selectedStapleVariant.name}`
          : dish.dishName;

        return `${index + 1}. ${dishName}｜${dish.tasteTags.join("、")}｜${dish.timeTag}`;
      }
    )
  ].join("\n");
}
