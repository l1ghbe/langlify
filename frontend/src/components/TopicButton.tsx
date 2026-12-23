import { Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";

interface Props {
  href: string;
  /** "Start:", "Next:" */
  action: string;
  /** What the topic is about, in plain words. */
  title: string;
  /** The name in the learned language. A beginner does not know it yet. */
  name: string;
}

export function TopicButton({ href, action, title, name }: Props) {
  const language = useTargetLanguage();
  return (
    <Link className="primary topic-button" href={href}>
      <span>
        {action} {title}
      </span>{" "}
      <span lang={language}>{name}</span>
    </Link>
  );
}
