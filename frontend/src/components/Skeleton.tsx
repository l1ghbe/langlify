import { useI18n } from "../i18n";
import { HOME, LEARN, PROFILE, SETTINGS, TODAY } from "../router";

const WITHOUT_TABS = [TODAY, PROFILE, SETTINGS, LEARN];

/**
 * Does the screen at this address have tabs? The exact answer comes with the content, and this guess
 * keeps their place until then: "/pl/cases", "/pl/cases/compare", "/pl/exam/b1". The shelf of keys is
 * the one short address without tabs.
 */
export function mayHaveTabs(path: string) {
  if (path === HOME) return true;
  if (WITHOUT_TABS.includes(path) || path.endsWith("/keys")) return false;
  const [, , screen, name, more] = path.split("/");
  return Boolean(screen) && !more && (!name || name === "compare" || screen === "exam");
}

export function TabsSkeleton() {
  return (
    <div className="tabs tabs-loading" aria-hidden="true">
      {[1, 2, 3, 4, 5, 6].map((item) => (
        <div key={item} className="bone" />
      ))}
    </div>
  );
}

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
