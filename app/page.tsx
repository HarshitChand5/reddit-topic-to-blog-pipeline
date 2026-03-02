'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Loader2, Search, Trash2, TrendingUp, History, ExternalLink } from "lucide-react";

interface HistoryItem {
  id: string;
  keyword: string;
  questionCount: number;
  updatedAt: string;
}

export default function SearchPage() {
  const [keyword, setKeyword] = useState('');
  const [limit, setLimit] = useState(50);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [suggestions, setSuggestions] = useState<{ text: string; type: 'history' | 'community' }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedFromSuggestions, setSelectedFromSuggestions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await fetch('/api/topics/history');
        if (!response.ok) {
          const text = await response.text();
          console.error(`Failed to fetch history: ${response.status} ${response.statusText}`, text.slice(0, 100));
          return;
        }

        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await response.text();
          console.error('Expected JSON but received:', text.slice(0, 100));
          return;
        }

        const data = await response.json();
        setHistory(data.history || []);
      } catch (err) {
        console.error('Failed to fetch history:', err);
      } finally {
        setHistoryLoading(false);
      }
    };

    fetchHistory();
  }, []);

  // Suggestions debounced fetch
  useEffect(() => {
    if (selectedFromSuggestions) {
      setSelectedFromSuggestions(false);
      return;
    }

    if (keyword.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/reddit/suggest?q=${encodeURIComponent(keyword.trim())}`);
        if (response.ok) {
          const data = await response.json();
          setSuggestions(data.suggestions || []);
          setShowSuggestions(data.suggestions?.length > 0);
        }
      } catch (err) {
        console.error('Suggestion fetch failed:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [keyword, selectedFromSuggestions]);

  const formatKeyword = (text: string) => {
    return text
      // Insert space before capital letters
      .replace(/([A-Z])/g, ' $1')
      // Clean up multiple spaces and trim
      .replace(/\s+/g, ' ')
      .trim();
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!keyword.trim()) {
      setError('Please enter a keyword');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/reddit/search?keyword=${encodeURIComponent(keyword.trim())}&limit=${limit}`, {
        method: 'POST',
      });

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        throw new Error(`Server returned non-JSON response (${response.status} ${response.statusText}): ${text.slice(0, 50)}...`);
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Search failed: ${response.status} ${response.statusText}`);
      }

      router.push(`/topic/${data.topicId}`);
    } catch (err: any) {
      setError(err.message || 'An error occurred');
      setLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, topicId: string) => {
    e.stopPropagation();

    if (!confirm('Are you sure you want to remove this from your history?')) {
      return;
    }

    try {
      const response = await fetch(`/api/topics/${topicId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setHistory(prev => prev.filter(item => item.id !== topicId));
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete');
      }
    } catch (err) {
      console.error('Delete failed:', err);
      alert('An error occurred during deletion');
    }
  };

  return (
    <div className="min-h-screen bg-space font-sans antialiased selection:bg-primary/30">
      <div className="container max-w-5xl py-12 lg:py-20 space-y-12">
        {/* Header Section */}
        <div className="text-center space-y-6 max-w-3xl mx-auto">
          <Badge variant="outline" className="px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.2em] border-primary/30 text-primary bg-primary/5 glow-cyan">
            Advanced Intelligence Platform
          </Badge>
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white">
            Master Your <span className="text-gradient">Market Intel</span>
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed px-4">
            Harness the power of high-trust Reddit discussions.
            Transform community insights into strategic competitive advantage.
          </p>
        </div>

        {/* Search Section */}
        <div className="max-w-2xl mx-auto">
          <Card className="shadow-2xl border-primary/20 bg-card/80 backdrop-blur-xl border-glow">
            <CardHeader className="space-y-1">
              <CardTitle className="text-2xl font-black flex items-center gap-3 text-white">
                <Search className="w-6 h-6 text-primary animate-pulse" />
                Discovery Core
              </CardTitle>
              <CardDescription className="text-muted-foreground/80 font-medium">
                Initialize your focus topic to gather high-signal intelligence.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSearch} className="space-y-10">
                <div className="space-y-4">
                  <Label htmlFor="keyword" className="text-[0.7rem] font-black uppercase tracking-[0.15em] text-primary/80">
                    Topic Focus
                  </Label>
                  <div className="relative group">
                    <Input
                      id="keyword"
                      placeholder="e.g., Enterprise SaaS trends, AI market gaps..."
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      onFocus={() => {
                        if (suggestions.length > 0) setShowSuggestions(true);
                      }}
                      onBlur={() => {
                        // Delay closing to allow clicks on suggestions
                        setTimeout(() => setShowSuggestions(false), 200);
                      }}
                      disabled={loading}
                      className="h-14 text-base px-5 bg-black/40 border-primary/20 focus-visible:ring-primary/40 focus:border-primary/50 text-white placeholder:text-muted-foreground/40 transition-all font-medium"
                      autoComplete="off"
                    />

                    {/* Suggestions Dropdown */}
                    {showSuggestions && (
                      <div className="absolute top-[calc(100%+12px)] left-0 right-0 z-50 animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="grid grid-cols-1 gap-3 p-1">
                          {suggestions.map((suggestion, index) => (
                            <button
                              key={index}
                              type="button"
                              onMouseDown={(e) => {
                                // Prevent Input onBlur from firing before this registers
                                e.preventDefault();
                                setSelectedFromSuggestions(true);
                                setKeyword(formatKeyword(suggestion.text));
                                setShowSuggestions(false);
                              }}
                              className="w-full flex items-center justify-between px-5 py-4 bg-card/90 backdrop-blur-2xl border border-primary/20 hover:border-primary/40 rounded-2xl shadow-xl transition-all hover:bg-primary/10 group/item active:scale-[0.98] text-left"
                            >
                              <div className="flex items-center gap-4">
                                <div className={`p-2 rounded-xl ${suggestion.type === 'history' ? 'bg-primary/10 text-primary' : 'bg-cyan-500/10 text-cyan-400'
                                  }`}>
                                  {suggestion.type === 'history' ? (
                                    <History className="w-5 h-5" />
                                  ) : (
                                    <TrendingUp className="w-5 h-5" />
                                  )}
                                </div>
                                <div className="space-y-0.5">
                                  <span className="text-base font-bold text-white group-hover/item:text-primary transition-colors block">
                                    {formatKeyword(suggestion.text)}
                                  </span>
                                  <span className="text-[0.6rem] font-bold uppercase tracking-wider text-muted-foreground/60">
                                    {suggestion.type === 'history' ? 'Previous Research' : 'Community Signal'}
                                  </span>
                                </div>
                              </div>
                              <Badge variant="outline" className={`text-[0.65rem] px-3 py-1 border-none font-black uppercase tracking-widest ${suggestion.type === 'history' ? 'bg-primary/20 text-primary glow-cyan-sm' : 'bg-cyan-500/20 text-cyan-400'
                                }`}>
                                {suggestion.type === 'history' ? 'LOAD' : 'SIGNAL'}
                              </Badge>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="limit" className="text-[0.7rem] font-black uppercase tracking-[0.15em] text-primary/80">
                      Discovery Depth
                    </Label>
                    <Badge variant="outline" className="font-mono text-primary font-bold border-primary/30">
                      {limit} Insights
                    </Badge>
                  </div>
                  <Slider
                    id="limit"
                    min={10}
                    max={1000}
                    step={10}
                    value={[limit]}
                    onValueChange={(vals) => setLimit(vals[0])}
                    disabled={loading}
                    className="py-4 cursor-pointer"
                  />
                  <div className="text-[0.65rem] text-muted-foreground font-medium flex items-center gap-2.5 bg-primary/5 p-4 rounded-xl border border-primary/10">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    Our neural algorithms will identify the highest engagement community signals.
                  </div>
                </div>

                {error && (
                  <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm font-bold animate-in fade-in slide-in-from-top-2">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-16 text-lg font-black shadow-2xl transition-all hover:scale-[1.02] active:scale-[0.98] bg-primary hover:bg-primary/90 text-white border-b-4 border-black/20"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-3 h-6 w-6 animate-spin" />
                      Initializing Neural Scan...
                    </>
                  ) : (
                    "Launch Intelligence extraction"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Activity Section */}
        <div className="space-y-8 pt-12">
          <div className="flex flex-col sm:flex-row items-center justify-between border-b border-primary/10 pb-6 gap-6">
            <div className="flex items-center gap-4">
              <h2 className="text-3xl font-black flex items-center gap-3 tracking-tighter text-white">
                <History className="w-8 h-8 text-primary" />
                Strategic Archive
              </h2>
              {!historyLoading && history.length > 0 && (
                <Badge variant="secondary" className="px-4 py-1 rounded-full bg-primary/10 text-primary font-bold border-none hidden sm:inline-flex">
                  {history.length} Intel Sessions
                </Badge>
              )}
            </div>

            <Button
              variant="outline"
              onClick={() => setShowHistory(!showHistory)}
              className={`h-12 px-6 font-black transition-all border-primary/20 hover:bg-primary/10 hover:text-primary rounded-xl flex items-center gap-3 ${showHistory ? 'bg-primary/10 text-primary border-primary/40' : 'bg-transparent text-muted-foreground'}`}
            >
              <History className={`w-4 h-4 ${showHistory ? 'animate-spin' : ''}`} />
              {showHistory ? "Accessing Active Grid" : "Open Intelligence Archive"}
              {!showHistory && !historyLoading && history.length > 0 && (
                <span className="ml-1 bg-primary text-black text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold">
                  {history.length}
                </span>
              )}
            </Button>
          </div>

          {showHistory && (
            <div className="animate-in fade-in slide-in-from-top-4 duration-500">
              {historyLoading ? (
                <div className="flex flex-col items-center justify-center py-24 space-y-6 text-muted-foreground">
                  <Loader2 className="w-12 h-12 animate-spin text-primary" />
                  <p className="font-bold tracking-widest uppercase text-xs animate-pulse">Syncing with secure node...</p>
                </div>
              ) : history.length === 0 ? (
                <Card className="border-dashed border-2 border-primary/10 bg-transparent text-center py-24">
                  <CardContent className="space-y-6">
                    <div className="bg-primary/5 w-16 h-16 rounded-full flex items-center justify-center mx-auto border border-primary/10">
                      <Search className="w-8 h-8 text-primary/40" />
                    </div>
                    <div className="space-y-2">
                      <p className="text-xl font-bold text-white">Archive is currently empty</p>
                      <p className="text-sm text-muted-foreground/60 max-w-xs mx-auto">Initiate a discovery session to populate your intelligence repository.</p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="overflow-hidden shadow-2xl border-primary/10 bg-card/60 backdrop-blur-md">
                  {/* Desktop Table View */}
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader className="bg-primary/5">
                        <TableRow className="hover:bg-transparent border-b border-primary/10">
                          <TableHead className="w-[45%] h-16 font-bold text-primary uppercase tracking-[0.2em] text-[0.65rem] pl-8">Market Focus</TableHead>
                          <TableHead className="h-16 font-bold text-primary uppercase tracking-[0.2em] text-[0.65rem]">Signal Count</TableHead>
                          <TableHead className="h-16 font-bold text-primary uppercase tracking-[0.2em] text-[0.65rem]">Extraction Date</TableHead>
                          <TableHead className="h-16 font-bold text-primary uppercase tracking-[0.2em] text-[0.65rem] text-right pr-8">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {history.map((item) => (
                          <TableRow
                            key={item.id}
                            className="group cursor-pointer hover:bg-primary/5 transition-all border-b border-primary/5 last:border-0"
                            onClick={() => router.push(`/topic/${item.id}`)}
                          >
                            <TableCell className="py-7 pl-8">
                              <div className="flex items-center gap-4">
                                <div className="bg-primary/10 p-2.5 rounded-xl group-hover:bg-primary/20 transition-colors border border-primary/10">
                                  <TrendingUp className="w-5 h-5 text-primary" />
                                </div>
                                <span className="font-black text-white group-hover:text-primary transition-colors text-lg truncate max-w-[200px] lg:max-w-md tracking-tight">
                                  {item.keyword}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="py-7">
                              <Badge variant="outline" className="px-4 py-1.5 bg-black/40 border-primary/20 text-primary font-bold rounded-lg glow-cyan">
                                {item.questionCount.toLocaleString()} Signals
                              </Badge>
                            </TableCell>
                            <TableCell className="py-7 text-muted-foreground font-semibold text-sm">
                              {new Date(item.updatedAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </TableCell>
                            <TableCell className="py-7 text-right space-x-3 pr-8">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-10 w-10 p-0 opacity-0 group-hover:opacity-100 transition-all hover:bg-primary/10 hover:text-primary rounded-xl"
                                title="View Data"
                              >
                                <ExternalLink className="w-5 h-5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => handleDelete(e, item.id)}
                                className="h-10 w-10 p-0 opacity-0 group-hover:opacity-100 transition-all hover:bg-destructive/10 hover:text-destructive rounded-xl"
                                title="Purge Entry"
                              >
                                <Trash2 className="w-5 h-5" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="md:hidden divide-y divide-primary/10">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className="p-6 space-y-4 hover:bg-primary/5 transition-all active:scale-[0.98]"
                        onClick={() => router.push(`/topic/${item.id}`)}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="bg-primary/10 p-2 rounded-lg border border-primary/10">
                              <TrendingUp className="w-4 h-4 text-primary" />
                            </div>
                            <span className="font-black text-white text-lg leading-tight tracking-tight">
                              {item.keyword}
                            </span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => handleDelete(e, item.id)}
                            className="h-9 w-9 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded-lg border border-white/5"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <Badge variant="outline" className="px-3 py-1 bg-black/40 border-primary/20 text-primary text-xs font-bold rounded-md glow-cyan">
                            {item.questionCount.toLocaleString()} Signals
                          </Badge>
                          <span className="text-muted-foreground font-semibold text-xs">
                            {new Date(item.updatedAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>

        <footer className="pt-24 pb-12 text-center space-y-6 border-t border-primary/5">
          <div className="flex items-center justify-center gap-8 opacity-60">
            <div className="h-[2px] w-16 bg-gradient-to-r from-transparent to-primary" />
            <p className="text-xs font-black uppercase tracking-[0.4em] text-primary">
              Neural Intel Core
            </p>
            <div className="h-[2px] w-16 bg-gradient-to-l from-transparent to-primary" />
          </div>
          <p className="text-xs text-muted-foreground/40 max-w-md mx-auto leading-relaxed font-medium">
            Processing collective intelligence through enterprise-grade community signal analysis.
          </p>
        </footer>
      </div>
    </div>
  );
}
