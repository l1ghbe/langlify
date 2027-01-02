import type { Part, Topic } from "../api/client";
import { useI18n } from "../i18n";
import { morePath, practicePath } from "../map";
import { useIsPhone } from "../phone";
import { HOME, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { PhoneBack } from "./PhoneTop";
import { isDone } from "./Progress";
import { RulePage } from "./RulePage";

interface Props {
  topic: Topic;
  part: Part;
  /** The screen that the topic was opened from. */
  back?: { href: string; title: string } | undefined;
}

/** A topic always opens here. Whoever wants only the phrases is one press away from them. */
export function TopicStart({ topic, part, back }: Props) {
  const { t, plural } = useI18n();
  const isPhone = useIsPhone();
  const language = useTargetLanguage();
  return (
    <>
      {isPhone ? (
        <div className="top top-head">
          <PhoneBack href={back?.href ?? HOME} title={back?.title ?? t("myWay")} />
          <span lang={language}>{topic.name}</span>
        </div>
      ) : back && (
        <div className="practice-head">
          <BackLink href={back.href} title={back.title} />
        </div>
      )}
      <RulePage skillCode={part.code} />
      <div className="rule-start">
        <Link className="primary" href={practicePath(topic, part)}>
          {isDone(part)
            ? t("again")
            : part.answered > 0
              ? plural("goOn", part.total - part.answered)
              : t("startPractice")}
        </Link>
        {part.more > 0 && (
          <Link className="secondary" href={morePath(topic, part)}>
            {t("more")}
          </Link>
        )}
      </div>
    </>
  );
}
