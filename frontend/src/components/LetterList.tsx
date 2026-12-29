import type { LetterPage } from "../api/client";
import { useTargetLanguage } from "../targetLanguage";
import { Example, keepEndings } from "./Example";
import { ListenButton } from "./ListenButton";
import { Phrases } from "./Phrases";

/** The page of the first steps: what a sign sounds like, with a word to hear it in. */
export function LetterList({ page }: { page: LetterPage }) {
  const language = useTargetLanguage();
  return (
    <article className="rule">
      <header>
        <h1>
          <span className="rule-name" lang={language}>
            {page.name}
          </span>{" "}
          <span className="rule-title">{page.title}</span>
        </h1>
        <p className="word-about">{page.about}</p>
      </header>
      {page.groups.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          {group.about && <p className="letters-about">{keepEndings(group.about)}</p>}
          <ul className="letter-list">
            {group.letters.map((item) => (
              <li key={item.sign}>
                <h3 className="letter-sign" lang={language} data-word={item.sign.length > 4}>
                  {item.sign}
                </h3>
                <p className="letter-sound">{item.sound}</p>
                <div className="letter-word">
                  <Example example={item.example} />
                  <ListenButton text={item.example.text.replace(/[[\]]/g, "")} />
                </div>
                {item.note && <p className="word-note">{keepEndings(item.note)}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Phrases phrases={page.phrases} />
    </article>
  );
}
