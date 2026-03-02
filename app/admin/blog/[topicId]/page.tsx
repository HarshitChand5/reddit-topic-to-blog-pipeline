'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Sparkles, Search } from 'lucide-react';
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface BlogSection {
  heading: string;
  keyQuestions: string[];
  body: string;
}

interface BlogDraft {
  title: string;
  intro: string;
  sections: BlogSection[];
  conclusion: string;
}

export default function AdminBlogPage() {
  const params = useParams();
  const topicId = params.topicId as string;

  const [draft, setDraft] = useState<BlogDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchDraft = async () => {
      try {
        const response = await fetch(`/api/blog/${topicId}/draft`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to fetch blog draft');
        }

        setDraft(data.draft);
      } catch (err: any) {
        setError(err.message || 'An error occurred');
      } finally {
        setLoading(false);
      }
    };

    if (topicId) {
      fetchDraft();
    }
  }, [topicId]);

  const handleCopyDraft = () => {
    if (!draft) return;

    const draftText = formatDraftAsText(draft);
    navigator.clipboard.writeText(draftText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const formatDraftAsText = (draft: BlogDraft): string => {
    let text = `${draft.title}\n\n`;
    text += `${draft.intro}\n\n`;

    for (const section of draft.sections) {
      text += `${section.heading}\n`;
      text += `${section.body}\n\n`;
      text += `Key Questions:\n`;
      for (const question of section.keyQuestions) {
        text += `- ${question}\n`;
      }
      text += `\n`;
    }

    text += `${draft.conclusion}\n`;

    return text;
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading">Generating blog draft...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <div className="error">{error}</div>
        <Link href={`/topic/${topicId}`} className="btn btn-secondary" style={{ display: 'inline-block', marginTop: '1rem' }}>
          Back to Questions
        </Link>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="container">
        <div className="error">No draft available</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-space font-sans antialiased selection:bg-primary/30 pb-20">
      <div className="container max-w-5xl py-12 lg:py-20 space-y-12">
        <nav>
          <Link
            href={`/topic/${topicId}`}
            className="flex items-center gap-2 text-primary/60 hover:text-primary transition-all -ml-4 hover:bg-primary/10 rounded-xl px-4 py-2 w-fit"
          >
            <span style={{ fontSize: '1.2rem', lineHeight: 1 }}>&larr;</span>
            <span className="font-bold text-sm tracking-tight">Return to Research</span>
          </Link>
        </nav>

        <header className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div className="space-y-4">
              <Badge variant="outline" className="px-3 py-1 text-[0.65rem] font-black uppercase tracking-[0.25em] bg-primary/5 text-primary border-primary/30 glow-cyan">
                AI Intelligence Draft
              </Badge>
              <h1 className="text-4xl lg:text-7xl font-black tracking-tighter text-white m-0">
                Blog <span className="text-gradient">Draft</span>
              </h1>
            </div>

            <Button
              onClick={handleCopyDraft}
              className={`h-14 px-8 text-lg font-black shadow-2xl transition-all hover:scale-[1.05] active:scale-[0.95] ${copied ? 'bg-green-500 hover:bg-green-600' : 'bg-primary hover:bg-primary/90'} text-white rounded-xl border-b-4 border-black/20 min-w-[180px]`}
            >
              {copied ? (
                <>
                  <span className="mr-2">✓</span>
                  Copied!
                </>
              ) : (
                "Copy to Clipboard"
              )}
            </Button>
          </div>
        </header>

        <Card className="overflow-hidden border border-primary/10 shadow-3xl bg-card/40 backdrop-blur-xl border-glow">
          <article className="max-w-4xl mx-auto px-6 py-12 lg:px-16 lg:py-20 space-y-16">
            <header className="text-center space-y-8 pb-16 border-b border-primary/10">
              <h1 className="text-4xl lg:text-6xl font-black tracking-tight text-white leading-[1.1]">
                {draft.title}
              </h1>
              <div className="inline-flex items-center px-4 py-2 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-black uppercase tracking-widest">
                <Sparkles className="w-4 h-4 mr-2" />
                Drafted via Neural Engine
              </div>
            </header>

            <div className="prose prose-invert prose-lg max-w-none">
              <p className="text-xl lg:text-2xl leading-relaxed text-slate-300 font-medium italic border-l-4 border-primary/30 pl-8 py-2">
                {draft.intro}
              </p>

              <div className="space-y-20 mt-20">
                {draft.sections.map((section, index) => (
                  <section key={index} className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700" style={{ animationDelay: `${index * 100}ms` }}>
                    <div className="space-y-4">
                      <h2 className="text-3xl lg:text-4xl font-black text-white tracking-tight flex items-center gap-4">
                        <span className="text-primary text-4xl">#</span>
                        {section.heading}
                      </h2>
                      <div className="h-1 w-20 bg-gradient-to-r from-primary to-transparent rounded-full" />
                    </div>

                    <p className="text-lg leading-loose text-slate-300 font-normal">
                      {section.body}
                    </p>

                    {section.keyQuestions.length > 0 && (
                      <div className="glass p-8 rounded-2xl border border-primary/20 space-y-6 mt-10">
                        <div className="flex items-center gap-3">
                          <Search className="w-5 h-5 text-primary" />
                          <h3 className="text-xs font-black uppercase tracking-[0.2em] text-primary/80">
                            Addressing Key Inquiries
                          </h3>
                        </div>
                        <ul className="grid grid-cols-1 gap-4 m-0 p-0 list-none">
                          {section.keyQuestions.map((question, qIndex) => (
                            <li key={qIndex} className="flex gap-4 p-4 rounded-xl bg-primary/5 border border-primary/5 hover:border-primary/20 transition-all hover:bg-primary/10 group cursor-default">
                              <span className="text-primary font-black mt-0.5 group-hover:scale-125 transition-transform">•</span>
                              <span className="text-slate-200 font-semibold text-base leading-snug">
                                {question}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                ))}
              </div>
            </div>

            <footer className="mt-24 pt-16 border-t border-primary/10 space-y-8">
              <h3 className="text-2xl lg:text-3xl font-black text-white tracking-tight flex items-center gap-3">
                <Sparkles className="w-6 h-6 text-primary" />
                Conclusion
              </h3>
              <p className="text-lg lg:text-xl leading-relaxed text-slate-400 font-medium italic bg-white/5 p-8 rounded-2xl border border-white/5">
                {draft.conclusion}
              </p>
            </footer>
          </article>
        </Card>

        <div className="text-center pt-8">
          <Badge variant="outline" className="px-6 py-2.5 rounded-full border-primary/20 text-primary/60 bg-transparent font-bold flex items-center gap-4 mx-auto w-fit opacity-50">
            System Status: Final Draft Generation Complete
          </Badge>
        </div>
      </div>
    </div>
  );
}
