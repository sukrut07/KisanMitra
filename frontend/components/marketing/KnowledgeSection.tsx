"use client";
import { ArrowUpRight } from "lucide-react";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";

export function KnowledgeSection({ locale }: { locale: Locale }) {
  const k = MARKETING_COPY[locale].knowledge;

  return (
    <section className="km-knowledge-section">
      <div className="km-knowledge-inner">
        <span className="km-eyebrow">{k.eyebrow}</span>
        <h2>{k.heading}</h2>

        <div className="km-knowledge-list">
          {k.articles.map((art) => (
            <a
              key={art.title}
              href={art.url}
              target="_blank"
              rel="noreferrer"
              className="km-knowledge-row"
            >
              <div>
                <small>
                  {art.org} · {art.date} · {art.crop}
                </small>
                <h3>{art.title}</h3>
                <p>{art.summary}</p>
              </div>
              <ArrowUpRight size={18} />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
