// The patient's FAQs: static content shipped with the app, no API. Keep the answers in step with
// what the screens actually do (where things are, what they're called).

export type HelpArticle = { question: string; answer: string };

export const helpArticles: HelpArticle[] = [
  {
    question: "What is a HIN?",
    answer:
      "Your Health Identification Number. It links your records across hospitals, so any facility you share it with can find the right file. You’ll find it on your Home screen, under your name.",
  },
  {
    question: "Do I have the same HIN at every hospital?",
    answer: "Yes. One HIN stays with you wherever you get care.",
  },
  {
    question: "Where can I find my test results?",
    answer:
      "Go to Health and choose Test results. New ones also show in Needs your attention on your Home screen.",
  },
  {
    question: "What does “A little high” mean on a result?",
    answer:
      "It means the value is slightly outside the usual range. It isn’t a diagnosis. Your doctor will explain what it means for you.",
  },
  {
    question: "Can I upload my own documents?",
    answer:
      "Not yet. For now, ask the hospital to add the document to your record against your HIN.",
  },
  {
    question: "A record I expected isn’t showing. Why?",
    answer:
      "New records can take a little while to appear. If it still isn’t there, ask the hospital to confirm they’ve recorded it against your HIN, or report it from Help & support.",
  },
  {
    question: "How do I add my dependent?",
    answer:
      "Go to Family & proxy and choose Add a child. You’ll manage their care and records from your account.",
  },
  {
    question: "How do I link another hospital?",
    answer:
      "Give the hospital your HIN when you check in. Once they record a visit against it, they appear under Health → Healthcare facilities.",
  },
  {
    question: "Can I limit what a proxy can do?",
    answer:
      "Yes. When you add a proxy you choose what they can do and for how long, from 30 days to no end. You can remove their access from Family & proxy whenever you like.",
  },
  {
    question: "What is a proxy?",
    answer:
      "Someone you trust to help with your care. You choose what they can do: view records, book appointments, message providers or pay bills.",
  },
  {
    question: "What does “Stop sharing records” do?",
    answer:
      "The person can no longer see what you shared, and their access code and link stop working straight away. Your records themselves don’t change.",
  },
];

/** The articles whose question or answer has every word of `query` in it (any case). */
export function searchArticles(articles: HelpArticle[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return articles;
  return articles.filter((article) => {
    const text = `${article.question} ${article.answer}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
