import type { WordList as WordListData } from "../api/client";
import { useI18n } from "../i18n";
import { useTargetLanguage } from "../targetLanguage";
import { Example, keepEndings } from "./Example";
import { ListenButton } from "./ListenButton";
import { Phrases } from "./Phrases";
import { widestWord } from "./Title";

const GENDERS = { m: "masculine", f: "feminine", n: "neuter" } as const;

/** The page of a word topic: every word with its meaning, and inside a phrase. */
export function WordList({ list }: { list: WordListData }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  return (
    <article className="rule">
      <header>
        <h1>
          <span className="rule-name" lang={language} style={widestWord(list.name)}>
            {list.name}
          </span>{" "}
          <span className="rule-title">{list.title}</span>
        </h1>
        <p className="word-about">{list.about}</p>
      </header>
      <ul className="words">
        {list.words.map((item) => (
          <li key={item.word}>
            <div className="word-listen">
              <ListenButton text={item.word} />
            </div>
            <h2>
              {item.swatch && (
                <span className="swatch" style={{ backgroundColor: item.swatch }} aria-hidden />
              )}
              <span className="signal" lang={language}>
                {item.word}
              </span>{" "}
              <span className="meaning">{item.meaning}</span>
            </h2>
            {item.gender && <p className="word-gender">{t(GENDERS[item.gender])}</p>}
            {item.forms && (
              <p className="word-gender" lang={language}>
                {item.forms.join(", ")}
              </p>
            )}
            <Example example={item.example} />
            {item.note && <p className="word-note">{keepEndings(item.note)}</p>}
          </li>
        ))}
      </ul>
      <Phrases phrases={list.phrases} />
    </article>
  );
}
