
"use client";

import { useState, useEffect } from "react";
import { Sparkles, Search, AlertCircle, CheckCircle, Zap } from "lucide-react";
import { collegesData } from "@/data/collegesData";


export default function CollegeFinderPage() {
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [collegeNames, setCollegeNames] = useState([]);
  const [allSpecializations, setAllSpecializations] = useState([]);

  useEffect(() => {
    const names = collegesData.map(college => college.name);
    const specs = [...new Set(collegesData.flatMap(c => c.specializations))];
    setCollegeNames(names);
    setAllSpecializations(specs);
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();

    if (!query.trim()) {
      setError("Please enter a search query");
      return;
    }

    setLoading(true);
    setError("");
    setResponse("");

    try {
      const res = await fetch("/api/colleges", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to fetch colleges");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        setResponse((prev) => prev + chunk);
      }
    } catch (err) {
      setError(
        err.message ||
          "An error occurred. Make sure GEMINI_API_KEY is set correctly."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatResponse = (text) => {
    let cleanText = text.replace(/\*\*/g, "");
    
    const sections = cleanText.split(/\n(?=[A-Z]|\d\.|•)/);
    
    const formatText = (str) => {
      let formatted = str;
      
      collegeNames.forEach(college => {
        const regex = new RegExp(`\\b${college}\\b`, 'gi');
        formatted = formatted.replace(regex, `<strong class="text-indigo-700 font-bold">${college}</strong>`);
      });

      allSpecializations.forEach(spec => {
        const regex = new RegExp(`\\b${spec}\\b`, 'gi');
        formatted = formatted.replace(regex, `<strong class="text-purple-700">${spec}</strong>`);
      });


      formatted = formatted.replace(/(₹[\d,]+\/year)/g, '<strong class="text-green-700 font-semibold">$1</strong>');
      formatted = formatted.replace(/(B\.Tech|B\.Sc|B\.A|B\.Com|MBA)/g, '<strong class="text-purple-700">$1</strong>');
      
      return formatted;
    };
    
    return sections.map((section, idx) => {
      if (!section.trim()) return null;

      // Check for list items
      if (section.trim().startsWith("•") || section.trim().match(/^\d+\./)) {
        const items = section.split("\n").filter(line => line.trim());
        return (
          <div key={idx} className="mb-6 space-y-3">
            {items.map((item, i) => (
              <div key={i} className="flex gap-3 items-start bg-gradient-to-r from-indigo-50 to-transparent p-4 rounded-lg border-l-4 border-indigo-500">
                <CheckCircle className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                <span 
                  className="text-gray-700 leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: formatText(item.replace(/^[•\d.]\s*/, "")) }}
                />
              </div>
            ))}
          </div>
        );
      }

      // Check for college recommendations or main content
      if (section.toLowerCase().includes("college") || section.toLowerCase().includes("recommendation") || section.toLowerCase().includes("best")) {
        return (
          <div key={idx} className="mb-6 p-6 bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 rounded-xl border-2 border-indigo-200 shadow-md">
            <p 
              className="text-gray-800 leading-relaxed whitespace-pre-wrap"
              dangerouslySetInnerHTML={{ __html: formatText(section) }}
            />
          </div>
        );
      }

      // Regular paragraph
      return (
        <div key={idx} className="mb-6 p-5 bg-white rounded-lg border-l-4 border-indigo-400 shadow-sm">
          <p 
            className="text-gray-700 leading-relaxed whitespace-pre-wrap"
            dangerouslySetInnerHTML={{ __html: formatText(section) }}
          />
        </div>
      );
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-900 p-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600/20 border border-indigo-500/50 rounded-full mb-6">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span className="text-indigo-300 text-sm font-medium">Powered by Advanced AI</span>
          </div>
          <h1 className="text-6xl font-bold text-white mb-3">
            AI College Finder
          </h1>
          <p className="text-xl text-gray-300">
            Discover your perfect college match with RAG-powered intelligent recommendations
          </p>
        </div>

        {/* Search Section */}
        <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 rounded-2xl shadow-2xl p-8 mb-8 border border-indigo-500/50">
          <form onSubmit={handleSearch} className="flex gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='E.g., "B.Tech in Delhi" or "fees below 1500000"'
                className="w-full pl-12 pr-6 py-4 bg-white/95 backdrop-blur border-2 border-indigo-200 rounded-lg focus:outline-none focus:border-white focus:ring-2 focus:ring-indigo-300 transition text-gray-900 placeholder-gray-500 font-medium"
                disabled={loading}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-4 bg-white text-indigo-700 font-bold rounded-lg hover:bg-gray-50 transition disabled:bg-gray-300 cursor-pointer shadow-lg hover:shadow-xl transform hover:scale-105 transition-all flex items-center gap-2"
            >
              <Zap className="w-5 h-5" />
              {loading ? "Searching..." : "Search"}
            </button>
          </form>

          {/* Example Queries */}
          <div className="mt-8 pt-8 border-t border-indigo-400/50">
            <p className="text-indigo-100 mb-4 font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Try these searches:
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                "B.Tech Delhi",
                "CSE",
                "fees below 1500000",
                "MBA colleges",
              ].map((example) => (
                <button
                  key={example}
                  onClick={() => setQuery(example)}
                  className="px-4 py-3 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm font-medium border border-white/20 hover:border-white/40 transition backdrop-blur"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Error Section */}
        {error && (
          <div className="bg-red-900/30 border-2 border-red-500/50 rounded-xl p-6 mb-8 backdrop-blur">
            <div className="flex gap-4 items-start">
              <AlertCircle className="w-6 h-6 text-red-400 flex-shrink-0 mt-1" />
              <div>
                <p className="text-red-300 font-bold mb-2">Something went wrong</p>
                <p className="text-red-200">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Response Section */}
        {response && (
          <div className="bg-white/95 backdrop-blur rounded-2xl shadow-2xl overflow-hidden border-2 border-indigo-200 mb-8">
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-800 px-8 py-6">
              <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                <Sparkles className="w-6 h-6" />
                AI-Powered Recommendations
              </h2>
            </div>
            <div className="p-8 space-y-4 max-h-96 overflow-y-auto">
              {formatResponse(response)}
            </div>
         
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="bg-white/10 backdrop-blur rounded-2xl p-8 border-2 border-white/20 mb-8">
            <div className="flex items-center gap-4 justify-center">
              <div className="w-10 h-10 bg-gradient-to-r from-indigo-400 to-purple-600 rounded-full animate-spin"></div>
              <p className="text-lg text-white font-semibold">
                Finding the best colleges for you...
              </p>
            </div>
          </div>
        )}

        {/* Initial State Message */}
        {!response && !loading && !error && (
          <div className="bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border-2 border-indigo-400/50 rounded-2xl p-12 text-center backdrop-blur">
            <Sparkles className="w-12 h-12 text-indigo-300 mx-auto mb-4" />
            <p className="text-white text-lg font-medium">
              Enter your search query above to get personalized college recommendations powered by advanced AI.
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="text-center mt-12 text-gray-400 text-sm">
          <p>🎓 Trusted by thousands of students | Powered by College Finder AI</p>
        </div>
      </div>
    </div>
  );
}