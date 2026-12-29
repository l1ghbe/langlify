import type { PagePhrase } from "../api/client";
import { useI18n } from "../i18n";
import { Example, keepEndings } from "./Example";
import { ListenButton } from "./ListenButton";

/** What people really say: the topic at work, to read and to hear after the page itself. */
export function Phrases({ phrases }: { phrases: PagePhrase[] }) {
  const { t } = useI18n();
  if (phrases.length === 0) return null;
  return (
    <section>
      <h2>{t("pagePhrases")}</h2>
      <ul className="words page-phrases">
        {phrases.map((phrase) => (
          <li key={phrase.text}>
            <div className="word-listen">
              <ListenButton text={phrase.text} />
            </div>
            <Example example={phrase} />
            {phrase.note && <p className="word-note">{keepEndings(phrase.note)}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
