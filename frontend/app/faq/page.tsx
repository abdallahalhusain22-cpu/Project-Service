import faqItems from '@/data/faq.json';

export const dynamic = 'force-static';

type FaqCategory = 'Access & Auth' | 'Chat & Roles' | 'Support Tickets';

type FaqItem = {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
};

const items = faqItems as FaqItem[];

export default function FaqPage() {
  return (
    <main className="faq-page">
      <header className="faq-header">
        <h1>Frequently Asked Questions</h1>
        <p className="faq-subtitle">
          Quick answers about authentication, support chat rooms, and roles.
        </p>
      </header>

      <section className="faq-list" aria-label="FAQ items">
        {items.map((item) => (
          <details key={item.id} className="faq-item">
            <summary className="faq-question">
              <span className="faq-category">{item.category}</span>
              <span>{item.question}</span>
            </summary>
            <p className="faq-answer">{item.answer}</p>
          </details>
        ))}
      </section>
    </main>
  );
}