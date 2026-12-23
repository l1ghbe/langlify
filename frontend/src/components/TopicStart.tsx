import type { Part, Topic } from "../api/client";
import { useI18n } from "../i18n";
import { practicePath } from "../map";
import { Link } from "../router";
import { isDone } from "./Progress";
import { RulePage } from "./RulePage";

/** A topic always opens here. Whoever wants only the phrases is one press away from them. */
export function TopicStart({ topic, part }: { topic: Topic; part: Part }) {
  const { t, plural } = useI18n();
  return (
    <>
      <RulePage skillCode={part.code} />
      <div className="rule-start">
        <Link className="primary" href={practicePath(topic, part)}>
          {isDone(part)
            ? t("again")
            : part.answered > 0
              ? plural("goOn", part.total - part.answered)
              : t("startPractice")}
        </Link>
      </div>
    </>
  );
}
