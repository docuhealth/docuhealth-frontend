import type { HelpArticle } from "@/features/patient/lib/help-articles";
import { cn } from "@/lib/utils";

/** Questions and their answers, in one column or (`columns`) two from large screens up. */
export function FaqList({ articles, columns }: { articles: HelpArticle[]; columns?: boolean }) {
  return (
    <dl className={cn("gap-x-12", columns && "lg:columns-2")}>
      {articles.map((article) => (
        <div key={article.question} className="flex break-inside-avoid flex-col gap-1 pb-6">
          <dt className="type-body-sm-medium text-fg-heading">{article.question}</dt>
          <dd className="type-caption text-fg-caption">{article.answer}</dd>
        </div>
      ))}
    </dl>
  );
}
