"use client";

import { useEffect, useMemo, useState } from "react";

/* ===================== TYPES ===================== */

type Phonetic = {
  text?: string;
  audio?: string;
};

type Definition = {
  definition: string;
  example?: string;
};

type Meaning = {
  partOfSpeech: string;
  definitions: Definition[];
};

type DictionaryResult = {
  word: string;
  phonetics: Phonetic[];
  meanings: Meaning[];
  sourceUrls?: string[];
};

type SuggestionError = {
  title: string;
  message: string;
  resolution: string;
};

type CacheStore = Record<string, DictionaryResult[]>;

/* ===================== COMPONENT ===================== */

export default function Home() {
  /* ---------- STATE ---------- */
  const [mounted, setMounted] = useState(false);
  const [dark, setDark] = useState(true);
  const [online, setOnline] = useState(true);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [data, setData] = useState<DictionaryResult[] | null>(null);
  const [selected, setSelected] = useState<DictionaryResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [suggestion, setSuggestion] = useState<SuggestionError | null>(null);

  const [posFilter, setPosFilter] = useState("all");
  const [onlyExamples, setOnlyExamples] = useState(false);

  const [cachedWords, setCachedWords] = useState<string[]>([]);

  /* ---------- MOUNT ---------- */
  useEffect(() => {
    setMounted(true);
    setOnline(navigator.onLine);

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const cache = localStorage.getItem("dictionary-cache");
    if (cache) {
      setCachedWords(Object.keys(JSON.parse(cache)));
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  /* ---------- DEBOUNCE ---------- */
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 400);
    return () => clearTimeout(t);
  }, [query]);

  /* ---------- FETCH ---------- */
  useEffect(() => {
    if (!debouncedQuery) return;
    fetchWord(debouncedQuery);
  }, [debouncedQuery]);

  async function fetchWord(word: string) {
    setError("");
    setSuggestion(null);
    setData(null);

    const cacheRaw = localStorage.getItem("dictionary-cache");
    const cache: CacheStore = cacheRaw ? JSON.parse(cacheRaw) : {};

    /* OFFLINE */
    if (!online) {
      if (cache[word]) {
        setData(cache[word]);
      } else {
        setError("You are offline and this word is not cached.");
      }
      return;
    }

    /* ONLINE */
    setLoading(true);

    try {
      const res = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${word}`
      );
      const json = await res.json();

      if (!res.ok) {
        setSuggestion(json);
        throw new Error();
      }

      cache[word] = json;
      localStorage.setItem("dictionary-cache", JSON.stringify(cache));
      setCachedWords(Object.keys(cache));

      setData(json);
    } catch {
      setError("Word not found. Try another word.");
    } finally {
      setLoading(false);
    }
  }

  /* ---------- FILTER ---------- */
  const filteredMeanings = useMemo(() => {
    if (!data) return [];

    let meanings = data[0].meanings;

    if (posFilter !== "all") {
      meanings = meanings.filter(m => m.partOfSpeech === posFilter);
    }

    if (onlyExamples) {
      meanings = meanings
        .map(m => ({
          ...m,
          definitions: m.definitions.filter(d => d.example),
        }))
        .filter(m => m.definitions.length > 0);
    }

    return meanings;
  }, [data, posFilter, onlyExamples]);

  /* ---------- THEME ---------- */
  const bg = dark ? "bg-neutral-950" : "bg-neutral-100";
  const card = dark
    ? "bg-neutral-900 border-neutral-700"
    : "bg-white border-neutral-300";
  const text = dark ? "text-neutral-100" : "text-neutral-900";
  const sub = dark ? "text-neutral-400" : "text-neutral-600";
  const accent = dark ? "text-sky-400" : "text-blue-600";

  if (!mounted) return null;

  return (
    <main className={`min-h-screen ${bg} ${text}`}>
      <div className="max-w-2xl mx-auto p-6 space-y-4">

        {/* HEADER */}
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Dictionary App</h1>
          <div className="flex gap-2 items-center">
            {!online && (
              <span className="text-sm text-red-400">Offline</span>
            )}
            <button
              onClick={() => setDark(!dark)}
              className={`px-3 py-1 rounded border ${card}`}
            >
              {dark ? "☀ Light" : "🌙 Dark"}
            </button>
          </div>
        </div>

        {/* SEARCH */}
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search a word"
          className={`w-full p-2 rounded border ${card} ${text}`}
        />

        {/* OFFLINE CACHE */}
        {!online && cachedWords.length > 0 && (
          <div className={`p-3 rounded ${card}`}>
            <p className="font-semibold mb-2">Cached words</p>
            <div className="flex flex-wrap gap-2">
              {cachedWords.map(w => (
                <button
                  key={w}
                  className={`text-sm ${accent} underline`}
                  onClick={() => fetchWord(w)}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* FILTERS */}
        <div className="flex gap-4 text-sm">
          <select
            value={posFilter}
            onChange={e => setPosFilter(e.target.value)}
            className={`${card} border p-1 rounded`}
          >
            <option value="all">All</option>
            <option value="noun">Noun</option>
            <option value="verb">Verb</option>
            <option value="adjective">Adjective</option>
          </select>

          <label className="flex gap-2 items-center">
            <input
              type="checkbox"
              checked={onlyExamples}
              onChange={() => setOnlyExamples(!onlyExamples)}
            />
            Only examples
          </label>
        </div>

        {/* LOADING */}
        {loading && (
          <div className={`p-4 rounded ${card} animate-pulse`}>
            <div className="h-6 bg-neutral-700 rounded w-1/3 mb-2" />
            <div className="h-4 bg-neutral-700 rounded w-2/3" />
          </div>
        )}

        {/* ERROR */}
        {error && <p className="text-red-500">{error}</p>}

        {/* RESULT */}
        {data && (
          <div
            className={`p-4 rounded border cursor-pointer ${card}`}
            onClick={() => setSelected(data[0])}
          >
            <h2 className="text-2xl font-bold">{data[0].word}</h2>
            {data[0].phonetics[0]?.text && (
              <p className={sub}>{data[0].phonetics[0].text}</p>
            )}
            <p className={`text-sm ${accent}`}>Click for details →</p>
          </div>
        )}
      </div>

      {/* MODAL (unchanged, works offline) */}
      {selected && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center items-start z-50 overflow-y-auto">
          <div className={`relative my-10 max-w-xl w-full max-h-[85vh] overflow-y-auto rounded border p-6 ${card}`}>
            <button
              className="absolute top-3 right-4 text-xl"
              onClick={() => setSelected(null)}
            >
              ✕
            </button>

            <h2 className="text-3xl font-bold mb-2">{selected.word}</h2>

            {selected.phonetics.map(
              (p, i) =>
                p.text && (
                  <p key={i} className={sub}>
                    {p.text}
                  </p>
                )
            )}

            {selected.phonetics
              .filter(p => p.audio && p.audio.endsWith(".mp3"))
              .map((p, i) => {
                const audioUrl = p.audio!.startsWith("http:")
                  ? p.audio!.replace("http:", "https:")
                  : p.audio!;
                return (
                  <audio key={i} controls className="w-full mt-3">
                    <source src={audioUrl} />
                  </audio>
                );
              })}

            {filteredMeanings.map((m, i) => (
              <div key={i} className="mt-6">
                <h3 className={`uppercase text-sm ${sub}`}>
                  {m.partOfSpeech}
                </h3>

                {m.definitions.map((d, j) => (
                  <div key={j} className="ml-2 mt-2">
                    <p>• {d.definition}</p>
                    {d.example && (
                      <p className={`italic text-sm ${sub}`}>
                        Example: {d.example}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
