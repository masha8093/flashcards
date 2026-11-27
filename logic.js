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
  };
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
          status: card.status,
          reviewCount: card.reviewCount || 0,
          lastReviewedAt: card.lastReviewedAt || null,
          createdAt: card.createdAt,
          updatedAt: card.updatedAt,
        };
      }),
    };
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
  };
});
