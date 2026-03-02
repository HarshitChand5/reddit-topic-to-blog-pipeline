'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ExternalLink,
  TrendingUp,
  Loader2,
  Calendar,
  Layers,
  Sparkles,
  ArrowUpDown,
  ArrowDown,
  ArrowUp
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface Question {
  id: string;
  redditId: string;
  title: string;
  subreddit: string;
  upvotes: number;
  url: string;
  flair: string | null;
  createdAt: string;
}

export default function TopicPage() {
  const params = useParams();
  const router = useRouter();
  const topicId = params.topicId as string;

  const [questions, setQuestions] = useState<Question[]>([]);
  const [sortedQuestions, setSortedQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'upvotes'>('upvotes');
  const [isSortOpen, setIsSortOpen] = useState(false);

  const toggleSort = (type: 'upvotes' | 'newest') => {
    if (type === 'upvotes') {
      setSortBy('upvotes');
    } else if (type === 'newest') {
      setSortBy(sortBy === 'newest' ? 'oldest' : 'newest');
    }
  };

  const getSortIcon = (type: 'upvotes' | 'newest') => {
    if (type === 'upvotes') {
      return sortBy === 'upvotes' ? <ArrowDown className="w-3 h-3 text-primary" /> : <ArrowUpDown className="w-3 h-3 text-muted-foreground/50" />;
    }
    if (sortBy === 'newest') return <ArrowDown className="w-3 h-3 text-primary" />;
    if (sortBy === 'oldest') return <ArrowUp className="w-3 h-3 text-primary" />;
    return <ArrowUpDown className="w-3 h-3 text-muted-foreground/50" />;
  };

  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const response = await fetch(`/api/topics/${topicId}/questions`);

        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await response.text();
          throw new Error(`Server returned non-JSON response (${response.status} ${response.statusText}): ${text.slice(0, 50)}...`);
        }

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || `Failed to fetch questions: ${response.status} ${response.statusText}`);
        }

        setQuestions(data.questions);
        setSortedQuestions(data.questions);
      } catch (err: any) {
        console.error('Fetch error:', err);
        setError(err.message || 'An error occurred');
      } finally {
        setLoading(false);
      }
    };

    if (topicId) {
      fetchQuestions();
    }
  }, [topicId]);

  useEffect(() => {
    const sorted = [...questions].sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return b.upvotes - a.upvotes;
    });
    setSortedQuestions(sorted);
  }, [sortBy, questions]);

  if (loading) {
    return (
      <div className="min-h-screen bg-space flex flex-col items-center justify-center space-y-6">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
        <p className="text-primary font-black tracking-widest uppercase text-xs animate-pulse">Establishing secure link...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-space flex items-center justify-center p-4">
        <Card className="max-w-md w-full border-destructive/20 bg-card/80 backdrop-blur-xl border-glow">
          <CardContent className="pt-12 text-center space-y-8">
            <div className="bg-destructive/10 w-20 h-20 rounded-full flex items-center justify-center mx-auto border border-destructive/20 shadow-2xl">
              <span className="text-destructive text-3xl font-black">!</span>
            </div>
            <div className="space-y-3">
              <h2 className="text-2xl font-black text-white tracking-tight">System Fault Detect</h2>
              <p className="text-muted-foreground font-medium leading-relaxed">{error}</p>
            </div>
            <Button onClick={() => router.push('/')} variant="outline" className="w-full h-12 font-black border-primary/20 text-primary hover:bg-primary/5">
              Return to Control
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-space font-sans antialiased pb-20 selection:bg-primary/30">
      <div className="container max-w-6xl py-12 space-y-12">
        <nav>
          <Button
            variant="ghost"
            onClick={() => router.push('/')}
            className="flex items-center gap-2 text-primary/60 hover:text-primary transition-all -ml-4 hover:bg-primary/10 rounded-xl px-4"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="font-bold text-sm tracking-tight">System Dashboard</span>
          </Button>
        </nav>

        <header className="flex flex-col md:flex-row md:items-end justify-between gap-10">
          <div className="space-y-4">
            <Badge variant="outline" className="px-3 py-1 text-[0.65rem] font-black uppercase tracking-[0.25em] bg-primary/5 text-primary border-primary/30 glow-cyan">
              Intelligence Stream v2.0
            </Badge>
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tighter text-white leading-[1.1]">
              Reddit <span className="text-gradient">Signals</span>
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground max-w-xl font-medium leading-relaxed">
              Neural aggregation of community pain points and high-signal market discussions.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <div className="relative group/sort w-full sm:w-auto">
              <div
                className="flex items-center gap-4 bg-black/40 border border-primary/20 px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md cursor-pointer hover:border-primary/40 transition-all min-w-[160px] justify-between"
                onClick={() => setIsSortOpen(!isSortOpen)}
              >
                <div className="flex flex-col">
                  <span className="text-[0.6rem] font-black uppercase tracking-widest text-primary/60">Sort Mode</span>
                  <span className="text-sm font-black text-primary flex items-center gap-2">
                    {sortBy === 'upvotes' && "🔥 Engagement"}
                    {sortBy === 'newest' && "✨ Evolution"}
                    {sortBy === 'oldest' && "📜 Legacy"}
                  </span>
                </div>
                <ArrowDown className={`w-4 h-4 text-primary/60 transition-transform duration-300 ${isSortOpen ? 'rotate-180' : ''}`} />
              </div>

              {isSortOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsSortOpen(false)}
                  />
                  <div className="absolute top-full right-0 mt-2 w-full min-w-[180px] bg-card/90 backdrop-blur-2xl border border-primary/20 rounded-xl shadow-3xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                    {[
                      { value: 'upvotes', label: 'Engagement', emoji: '🔥' },
                      { value: 'newest', label: 'Evolution', emoji: '✨' },
                      { value: 'oldest', label: 'Legacy', emoji: '📜' }
                    ].map((opt) => (
                      <div
                        key={opt.value}
                        className={`px-4 py-3 text-sm font-black transition-all flex items-center gap-3 cursor-pointer
                          ${sortBy === opt.value
                            ? 'bg-primary/20 text-primary border-l-4 border-primary'
                            : 'text-primary/70 hover:bg-primary/10 hover:text-primary border-l-4 border-transparent'
                          }`}
                        onClick={() => {
                          setSortBy(opt.value as any);
                          setIsSortOpen(false);
                        }}
                      >
                        <span className="text-base">{opt.emoji}</span>
                        {opt.label}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <Button
              onClick={() => router.push(`/admin/blog/${topicId}`)}
              className="font-black shadow-2xl shadow-primary/30 px-6 h-12 bg-primary hover:bg-primary/90 text-white rounded-xl transition-all hover:scale-[1.05] w-full sm:w-auto"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              Generate Insight
            </Button>
          </div>
        </header>

        {sortedQuestions.length === 0 ? (
          <Card className="border-dashed border-2 border-primary/10 bg-transparent text-center py-24 shadow-none">
            <CardContent className="space-y-6">
              <div className="bg-primary/5 w-16 h-16 rounded-full flex items-center justify-center mx-auto border border-primary/10 text-primary/40">
                <Layers className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <p className="text-2xl font-black text-white tracking-tight">No signals detected</p>
                <p className="text-sm text-muted-foreground/60 max-w-sm mx-auto font-medium">
                  We haven't identified any high-signal interactions for this cluster yet.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden border border-primary/10 shadow-3xl bg-card/80 backdrop-blur-xl border-glow">
            {/* Desktop Table View */}
            <div className="hidden lg:block">
              <Table>
                <TableHeader className="bg-primary/5">
                  <TableRow className="hover:bg-transparent border-b border-primary/10">
                    <TableHead className="w-[50%] h-16 font-black text-primary uppercase tracking-[0.2em] text-[0.65rem] pl-8">Inquiry Analytics</TableHead>
                    <TableHead className="h-16 font-black text-primary uppercase tracking-[0.2em] text-[0.65rem]">Node Origin</TableHead>
                    <TableHead
                      className="h-16 font-black text-primary uppercase tracking-[0.2em] text-[0.65rem] cursor-pointer hover:bg-primary/10 transition-all group/head"
                      onClick={() => toggleSort('upvotes')}
                    >
                      <div className="flex items-center gap-2.5">
                        Engagement
                        {getSortIcon('upvotes')}
                      </div>
                    </TableHead>
                    <TableHead
                      className="h-16 font-black text-primary uppercase tracking-[0.2em] text-[0.65rem] cursor-pointer hover:bg-primary/10 transition-all group/head"
                      onClick={() => toggleSort('newest')}
                    >
                      <div className="flex items-center gap-2.5">
                        Timeline
                        {getSortIcon('newest')}
                      </div>
                    </TableHead>
                    <TableHead className="h-16 font-black text-primary uppercase tracking-[0.2em] text-[0.65rem] text-right pr-8">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedQuestions.map((question) => (
                    <TableRow key={question.id} className="group hover:bg-primary/5 transition-all border-b border-primary/5 last:border-0 hover:border-primary/20">
                      <TableCell className="py-8 pl-8">
                        <div className="space-y-3">
                          <div className="font-black text-white leading-tight group-hover:text-primary transition-all pr-6 text-xl tracking-tight">
                            {question.title}
                          </div>
                          {question.flair && (
                            <Badge variant="outline" className="text-[0.6rem] font-bold py-0.5 px-3 text-muted-foreground/60 border-primary/10 bg-black/40">
                              {question.flair}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-8">
                        <Badge variant="outline" className="font-mono text-[0.7rem] font-black bg-primary/10 text-primary border-primary/30 px-3 py-1 rounded-lg glow-cyan">
                          r/{question.subreddit}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-8">
                        <div className="flex flex-col gap-1">
                          <span className="font-black text-2xl text-white flex items-center gap-3 tracking-tighter">
                            {question.upvotes.toLocaleString()}
                            <TrendingUp className="w-5 h-5 text-primary animate-pulse" />
                          </span>
                          <span className="text-[0.6rem] font-black text-primary/60 uppercase tracking-[0.2em]">Signal Magnitude</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-8">
                        <div className="flex items-center gap-2.5 text-muted-foreground font-bold text-xs tracking-tight">
                          <Calendar className="w-4 h-4 text-primary/40" />
                          {new Date(question.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </div>
                      </TableCell>
                      <TableCell className="py-8 text-right pr-8">
                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          className="h-11 font-black hover:bg-primary/10 hover:text-primary group/btn rounded-xl px-5 transition-all border border-transparent hover:border-primary/20"
                        >
                          <a href={question.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3">
                            Analyze
                            <ExternalLink className="w-4 h-4 opacity-40 group-hover/btn:opacity-100 transition-opacity" />
                          </a>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile/Tablet Card View */}
            <div className="lg:hidden divide-y divide-primary/10">
              {sortedQuestions.map((question) => (
                <div key={question.id} className="p-6 space-y-6 hover:bg-primary/5 transition-all">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <Badge variant="outline" className="font-mono text-[0.65rem] font-black bg-primary/10 text-primary border-primary/30 px-2 py-0.5 rounded-md glow-cyan shrink-0">
                        r/{question.subreddit}
                      </Badge>
                      <div className="flex items-center gap-2 text-muted-foreground font-bold text-[0.65rem] tracking-tight shrink-0">
                        <Calendar className="w-3.5 h-3.5 text-primary/40" />
                        {new Date(question.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric'
                        })}
                      </div>
                    </div>

                    <h3 className="font-black text-white leading-snug text-lg tracking-tight group-hover:text-primary transition-all">
                      {question.title}
                    </h3>

                    {question.flair && (
                      <Badge variant="outline" className="text-[0.6rem] font-bold py-0.5 px-3 text-muted-foreground/60 border-primary/10 bg-black/40">
                        {question.flair}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-end justify-between gap-4 pt-2">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[0.6rem] font-black text-primary/60 uppercase tracking-[0.2em]">Signal Magnitude</span>
                      <span className="font-black text-xl text-white flex items-center gap-2 tracking-tighter">
                        {question.upvotes.toLocaleString()}
                        <TrendingUp className="w-4 h-4 text-primary animate-pulse" />
                      </span>
                    </div>

                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-10 font-black border-primary/20 hover:bg-primary/10 hover:text-primary group/btn rounded-xl px-4 transition-all"
                    >
                      <a href={question.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                        Analyze
                        <ExternalLink className="w-3.5 h-3.5 opacity-40 group-hover/btn:opacity-100 transition-opacity" />
                      </a>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        <footer className="pt-24 flex flex-col items-center gap-6 border-t border-primary/5">
          <Badge variant="outline" className="px-6 py-2.5 rounded-full border-primary/20 text-primary bg-primary/5 font-black flex items-center gap-4 glow-cyan shadow-2xl">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
            </span>
            Neural Grid Active
          </Badge>
          <div className="space-y-2 text-center">
            <p className="text-[0.7rem] text-muted-foreground/40 font-black uppercase tracking-[0.4em]">
              Extraction Status: Complete
            </p>
            <p className="text-[0.6rem] text-primary/40 font-black uppercase tracking-[0.2em]">
              {sortedQuestions.length} Neural Nodes Processed • High Signal Fidelity
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
