import { useI18n } from "../i18n";

/** The shape of an exercise, shown while its texts are loading. */
export function Skeleton() {
  const { t } = useI18n();
  return (
    <section className="exercise skeleton" role="status">
      <span className="visually-hidden">{t("loading")}</span>
      <div className="phrase-side" aria-hidden="true">
        <div className="bone bone-text" />
        <div className="phrase">
          <div className="bone bone-phrase" />
          <div className="bone bone-phrase" />
        </div>
      </div>
      <div className="answer-side" aria-hidden="true">
        <div className="endings">
          <div className="bone bone-ending" />
          <div className="bone bone-ending" />
          <div className="bone bone-ending" />
        </div>
      </div>
    </section>
  );
}

/** The shape of the home screen. */
export function HomeSkeleton() {
  const { t } = useI18n();
  return (
    <section className="home skeleton" role="status">
      <span className="visually-hidden">{t("loading")}</span>
      <div className="bone bone-title" aria-hidden="true" />
      <div className="topics" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((item) => (
          <div key={item} className="bone bone-topic" />
        ))}
      </div>
    </section>
  );
}
