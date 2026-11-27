/* Pure card rules for the flashcard PWA. No DOM, no storage. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.FlashLogic = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var LIMITS = {
    front: 200,
    meaning: 400,
    example: 800,
    partOfSpeech: 40,
    note: 800,
    synonym: 60,
  };
  var MAX_SYNONYMS = 12;
  var MAX_IMPORT = 5000;

  var SAMPLES = [
    {
      id: "sample-reluctant",
      cardType: "word",
      front: "reluctant",
      meaning: "不情願的；勉強的",
      example: "She was reluctant to admit the sentence was confusing.",
      partOfSpeech: "形容詞",
      note: "比 unwilling 稍正式，口語也很常見。",
      synonyms: ["unwilling", "hesitant"],
    },
    {
      id: "sample-glimpse",
      cardType: "word",
      front: "glimpse",
      meaning: "瞥見；一眼看見",
      example: "From the window I caught a glimpse of the river.",
      partOfSpeech: "名詞",
      note: "catch a glimpse of 是固定搭配。",
    },
    {
      id: "sample-thorough",
      cardType: "word",
      front: "thorough",
      meaning: "徹底的；仔細的",
      example: "Give the paragraph a thorough reading before you translate it.",
      partOfSpeech: "形容詞",
      note: "",
    },
    {
      id: "sample-nonetheless",
      cardType: "word",
      front: "nonetheless",
      meaning: "儘管如此；仍然",
      example: "The example was short; nonetheless, it made the pattern clear.",
      partOfSpeech: "副詞",
      note: "",
    },
    {
      id: "sample-scarce",
      cardType: "word",
      front: "scarce",
      meaning: "稀少的；不足的",
      example: "Quiet corners are scarce in a crowded café.",
      partOfSpeech: "形容詞",
      note: "",
    },
    {
      id: "sample-convey",
      cardType: "word",
      front: "convey",
      meaning: "傳達；表達",
      example: "One honest example can convey more than a long definition.",
      partOfSpeech: "動詞",
      note: "",
    },
    {
      id: "sample-the-more",
      cardType: "pattern",
      front: "the more …, the more …",
      meaning: "越……，就越……",
      example: "The more slowly you read, the more you notice.",
      partOfSpeech: "句型",
      note: "兩邊都用比較級。",
    },
    {
      id: "sample-not-only",
      cardType: "pattern",
      front: "not only … but also …",
      meaning: "不但……，而且……",
      example: "This phrase is not only common but also easy to reuse.",
      partOfSpeech: "句型",
      note: "",
    },
    {
      id: "sample-would-rather",
      cardType: "pattern",
      front: "would rather … than …",
      meaning: "寧願……，也不願……",
      example: "I would rather ask twice than guess the meaning.",
      partOfSpeech: "句型",
      note: "",
    },
    {
      id: "sample-about-to",
      cardType: "pattern",
      front: "be about to …",
      meaning: "正要；即將……",
      example: "I was about to skip the sentence when the pattern clicked.",
      partOfSpeech: "句型",
      note: "",
    },
    {
      id: "sample-so-that",
      cardType: "pattern",
      front: "so … that …",
      meaning: "如此……以致於……",
      example: "The note was so brief that I added my own example.",
      partOfSpeech: "句型",
      note: "",
    },
    {
      id: "sample-it-takes",
      cardType: "pattern",
      front: "it takes … to …",
      meaning: "做某事需要……",
      example: "It takes a few calm reviews to make a word stick.",
      partOfSpeech: "句型",
      note: "",
    },
  ];

  function uid() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return (
      "c-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 10)
    );
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function parseSynonyms(value) {
    var source = value;
    if (typeof source === "string") {
      var trimmed = source.trim();
      if (trimmed.charAt(0) === "[") {
        try { source = JSON.parse(trimmed); } catch (err) { source = trimmed; }
      }
    }
    var parts = [];
    if (Array.isArray(source)) {
      source.forEach(function (item) {
        String(item == null ? "" : item).split(/[,，;；、]/).forEach(function (bit) { parts.push(bit); });
      });
    } else if (source != null && String(source).trim()) {
      String(source).split(/[,，;；、]/).forEach(function (bit) { parts.push(bit); });
    }
    var seen = {};
    var out = [];
    parts.forEach(function (bit) {
      var text = String(bit).trim().replace(/\s+/g, " ");
      if (!text) return;
      var key = text.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      out.push(text);
    });
    return out;
  }

  function synonymsForStorage(value) {
    return parseSynonyms(value).filter(function (item) {
      return item.length <= LIMITS.synonym;
    }).slice(0, MAX_SYNONYMS);
  }

  function validateInput(input) {
    input = input || {};
    var errors = {};
    var cardType = input.cardType === "pattern" ? "pattern" : input.cardType === "word" ? "word" : "";
    if (!cardType) errors.cardType = "請選擇單字或句型";
    var front = String(input.front == null ? "" : input.front).trim();
    var meaning = String(input.meaning == null ? "" : input.meaning).trim();
    var example = String(input.example == null ? "" : input.example).trim();
    var partOfSpeech = String(input.partOfSpeech == null ? "" : input.partOfSpeech).trim();
    var note = String(input.note == null ? "" : input.note).trim();
    if (!front) errors.front = "請填寫單字或句型";
    else if (front.length > LIMITS.front) errors.front = "請少於 200 個字";
    if (!meaning) errors.meaning = "請填寫中文意思";
    else if (meaning.length > LIMITS.meaning) errors.meaning = "請少於 400 個字";
    if (!example) errors.example = "請填寫例句";
    else if (example.length > LIMITS.example) errors.example = "請少於 800 個字";
    if (partOfSpeech.length > LIMITS.partOfSpeech) errors.partOfSpeech = "詞性請少於 40 個字";
    if (note.length > LIMITS.note) errors.note = "備註請少於 800 個字";
    var synonyms = parseSynonyms(input.synonyms);
    if (synonyms.length > MAX_SYNONYMS) errors.synonyms = "同義詞最多 12 個";
    synonyms.forEach(function (item) {
      if (item.length > LIMITS.synonym) errors.synonyms = "每個同義詞請少於 60 個字";
    });
    return {
      ok: Object.keys(errors).length === 0,
      errors: errors,
      value: {
        cardType: cardType,
        front: front,
        meaning: meaning,
        example: example,
        partOfSpeech: partOfSpeech,
        note: note,
        synonyms: synonyms,
      },
    };
  }

  function applyReviewed(card, now) {
    return {
      id: card.id,
      cardType: card.cardType,
      front: card.front,
      meaning: card.meaning,
      example: card.example,
      partOfSpeech: card.partOfSpeech || "",
      note: card.note || "",
      synonyms: synonymsForStorage(card.synonyms),
      reviewCount: (card.reviewCount || 0) + 1,
      lastReviewedAt: now,
      status: card.status === "mastered" ? "mastered" : "learning",
      createdAt: card.createdAt,
      updatedAt: now,
    };
  }

  function applyMastered(card, now) {
    var next = applyReviewed(card, now);
    next.status = "mastered";
    return next;
  }

  function reopenCard(card, now) {
    var reviewCount = card.reviewCount || 0;
    return {
      id: card.id,
      cardType: card.cardType,
      front: card.front,
      meaning: card.meaning,
      example: card.example,
      partOfSpeech: card.partOfSpeech || "",
      note: card.note || "",
      synonyms: synonymsForStorage(card.synonyms),
      reviewCount: reviewCount,
      lastReviewedAt: card.lastReviewedAt || null,
      status: reviewCount > 0 ? "learning" : "new",
      createdAt: card.createdAt,
      updatedAt: now,
    };
  }

  function filterCards(cards, opts) {
    opts = opts || {};
    var q = String(opts.query || "").trim().toLowerCase();
    var type = opts.type || "all";
    var status = opts.status || "all";
    return cards.filter(function (card) {
      if (type !== "all" && card.cardType !== type) return false;
      if (status === "unmastered") {
        if (card.status === "mastered") return false;
      } else if (status !== "all" && card.status !== status) {
        return false;
      }
      if (!q) return true;
      var hay = [card.front, card.meaning, card.example, card.note, card.partOfSpeech]
        .concat(parseSynonyms(card.synonyms))
        .join("\n")
        .toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

function sortCards(cards) {
  return cards.slice().sort(function (a, b) {
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
}

  function shuffle(list, random) {
    var rng = random || Math.random;
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function reviewQueue(cards, scope, random) {
    var pool =
      scope === "all"
        ? cards.slice()
        : cards.filter(function (card) {
            return card.status !== "mastered";
          });
    return shuffle(
      pool.map(function (card) {
        return card.id;
      }),
      random
    );
  }

  function counts(cards) {
    var c = { all: cards.length, new: 0, learning: 0, mastered: 0, unmastered: 0 };
    cards.forEach(function (card) {
      if (card.status === "mastered") c.mastered += 1;
      else if (card.status === "learning") {
        c.learning += 1;
        c.unmastered += 1;
      } else {
        c.new += 1;
        c.unmastered += 1;
      }
    });
    return c;
  }

  function blankCard(partial, now) {
    var stamp = now || nowIso();
    var checked = validateInput(partial);
    return {
      id: partial && partial.id ? String(partial.id) : uid(),
      cardType: checked.value.cardType || "word",
      front: checked.value.front,
      meaning: checked.value.meaning,
      example: checked.value.example,
      partOfSpeech: checked.value.partOfSpeech,
      note: checked.value.note,
      synonyms: checked.value.synonyms || [],
      status: "new",
      reviewCount: 0,
      lastReviewedAt: null,
      createdAt: stamp,
      updatedAt: stamp,
    };
  }

  function sampleCards(now) {
    var stamp = now || nowIso();
    return SAMPLES.map(function (sample) {
      return {
        id: sample.id,
        cardType: sample.cardType,
        front: sample.front,
        meaning: sample.meaning,
        example: sample.example,
        partOfSpeech: sample.partOfSpeech,
        note: sample.note,
        synonyms: synonymsForStorage(sample.synonyms),
        status: "new",
        reviewCount: 0,
        lastReviewedAt: null,
        createdAt: stamp,
        updatedAt: stamp,
      };
    });
  }

  function withSamples(existing, now) {
    var have = {};
    existing.forEach(function (card) {
      have[card.id] = true;
    });
    var adding = sampleCards(now).filter(function (card) {
      return !have[card.id];
    });
    return { cards: existing.concat(adding), added: adding.length };
  }

  function mergeById(existing, incoming) {
    var map = new Map();
    existing.forEach(function (card) {
      map.set(card.id, card);
    });
    incoming.forEach(function (card) {
      map.set(card.id, card);
    });
    return Array.from(map.values());
  }

  function isIsoLike(value) {
    return typeof value === "string" && value.length > 0 && value.length < 40;
  }

  function coerceCard(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    var cardType = raw.cardType === "pattern" ? "pattern" : "word";
    var checked = validateInput({
      cardType: cardType,
      front: raw.front,
      meaning: raw.meaning,
      example: raw.example,
      partOfSpeech: raw.partOfSpeech,
      note: raw.note,
      synonyms: synonymsForStorage(raw.synonyms),
    });
    if (!checked.ok) return null;
    var status = raw.status === "learning" || raw.status === "mastered" || raw.status === "new" ? raw.status : "new";
    var reviewCount = Number(raw.reviewCount);
    if (!isFinite(reviewCount) || reviewCount < 0) reviewCount = 0;
    reviewCount = Math.floor(reviewCount);
    var id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 80) : uid();
    var createdAt = isIsoLike(raw.createdAt) ? raw.createdAt : nowIso();
    var updatedAt = isIsoLike(raw.updatedAt) ? raw.updatedAt : createdAt;
    return {
      id: id,
      cardType: checked.value.cardType,
      front: checked.value.front,
      meaning: checked.value.meaning,
      example: checked.value.example,
      partOfSpeech: checked.value.partOfSpeech,
      note: checked.value.note,
      synonyms: synonymsForStorage(raw.synonyms),
      status: status,
      reviewCount: reviewCount,
      lastReviewedAt: isIsoLike(raw.lastReviewedAt) ? raw.lastReviewedAt : null,
      createdAt: createdAt,
      updatedAt: updatedAt,
    };
  }

  function normalizeImport(data) {
    var list = null;
    if (Array.isArray(data)) list = data;
    else if (data && typeof data === "object" && Array.isArray(data.cards)) list = data.cards;
    if (!list) {
      return { ok: false, error: "認不得這個備份格式", cards: [], skipped: 0 };
    }
    if (list.length > MAX_IMPORT) {
      return { ok: false, error: "一次最多匯入 5000 張", cards: [], skipped: 0 };
    }
    var skipped = 0;
    var map = new Map();
    list.forEach(function (raw) {
      var card = coerceCard(raw);
      if (!card) {
        skipped += 1;
        return;
      }
      map.set(card.id, card);
    });
    var cards = Array.from(map.values());
    if (!cards.length && list.length) {
      return {
        ok: false,
        error: "備份裡沒有完整的卡片（需要單字或句型、中文意思、例句）",
        cards: [],
        skipped: skipped,
      };
    }
    return { ok: true, error: "", cards: cards, skipped: skipped };
  }

  function exportPayload(cards, exportedAt) {
    return {
      app: "zh-flashcards",
      version: 1,
      exportedAt: exportedAt,
      cards: cards.map(function (card) {
        return {
          id: card.id,
          cardType: card.cardType,
          front: card.front,
          meaning: card.meaning,
          example: card.example,
          partOfSpeech: card.partOfSpeech || "",
          note: card.note || "",
          synonyms: synonymsForStorage(card.synonyms),
          status: card.status,
          reviewCount: card.reviewCount || 0,
          lastReviewedAt: card.lastReviewedAt || null,
          createdAt: card.createdAt,
          updatedAt: card.updatedAt,
        };
      }),
    };
  }

  var PATTERN_GROUPS = [
    { id: "opinion", label: "表達看法", patterns: ["I think …", "In my opinion, …", "I believe that …", "It seems to me that …", "From my point of view, …"] },
    { id: "suggestion", label: "提出建議", patterns: ["You should …", "Why don't you …?", "How about …?", "I suggest that …", "It might be better to …"] },
    { id: "contrast", label: "對比轉折", patterns: ["although …", "even though …", "however, …", "on the other hand, …", "not only … but also …", "would rather … than …"] },
    { id: "cause", label: "因果", patterns: ["because …", "so … that …", "therefore, …", "as a result, …", "the more …, the more …", "due to …"] },
    { id: "request", label: "請求", patterns: ["Could you …?", "Would you mind …?", "I was wondering if …", "Please …", "Do you think you could …?"] },
  ];
  var TOKEN_STOP = { the: 1, and: 1, for: 1, that: 1, with: 1, you: 1 };

  function patternTokens(text) {
    return String(text || "").toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(function (word) {
      return word.length > 1 && !TOKEN_STOP[word];
    });
  }

  function suggestPatterns(front, existing) {
    var mine = patternTokens(front);
    var best = null;
    var bestScore = 0;
    PATTERN_GROUPS.forEach(function (group) {
      var score = 0;
      group.patterns.forEach(function (pattern) {
        var overlap = 0;
        patternTokens(pattern).forEach(function (token) {
          if (mine.indexOf(token) !== -1) overlap += 1;
        });
        score += overlap;
      });
      if (score > bestScore) {
        bestScore = score;
        best = group;
      }
    });
    if (!best || bestScore < 1) return [];
    var skip = {};
    synonymsForStorage(existing).concat([front]).forEach(function (item) {
      skip[String(item || "").toLowerCase().replace(/\s+/g, " ").trim()] = true;
    });
    return best.patterns.filter(function (pattern) {
      return !skip[pattern.toLowerCase().replace(/\s+/g, " ").trim()];
    }).slice(0, 6);
  }

  function mergeWordSuggestions(synList, mlList, query, existing) {
    var skip = {};
    synonymsForStorage(existing).concat([query]).forEach(function (item) {
      skip[String(item || "").trim().toLowerCase()] = true;
    });
    var out = [];
    function take(list) {
      if (!Array.isArray(list)) return;
      list.forEach(function (item) {
        var word = item && item.word != null ? String(item.word).trim() : "";
        if (!word || word.length > LIMITS.synonym) return;
        var key = word.toLowerCase();
        if (skip[key]) return;
        skip[key] = true;
        out.push(word);
      });
    }
    take(synList);
    take(mlList);
    return out.slice(0, 8);
  }

  function fetchWordSuggestions(word, existing, fetchImpl) {
    var fetcher = fetchImpl || (typeof fetch === "function" ? fetch : null);
    var query = String(word || "").trim();
    if (!query || !fetcher) return Promise.resolve({ offline: true, items: [] });
    var encoded = encodeURIComponent(query);
    var bust = "&_=" + Date.now();
    function read(url) {
      return fetcher(url, { cache: "no-store", mode: "cors" }).then(function (response) {
        if (!response || !response.ok) throw new Error("suggest");
        return response.json();
      });
    }
    return Promise.all([
      read("https://api.datamuse.com/words?rel_syn=" + encoded + "&max=8" + bust),
      read("https://api.datamuse.com/words?ml=" + encoded + "&max=8" + bust),
    ]).then(function (pair) {
      return { offline: false, items: mergeWordSuggestions(pair[0], pair[1], query, existing) };
    }).catch(function () {
      return { offline: true, items: [] };
    });
  }

  return {
    LIMITS: LIMITS,
    uid: uid,
    nowIso: nowIso,
    validateInput: validateInput,
    applyReviewed: applyReviewed,
    applyMastered: applyMastered,
    reopenCard: reopenCard,
    filterCards: filterCards,
    sortCards: sortCards,
    shuffle: shuffle,
    reviewQueue: reviewQueue,
    counts: counts,
    blankCard: blankCard,
    sampleCards: sampleCards,
    withSamples: withSamples,
    mergeById: mergeById,
    normalizeImport: normalizeImport,
    exportPayload: exportPayload,
    parseSynonyms: parseSynonyms,
    suggestPatterns: suggestPatterns,
    mergeWordSuggestions: mergeWordSuggestions,
    fetchWordSuggestions: fetchWordSuggestions,
  };
});
